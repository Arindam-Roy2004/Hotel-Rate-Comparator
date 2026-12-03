import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApplicationFailure } from "@temporalio/common";
import { MockActivityEnvironment } from "@temporalio/testing";
import { DefaultLogger } from "@temporalio/worker";
import type { Hotel } from "../src/modules/hotel-search/hotel-search.types.js";
import { SupplierRequestError, type SupplierClient, type SupplierRequestOptions } from "../src/modules/suppliers/supplier-client.js";
import { createSupplierActivities } from "../src/temporal/activities/supplier.activities.js";
import { FailureType } from "../src/temporal/search-policy.js";

const QUERY = { city: "Delhi", checkIn: "2027-01-10", checkOut: "2027-01-12" };
const HOTELS: Hotel[] = [{ hotelId: "A-1", name: "Inn", price: 90 }];

const client = (impl: (options: SupplierRequestOptions) => Promise<Hotel[]>): SupplierClient => ({
  searchHotels: (_query, options) => impl(options),
});
const unused = client(async () => assert.fail("wrong supplier called"));

// Failing activities log their errors; these tests fail them on purpose.
const quiet = { logger: new DefaultLogger("ERROR", () => {}) };
const activityEnv = (info: ConstructorParameters<typeof MockActivityEnvironment>[0] = {}) =>
  new MockActivityEnvironment(info, quiet);

const rejection = async (promise: Promise<unknown>) =>
  promise.then(
    () => assert.fail("expected the activity to fail"),
    (err: unknown) => err,
  );

describe("fetchSupplierRates activity", () => {
  it("asks the requested supplier, passing the attempt number", async () => {
    let seen: SupplierRequestOptions | undefined;
    const { fetchSupplierRates } = createSupplierActivities({
      A: unused,
      B: client(async (options) => {
        seen = options;
        return HOTELS;
      }),
    });

    const env = activityEnv({ attempt: 2 });
    assert.deepEqual(await env.run(fetchSupplierRates, "B", QUERY), HOTELS);
    assert.equal(seen?.attempt, 2);
  });

  it("turns a non-retryable supplier error into a non-retryable failure", async () => {
    const { fetchSupplierRates } = createSupplierActivities({
      A: client(async () => {
        throw new SupplierRequestError("Supplier answered HTTP 400", { retryable: false });
      }),
      B: unused,
    });

    const err = await rejection(activityEnv().run(fetchSupplierRates, "A", QUERY));
    assert.ok(err instanceof ApplicationFailure);
    assert.equal(err.type, FailureType.SupplierRejected);
    assert.equal(err.nonRetryable, true);
  });

  it("lets retryable errors through so the retry policy applies", async () => {
    const original = new SupplierRequestError("Supplier answered HTTP 503", { retryable: true });
    const { fetchSupplierRates } = createSupplierActivities({
      A: client(async () => {
        throw original;
      }),
      B: unused,
    });

    assert.equal(await rejection(activityEnv().run(fetchSupplierRates, "A", QUERY)), original);
  });

  it("aborts the supplier call when the activity is cancelled", async () => {
    let signal: AbortSignal | undefined;
    const { fetchSupplierRates } = createSupplierActivities({
      A: client(
        (options) =>
          new Promise((_resolve, reject) => {
            signal = options.signal;
            options.signal?.addEventListener("abort", () => reject(new Error("aborted")));
          }),
      ),
      B: unused,
    });

    const env = activityEnv({ heartbeatTimeoutMs: 200 });
    const run = env.run(fetchSupplierRates, "A", QUERY);
    env.cancel();

    await rejection(run);
    assert.equal(signal?.aborted, true);
  });
});
