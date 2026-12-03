import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { after, before, describe, it } from "node:test";
import express from "express";
import { createMockSupplierRouter } from "../src/modules/mock-suppliers/mock-supplier.routes.js";
import { scenarioFor } from "../src/modules/mock-suppliers/scenarios.js";
import { ATTEMPT_HEADER } from "../src/modules/suppliers/supplier-client.js";

describe("mock supplier endpoints", () => {
  let server: Server;
  let base: string;

  before(async () => {
    const app = express();
    app.use("/supplierA", createMockSupplierRouter("A"));
    app.use("/supplierB", createMockSupplierRouter("B"));
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(() => {
    server.closeAllConnections();
    server.close();
  });

  const get = (supplier: "A" | "B", city: string, init: RequestInit = {}) =>
    fetch(`${base}/supplier${supplier}/hotels?city=${encodeURIComponent(city)}&checkIn=2027-01-10&checkOut=2027-01-12`, init);

  it("returns a hotel list with hotelId, name and price", async () => {
    const response = await get("A", "Delhi");
    assert.equal(response.status, 200);
    const hotels = (await response.json()) as unknown[];
    assert.ok(hotels.length > 0);
    for (const h of hotels) assert.deepEqual(Object.keys(h as object).sort(), ["hotelId", "name", "price"]);
  });

  it("matches cities case-insensitively", async () => {
    assert.deepEqual(await (await get("B", "  dELHI ")).json(), await (await get("B", "Delhi")).json());
  });

  it("answers normally for a known city without a scenario", async () => {
    const [a, b] = await Promise.all([get("A", "Lisbon"), get("B", "lisbon")]);
    const hotelsA = (await a.json()) as Array<{ name: string; price: number }>;
    const hotelsB = (await b.json()) as Array<{ name: string; price: number }>;
    assert.ok(hotelsA.length > 0 && hotelsB.length > 0);
    assert.ok(hotelsA.every((h) => h.name.startsWith("Lisbon")));
  });

  it("gives different known cities different prices", async () => {
    const cheapest = async (city: string) => Math.min(...((await (await get("A", city)).json()) as Array<{ price: number }>).map((h) => h.price));
    assert.notEqual(await cheapest("London"), await cheapest("Tokyo"));
  });

  it("has no hotels in a place it does not know", async () => {
    const [a, b] = await Promise.all([get("A", "Xyzabc"), get("B", "Xyzabc")]);
    assert.deepEqual(await a.json(), []);
    assert.deepEqual(await b.json(), []);
  });

  it("simulates an empty response", async () => {
    assert.deepEqual(await (await get("A", "Kolkata")).json(), []);
  });

  it("simulates a server error", async () => {
    assert.equal((await get("A", "Jaipur")).status, 500);
  });

  it("fails until the given attempt, then succeeds", async () => {
    const attempt = (n: number) => get("A", "Chennai", { headers: { [ATTEMPT_HEADER]: String(n) } });
    assert.equal((await attempt(1)).status, 503);
    assert.equal((await attempt(2)).status, 503);
    assert.equal((await attempt(3)).status, 200);
  });

  it("simulates a delay", async () => {
    const startedAt = Date.now();
    await get("B", "Delhi");
    assert.ok(Date.now() - startedAt >= scenarioFor("Delhi").behaviours.B.delayMs! - 20);
  });

  it("simulates a timeout: the slow supplier is still waiting when the caller gives up", async () => {
    const err = await get("A", "Pune", { signal: AbortSignal.timeout(500) }).then(
      () => assert.fail("expected the slow supplier not to answer within 500ms"),
      (e: unknown) => e,
    );
    assert.equal((err as Error).name, "TimeoutError");
  });

  it("requires a city", async () => {
    assert.equal((await fetch(`${base}/supplierA/hotels`)).status, 400);
  });
});
