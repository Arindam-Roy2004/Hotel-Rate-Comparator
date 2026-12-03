import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createHttpSupplierClient } from "../src/modules/suppliers/http-supplier-client.js";
import { ATTEMPT_HEADER, SupplierRequestError } from "../src/modules/suppliers/supplier-client.js";

const QUERY = { city: "Delhi", checkIn: "2027-01-10", checkOut: "2027-01-12" };

type Seen = { url?: string; headers?: Headers; signal?: AbortSignal | null };

const fakeFetch = (respond: () => Response | Promise<Response>, seen: Seen = {}): typeof fetch =>
  (async (input: string | URL | Request, init?: RequestInit) => {
    seen.url = String(input);
    seen.headers = new Headers(init?.headers);
    seen.signal = init?.signal;
    return respond();
  }) as typeof fetch;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const rejection = async (promise: Promise<unknown>) =>
  promise.then(
    () => assert.fail("expected the call to fail"),
    (err: unknown) => err,
  );

describe("createHttpSupplierClient", () => {
  it("calls {base}/hotels with the query and attempt, and returns the hotels", async () => {
    const seen: Seen = {};
    const hotels = [{ hotelId: "A-1", name: "Inn", price: 90 }];
    const client = createHttpSupplierClient("http://suppliers.test/supplierA", fakeFetch(() => json(hotels), seen));
    const signal = new AbortController().signal;

    assert.deepEqual(await client.searchHotels(QUERY, { attempt: 2, signal }), hotels);
    assert.equal(seen.url, "http://suppliers.test/supplierA/hotels?city=Delhi&checkIn=2027-01-10&checkOut=2027-01-12");
    assert.equal(seen.headers?.get(ATTEMPT_HEADER), "2");
    assert.equal(seen.signal, signal);
  });

  it("returns an empty list as-is", async () => {
    const client = createHttpSupplierClient("http://suppliers.test/a/", fakeFetch(() => json([])));
    assert.deepEqual(await client.searchHotels(QUERY, { attempt: 1 }), []);
  });

  for (const status of [500, 503, 429, 408]) {
    it(`marks HTTP ${status} as retryable`, async () => {
      const client = createHttpSupplierClient("http://suppliers.test/a", fakeFetch(() => json({}, status)));
      const err = await rejection(client.searchHotels(QUERY, { attempt: 1 }));
      assert.ok(err instanceof SupplierRequestError);
      assert.equal(err.retryable, true);
    });
  }

  for (const status of [400, 404]) {
    it(`marks HTTP ${status} as not retryable`, async () => {
      const client = createHttpSupplierClient("http://suppliers.test/a", fakeFetch(() => json({}, status)));
      const err = await rejection(client.searchHotels(QUERY, { attempt: 1 }));
      assert.ok(err instanceof SupplierRequestError);
      assert.equal(err.retryable, false);
    });
  }

  it("rejects a malformed body without retrying", async () => {
    const client = createHttpSupplierClient("http://suppliers.test/a", fakeFetch(() => json([{ hotelId: "x", price: -1 }])));
    const err = await rejection(client.searchHotels(QUERY, { attempt: 1 }));
    assert.ok(err instanceof SupplierRequestError);
    assert.equal(err.retryable, false);
  });

  it("passes network errors through for the caller to retry", async () => {
    const client = createHttpSupplierClient(
      "http://suppliers.test/a",
      fakeFetch(() => Promise.reject(new TypeError("fetch failed"))),
    );
    const err = await rejection(client.searchHotels(QUERY, { attempt: 1 }));
    assert.ok(err instanceof TypeError);
  });
});
