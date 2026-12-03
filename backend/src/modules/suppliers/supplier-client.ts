import type { Hotel, SearchQuery } from "../hotel-search/hotel-search.types.js";

/**
 * Sent with every supplier call so a supplier (or our mock) can tell a retry
 * from a first try. Real suppliers are free to ignore it.
 */
export const ATTEMPT_HEADER = "x-request-attempt";

export type SupplierRequestOptions = {
  signal?: AbortSignal;
  /** 1 for the first try, 2 for the first retry, and so on. */
  attempt: number;
};

/** One supplier, whatever its transport. The activity only knows this interface. */
export type SupplierClient = {
  searchHotels(query: SearchQuery, options: SupplierRequestOptions): Promise<Hotel[]>;
};

/** A supplier call that failed in a way we understood. */
export class SupplierRequestError extends Error {
  readonly retryable: boolean;

  constructor(message: string, { retryable }: { retryable: boolean }) {
    super(message);
    this.name = "SupplierRequestError";
    this.retryable = retryable;
  }
}
