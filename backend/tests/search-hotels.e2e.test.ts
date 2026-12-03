import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { TestWorkflowEnvironment } from "@temporalio/testing";
import { DefaultLogger, makeTelemetryFilterString, Runtime, Worker } from "@temporalio/worker";
import { createApp } from "../src/app.js";
import type { SearchResult } from "../src/modules/hotel-search/hotel-search.types.js";
import { createHotelSearchService } from "../src/modules/hotel-search/hotel-search.service.js";
import { createHttpSupplierClient } from "../src/modules/suppliers/http-supplier-client.js";
import { createSupplierActivities } from "../src/temporal/activities/supplier.activities.js";
import { DEFAULT_SEARCH_POLICY } from "../src/temporal/search-policy.js";
import { WORKFLOWS_PATH } from "../src/temporal/workflow-bundle.js";

/**
 * The whole backend, minus the browser: the real API and search service, a
 * real worker, and activities calling the mock suppliers over HTTP. Uses the
 * production policy and the demo cities from the README, so it also checks
 * that each documented scenario does what the README says.
 */
describe("hotel search end to end", () => {
  let env: TestWorkflowEnvironment;
  let server: Server;
  let base: string;
  let worker: Worker;
  let workerRun: Promise<void>;

  before(async () => {
    Runtime.install({
      logger: new DefaultLogger("ERROR"),
      telemetryOptions: { logging: { filter: makeTelemetryFilterString({ core: "ERROR" }), forward: {} } },
    });
    env = await TestWorkflowEnvironment.createLocal();
    const taskQueue = `e2e-${randomUUID()}`;

    server = createApp({
      hotelSearch: createHotelSearchService({ client: env.client, taskQueue }),
      frontendOrigin: "http://localhost:5173",
      mockSuppliersEnabled: true,
    }).listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    worker = await Worker.create({
      connection: env.nativeConnection,
      taskQueue,
      workflowsPath: WORKFLOWS_PATH,
      activities: createSupplierActivities({
        A: createHttpSupplierClient(`${base}/supplierA`),
        B: createHttpSupplierClient(`${base}/supplierB`),
      }),
    });
    workerRun = worker.run();
  });

  after(async () => {
    worker?.shutdown();
    await workerRun;
    server?.closeAllConnections();
    server?.close();
    await env?.teardown();
  });

  const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const dayAfter = () => new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);

  const search = async (city: string, init: RequestInit = {}) => {
    const response = await fetch(`${base}/api/search-hotels`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ city, checkIn: tomorrow(), checkOut: dayAfter() }),
      ...init,
    });
    return { status: response.status, body: (await response.json()) as { message: string; data: SearchResult } };
  };

  const expectFound = (data: SearchResult, supplierId: string, price: number) => {
    assert.equal(data.outcome, "found");
    if (data.outcome !== "found") return;
    assert.equal(data.supplier.id, supplierId);
    assert.equal(data.hotel.price, price);
  };

  it("Delhi: returns Supplier A's cheaper rate", async () => {
    const { status, body } = await search("Delhi");
    assert.equal(status, 200);
    expectFound(body.data, "A", 95);
  });

  it("Mumbai: returns Supplier B's cheaper rate", async () => {
    expectFound((await search("Mumbai")).body.data, "B", 120);
  });

  it("Goa: picks Supplier A on a tie", async () => {
    expectFound((await search("Goa")).body.data, "A", 100);
  });

  it("Jaipur: Supplier A errors, Supplier B's rate is returned", async () => {
    const { body } = await search("Jaipur");
    expectFound(body.data, "B", 140);
    assert.equal(body.data.suppliers[0]?.status, "failed");
  });

  it("Shimla: both fail, the API answers 502 with a clear message", async () => {
    const { status, body } = await search("Shimla");
    assert.equal(status, 502);
    assert.equal(body.message, "Couldn't reach any supplier. Try again.");
  });

  it("Kolkata: Supplier A is empty, Supplier B's rate is used", async () => {
    expectFound((await search("Kolkata")).body.data, "B", 85);
  });

  it("Atlantis: both empty, 'No hotels found'", async () => {
    const { status, body } = await search("Atlantis");
    assert.equal(status, 200);
    assert.equal(body.message, "No hotels found");
    assert.equal(body.data.outcome, "no_hotels");
  });

  it("an unknown place: 'No hotels found'", async () => {
    const { status, body } = await search("Xyzabc");
    assert.equal(status, 200);
    assert.equal(body.data.outcome, "no_hotels");
  });

  it("Pune: Supplier A is cut off at the 5s deadline and Supplier B's rate is returned", async () => {
    const startedAt = Date.now();
    const { body } = await search("Pune");
    const elapsed = Date.now() - startedAt;

    expectFound(body.data, "B", 99);
    assert.equal(body.data.suppliers[0]?.status, "timed_out");
    assert.ok(elapsed >= DEFAULT_SEARCH_POLICY.supplierDeadlineMs - 100, `answered after ${elapsed}ms`);
    assert.ok(elapsed < 8_000, `waited for the slow supplier (${elapsed}ms)`);
  });

  it("Chennai: Supplier A fails twice, succeeds on the third attempt, and wins", async () => {
    expectFound((await search("Chennai")).body.data, "A", 75);
  });

  it("cancelling the request cancels the workflow", async () => {
    const controller = new AbortController();
    const request = search("Pune", { signal: controller.signal }).catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    controller.abort();
    await request;

    const deadline = Date.now() + 5_000;
    let status: string | undefined;
    while (Date.now() < deadline) {
      for await (const run of env.client.workflow.list({ query: `WorkflowType = "searchHotels"` })) {
        if (run.status.name === "CANCELLED") status = run.status.name;
      }
      if (status) break;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    assert.equal(status, "CANCELLED");
  });
});
