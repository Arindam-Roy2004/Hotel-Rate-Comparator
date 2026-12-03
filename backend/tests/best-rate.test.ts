import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { selectBestRate, toSupplierReports } from "../src/modules/hotel-search/best-rate.js";
import type { Hotel, SupplierOutcome } from "../src/modules/hotel-search/hotel-search.types.js";
import { SUPPLIERS } from "../src/modules/suppliers/suppliers.js";

const [A, B] = SUPPLIERS;

const hotel = (hotelId: string, price: number): Hotel => ({ hotelId, name: `Hotel ${hotelId}`, price });
const ok = (supplier: typeof A | typeof B, ...hotels: Hotel[]): SupplierOutcome => ({ supplier, status: "ok", hotels });
const failed = (supplier: typeof A | typeof B): SupplierOutcome => ({ supplier, status: "failed", reason: "HTTP 500" });
const timedOut = (supplier: typeof A | typeof B): SupplierOutcome => ({ supplier, status: "timed_out" });

describe("selectBestRate", () => {
  it("returns Supplier A's rate when A is cheaper", () => {
    const decision = selectBestRate([ok(A, hotel("a1", 95), hotel("a2", 210)), ok(B, hotel("b1", 110))]);
    assert.deepEqual(decision, { outcome: "found", hotel: hotel("a1", 95), supplier: A });
  });

  it("returns Supplier B's rate when B is cheaper", () => {
    const decision = selectBestRate([ok(A, hotel("a1", 130)), ok(B, hotel("b1", 175), hotel("b2", 120))]);
    assert.deepEqual(decision, { outcome: "found", hotel: hotel("b2", 120), supplier: B });
  });

  it("picks Supplier A when both quote the same rate", () => {
    const decision = selectBestRate([ok(A, hotel("a1", 100)), ok(B, hotel("b1", 100))]);
    assert.deepEqual(decision, { outcome: "found", hotel: hotel("a1", 100), supplier: A });
  });

  it("follows supplier order for ties, not which supplier is A", () => {
    const decision = selectBestRate([ok(B, hotel("b1", 100)), ok(A, hotel("a1", 100))]);
    assert.equal(decision.outcome === "found" && decision.supplier.id, "B");
  });

  it("keeps a supplier's first-listed hotel on a tie within that supplier", () => {
    const decision = selectBestRate([ok(A, hotel("a1", 80), hotel("a2", 80))]);
    assert.equal(decision.outcome === "found" && decision.hotel.hotelId, "a1");
  });

  it("returns B's rate when A failed", () => {
    const decision = selectBestRate([failed(A), ok(B, hotel("b1", 140))]);
    assert.deepEqual(decision, { outcome: "found", hotel: hotel("b1", 140), supplier: B });
  });

  it("returns A's rate when B timed out", () => {
    const decision = selectBestRate([ok(A, hotel("a1", 140)), timedOut(B)]);
    assert.deepEqual(decision, { outcome: "found", hotel: hotel("a1", 140), supplier: A });
  });

  it("is unavailable when both failed", () => {
    assert.deepEqual(selectBestRate([failed(A), failed(B)]), { outcome: "unavailable" });
  });

  it("is unavailable when one failed and the other timed out", () => {
    assert.deepEqual(selectBestRate([failed(A), timedOut(B)]), { outcome: "unavailable" });
  });

  it("uses the available result when one supplier returns no hotels", () => {
    const decision = selectBestRate([ok(A), ok(B, hotel("b1", 85))]);
    assert.deepEqual(decision, { outcome: "found", hotel: hotel("b1", 85), supplier: B });
  });

  it("reports no hotels when both return empty lists", () => {
    assert.deepEqual(selectBestRate([ok(A), ok(B)]), { outcome: "no_hotels" });
  });

  it("reports no hotels when one returns empty and the other failed", () => {
    // A supplier did answer, and it had nothing: that is "no hotels", not an outage.
    assert.deepEqual(selectBestRate([ok(A), failed(B)]), { outcome: "no_hotels" });
  });
});

describe("toSupplierReports", () => {
  it("summarises each supplier without internal error detail", () => {
    assert.deepEqual(toSupplierReports([ok(A, hotel("a1", 1), hotel("a2", 2)), failed(B)]), [
      { supplier: A, status: "ok", offers: 2 },
      { supplier: B, status: "failed", offers: 0 },
    ]);
  });
});
