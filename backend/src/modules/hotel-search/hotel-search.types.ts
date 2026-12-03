import type { Supplier } from "../suppliers/suppliers.js";

export type SearchQuery = {
  city: string;
  /** ISO date, YYYY-MM-DD. */
  checkIn: string;
  /** ISO date, YYYY-MM-DD, after checkIn. */
  checkOut: string;
};

export type Hotel = {
  hotelId: string;
  name: string;
  price: number;
};

/** What one supplier gave us in a search. */
export type SupplierOutcome = { supplier: Supplier } & (
  | { status: "ok"; hotels: Hotel[] }
  | { status: "failed"; reason: string }
  | { status: "timed_out" }
);

export type SupplierStatus = SupplierOutcome["status"];

/** Per-supplier summary returned to the client, without internal error detail. */
export type SupplierReport = {
  supplier: Supplier;
  status: SupplierStatus;
  offers: number;
};

export type SearchResult =
  | { outcome: "found"; hotel: Hotel; supplier: Supplier; suppliers: SupplierReport[] }
  | { outcome: "no_hotels"; suppliers: SupplierReport[] };
