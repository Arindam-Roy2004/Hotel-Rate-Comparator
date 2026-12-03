import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";
import { createApp } from "../src/app.js";
import ApiError from "../src/common/utils/api-error.js";
import type { SearchQuery, SearchResult } from "../src/modules/hotel-search/hotel-search.types.js";
import type { HotelSearchService } from "../src/modules/hotel-search/hotel-search.service.js";
import { SUPPLIERS } from "../src/modules/suppliers/suppliers.js";

const [A, B] = SUPPLIERS;

const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const dayAfter = () => new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
const validBody = () => ({ city: "Delhi", checkIn: tomorrow(), checkOut: dayAfter() });

const FOUND: SearchResult = {
  outcome: "found",
  hotel: { hotelId: "A-1", name: "Lodhi Inn", price: 95 },
  supplier: A,
  suppliers: [
    { supplier: A, status: "ok", offers: 2 },
    { supplier: B, status: "ok", offers: 2 },
  ],
};

/** Lets each test decide what the search does; records what it was asked. */
const fakeService = () => {
  const calls: Array<{ query: SearchQuery; signal: AbortSignal }> = [];
  let impl: (signal: AbortSignal) => Promise<SearchResult> = async () => FOUND;
  const service: HotelSearchService = {
    search: (query, signal) => {
      calls.push({ query, signal });
      return impl(signal);
    },
  };
  return { service, calls, respondWith: (fn: typeof impl) => (impl = fn) };
};

describe("POST /api/search-hotels", () => {
  const fake = fakeService();
  let server: Server;
  let base: string;

  before(async () => {
    server = createApp({ hotelSearch: fake.service, frontendOrigin: "http://localhost:5173", mockSuppliersEnabled: false }).listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(() => {
    server.closeAllConnections();
    server.close();
  });

  beforeEach(() => {
    fake.calls.length = 0;
    fake.respondWith(async () => FOUND);
  });

  const post = (body: unknown, init: RequestInit = {}) =>
    fetch(`${base}/api/search-hotels`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      ...init,
    });

  it("returns the best rate in the response envelope", async () => {
    const response = await post(validBody());
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { success: true, message: "Best rate found", data: FOUND });
    assert.deepEqual(fake.calls[0]?.query, validBody());
  });

  it("returns 200 with 'No hotels found' when nobody has rooms", async () => {
    fake.respondWith(async () => ({ outcome: "no_hotels", suppliers: [] }));
    const response = await post(validBody());
    assert.equal(response.status, 200);
    const body = (await response.json()) as { message: string; data: SearchResult };
    assert.equal(body.message, "No hotels found");
    assert.equal(body.data.outcome, "no_hotels");
  });

  it("rejects an invalid search with field-level issues, without starting a search", async () => {
    const response = await post({ city: "", checkIn: tomorrow(), checkOut: tomorrow() });
    assert.equal(response.status, 400);
    const body = (await response.json()) as { issues: Array<{ path: string }> };
    assert.deepEqual(body.issues.map((i) => i.path).sort(), ["body.checkOut", "body.city"]);
    assert.equal(fake.calls.length, 0);
  });

  it("rejects malformed JSON", async () => {
    const response = await post(undefined, { body: "{not json" });
    assert.equal(response.status, 400);
  });

  it("passes the service's error status and message through", async () => {
    fake.respondWith(async () => {
      throw ApiError.badGateway("Couldn't reach any supplier. Try again.");
    });
    const response = await post(validBody());
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), {
      success: false,
      message: "Couldn't reach any supplier. Try again.",
    });
  });

  it("aborts the search when the client disconnects mid-way", async () => {
    let aborted!: () => void;
    const sawAbort = new Promise<void>((resolve) => (aborted = resolve));
    fake.respondWith(
      (signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            aborted();
            reject(ApiError.clientClosed("Search cancelled"));
          });
        }),
    );

    const controller = new AbortController();
    const request = post(validBody(), { signal: controller.signal }).catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 100));
    controller.abort();
    await request;

    await sawAbort;
    assert.equal(fake.calls[0]?.signal.aborted, true);
  });

  it("answers unknown API routes with 404", async () => {
    assert.equal((await fetch(`${base}/api/nope`)).status, 404);
  });

  it("does not mount the mock suppliers when they are disabled", async () => {
    assert.equal((await fetch(`${base}/supplierA/hotels?city=Delhi`)).status, 404);
  });
});
