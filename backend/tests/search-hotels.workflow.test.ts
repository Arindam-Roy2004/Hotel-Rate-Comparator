import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { Context } from "@temporalio/activity";
import { WorkflowFailedError } from "@temporalio/client";
import { ApplicationFailure, CancelledFailure } from "@temporalio/common";
import { TestWorkflowEnvironment } from "@temporalio/testing";
import {
  bundleWorkflowCode,
  DefaultLogger,
  makeTelemetryFilterString,
  Runtime,
  Worker,
  type WorkflowBundleWithSourceMap,
} from "@temporalio/worker";
import type { Hotel, SearchResult } from "../src/modules/hotel-search/hotel-search.types.js";
import type { SupplierId } from "../src/modules/suppliers/suppliers.js";
import type { SupplierActivities } from "../src/temporal/activities/supplier.activities.js";
import { FailureType, type SearchPolicy } from "../src/temporal/search-policy.js";
import { WORKFLOWS_PATH } from "../src/temporal/workflow-bundle.js";
import { searchHotels } from "../src/temporal/workflows/search-hotels.workflow.js";

// Real timing, scaled down. The test server spaces activity retries about 1s
// apart however short the configured interval, so three attempts need ~2s:
// the deadline leaves room for that and is still shorter than production's 5s.
const FAST_POLICY: SearchPolicy = {
  supplierDeadlineMs: 3_500,
  heartbeatTimeoutMs: 300,
  retry: { maximumAttempts: 3, initialIntervalMs: 20, backoffCoefficient: 2 },
};

const QUERY = { city: "Delhi", checkIn: "2027-01-10", checkOut: "2027-01-12" };

const hotel = (hotelId: string, price: number): Hotel => ({ hotelId, name: `Hotel ${hotelId}`, price });

/** What a mocked supplier does on each call; `attempt` starts at 1. */
type Behaviour = (attempt: number) => Promise<Hotel[]>;

const returns = (hotels: Hotel[]): Behaviour => async () => hotels;
const fails = (message = "Supplier answered HTTP 500"): Behaviour => async () => {
  throw new Error(message);
};

/** Keeps heartbeating until cancelled, then records that it saw the cancellation. */
const hangs = (log: { cancelled: boolean }): Behaviour => async () => {
  const ctx = Context.current();
  const timer = setInterval(() => ctx.heartbeat(), 50);
  try {
    await ctx.sleep(60_000);
    return [];
  } catch (err) {
    log.cancelled = ctx.cancellationSignal.aborted;
    throw err;
  } finally {
    clearInterval(timer);
  }
};

