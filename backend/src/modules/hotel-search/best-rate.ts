import type { Supplier } from "../suppliers/suppliers.js";
import type { Hotel, SupplierOutcome, SupplierReport } from "./hotel-search.types.js";

export type RateDecision =
  | { outcome: "found"; hotel: Hotel; supplier: Supplier }
  | { outcome: "no_hotels" }
  | { outcome: "unavailable" };

/**
 * Picks the cheapest offer across all suppliers that answered.
 *
 * - Ties go to the supplier that comes first in `outcomes` (callers pass them
 *   in SUPPLIERS order), then to the hotel that supplier listed first.
 * - A supplier that failed or timed out is ignored as long as another answered.
 * - If at least one supplier answered but nobody had a room: "no_hotels".
 * - If no supplier answered at all: "unavailable".
 *
 * Pure on purpose: every comparison rule lives here and is tested without Temporal.
 */
export const selectBestRate = (outcomes: readonly SupplierOutcome[]): RateDecision => {
  let best: { hotel: Hotel; supplier: Supplier } | null = null;
  let anyAnswered = false;

  for (const outcome of outcomes) {
    if (outcome.status !== "ok") continue;
    anyAnswered = true;
    for (const hotel of outcome.hotels) {
      // Strict "<" keeps the earlier offer on a tie.
      if (!best || hotel.price < best.hotel.price) best = { hotel, supplier: outcome.supplier };
    }
  }

  if (best) return { outcome: "found", ...best };
  return anyAnswered ? { outcome: "no_hotels" } : { outcome: "unavailable" };
};

export const toSupplierReports = (outcomes: readonly SupplierOutcome[]): SupplierReport[] =>
  outcomes.map((o) => ({
    supplier: o.supplier,
    status: o.status,
    offers: o.status === "ok" ? o.hotels.length : 0,
  }));