describe("searchHotels workflow", () => {
  let env: TestWorkflowEnvironment;
  let workflowBundle: WorkflowBundleWithSourceMap;

  before(async () => {
    // Several scenarios fail or cancel activities on purpose; keep the resulting
    // retry and late-completion warnings out of the test output.
    Runtime.install({
      logger: new DefaultLogger("ERROR"),
      telemetryOptions: { logging: { filter: makeTelemetryFilterString({ core: "ERROR" }), forward: {} } },
    });
    env = await TestWorkflowEnvironment.createLocal();
    workflowBundle = await bundleWorkflowCode({ workflowsPath: WORKFLOWS_PATH, logger: new DefaultLogger("ERROR") });
  });

  after(async () => {
    await env?.teardown();
  });

  /** Runs one search against mocked suppliers; resolves with the result or rejects like the client would. */
  const runSearch = async (
    behaviours: Record<SupplierId, Behaviour>,
    options: { onStarted?: (cancel: () => Promise<void>) => void } = {},
  ) => {
    const calls: Record<SupplierId, number> = { A: 0, B: 0 };
    const activities: SupplierActivities = {
      async fetchSupplierRates(supplierId) {
        calls[supplierId]++;
        return behaviours[supplierId](Context.current().info.attempt);
      },
    };

    const taskQueue = `test-${randomUUID()}`;
    const worker = await Worker.create({ connection: env.nativeConnection, taskQueue, workflowBundle, activities });

    const run = worker.runUntil(async () => {
      const handle = await env.client.workflow.start(searchHotels, {
        taskQueue,
        workflowId: `search-${randomUUID()}`,
        args: [{ query: QUERY, policy: FAST_POLICY }],
      });
      options.onStarted?.(() => handle.cancel().then(() => undefined));
      return handle.result();
    });

    return { result: run, calls };
  };

  const expectFound = (result: SearchResult, supplierId: SupplierId, hotelId: string) => {
    assert.equal(result.outcome, "found");
    if (result.outcome !== "found") return;
    assert.equal(result.supplier.id, supplierId);
    assert.equal(result.hotel.hotelId, hotelId);
  };

  const expectFailure = async (promise: Promise<unknown>) => {
    const err = await promise.then(
      () => assert.fail("expected the workflow to fail"),
      (e: unknown) => e,
    );
    assert.ok(err instanceof WorkflowFailedError, `expected WorkflowFailedError, got ${String(err)}`);
    return err.cause;
  };

  describe("basic scenarios", () => {
    it("returns Supplier A's rate when A is cheaper", async () => {
      const { result } = await runSearch({ A: returns([hotel("a1", 90)]), B: returns([hotel("b1", 110)]) });
      expectFound(await result, "A", "a1");
    });

    it("returns Supplier B's rate when B is cheaper", async () => {
      const { result } = await runSearch({ A: returns([hotel("a1", 130)]), B: returns([hotel("b1", 120)]) });
      expectFound(await result, "B", "b1");
    });

    it("picks Supplier A when both quote the same rate", async () => {
      const { result } = await runSearch({ A: returns([hotel("a1", 100)]), B: returns([hotel("b1", 100)]) });
      expectFound(await result, "A", "a1");
    });

    it("returns B's rate when A fails", async () => {
      const { result } = await runSearch({ A: fails(), B: returns([hotel("b1", 120)]) });
      const value = await result;
      expectFound(value, "B", "b1");
      assert.deepEqual(
        value.suppliers.map((s) => s.status),
        ["failed", "ok"],
      );
    });

    it("fails with AllSuppliersFailed when both fail", async () => {
      const { result } = await runSearch({ A: fails(), B: fails() });
      const cause = await expectFailure(result);
      assert.ok(cause instanceof ApplicationFailure);
      assert.equal(cause.type, FailureType.AllSuppliersFailed);
    });

    it("uses the other supplier's rate when one returns no hotels", async () => {
      const { result } = await runSearch({ A: returns([]), B: returns([hotel("b1", 120)]) });
      expectFound(await result, "B", "b1");
    });

    it("reports no hotels when both return empty lists", async () => {
      const { result } = await runSearch({ A: returns([]), B: returns([]) });
      assert.equal((await result).outcome, "no_hotels");
    });
  });

  describe("advanced scenarios", () => {
    it("cancels a supplier that is slower than the deadline and returns the other result", async () => {
      const slow = { cancelled: false };
      const startedAt = Date.now();
      const { result } = await runSearch({ A: hangs(slow), B: returns([hotel("b1", 120)]) });
      const value = await result;

      expectFound(value, "B", "b1");
      assert.equal(value.suppliers[0]?.status, "timed_out");
      // Proceeded at the deadline, not when the slow supplier would have answered.
      assert.ok(Date.now() - startedAt < FAST_POLICY.supplierDeadlineMs + 2_000);
      await waitFor(() => slow.cancelled, "the slow activity to observe cancellation");
    });

    it("still succeeds when Supplier A fails twice and answers on the third attempt", async () => {
      const flaky: Behaviour = async (attempt) => {
        if (attempt < 3) throw new Error(`Supplier answered HTTP 503 (attempt ${attempt})`);
        return [hotel("a1", 90)];
      };
      const { result, calls } = await runSearch({ A: flaky, B: returns([hotel("b1", 120)]) });

      expectFound(await result, "A", "a1");
      assert.equal(calls.A, 3);
    });

    it("gives up on Supplier A after the retry policy's three attempts", async () => {
      const { result, calls } = await runSearch({ A: fails(), B: returns([hotel("b1", 120)]) });
      expectFound(await result, "B", "b1");
      assert.equal(calls.A, FAST_POLICY.retry.maximumAttempts);
    });

    it("stops gracefully when the user cancels mid-way", async () => {
      const a = { cancelled: false };
      const b = { cancelled: false };
      let cancel: (() => Promise<void>) | undefined;
      const { result } = await runSearch({ A: hangs(a), B: hangs(b) }, { onStarted: (fn) => (cancel = fn) });

      await delay(200);
      await cancel?.();

      const cause = await expectFailure(result);
      assert.ok(cause instanceof CancelledFailure, `expected CancelledFailure, got ${String(cause)}`);
      await waitFor(() => a.cancelled && b.cancelled, "both activities to observe cancellation");
    });
  });
});

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const waitFor = async (condition: () => boolean, what: string, timeoutMs = 3_000) => {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) assert.fail(`timed out waiting for ${what}`);
    await delay(25);
  }
};
