import {
  ActivityFailure,
  ApplicationFailure,
  CancellationScope,
  isCancellation,
  proxyActivities,
  TimeoutFailure,
} from "@temporalio/workflow";
import { selectBestRate, toSupplierReports } from "../../modules/hotel-search/best-rate.js";
import type { SearchQuery, SearchResult, SupplierOutcome } from "../../modules/hotel-search/hotel-search.types.js";
import { SUPPLIERS, type Supplier } from "../../modules/suppliers/suppliers.js";
import type { SupplierActivities } from "../activities/supplier.activities.js";
import { DEFAULT_SEARCH_POLICY, FailureType, type SearchPolicy } from "../search-policy.js";

export type SearchHotelsInput = {
  query: SearchQuery;
  /** Overrides for tests or tuning. Top-level keys replace the defaults. */
  policy?: Partial<SearchPolicy>;
};

const reasonOf = (err: unknown): string => {
  const root = err instanceof ActivityFailure && err.cause ? err.cause : err;
  return root instanceof Error ? root.message : String(root);
};

const isTimeout = (err: unknown) => err instanceof ActivityFailure && err.cause instanceof TimeoutFailure;

/**
 * Asks every supplier in parallel and returns the cheapest offer.
 *
 * Each supplier runs in its own cancellation scope with a deadline. When the
 * deadline passes, that supplier's activity is cancelled and the search goes on
 * with whatever the others returned. Cancelling the workflow cancels every
 * supplier call and ends the workflow as cancelled.
 */
export async function searchHotels({ query, policy: overrides }: SearchHotelsInput): Promise<SearchResult> {
  const policy: SearchPolicy = { ...DEFAULT_SEARCH_POLICY, ...overrides };

  const { fetchSupplierRates } = proxyActivities<SupplierActivities>({
    // A single attempt can never outlive the supplier's whole budget.
    startToCloseTimeout: policy.supplierDeadlineMs,
    heartbeatTimeout: policy.heartbeatTimeoutMs,
    retry: {
      maximumAttempts: policy.retry.maximumAttempts,
      initialInterval: policy.retry.initialIntervalMs,
      backoffCoefficient: policy.retry.backoffCoefficient,
    },
  });

  const askSupplier = async (supplier: Supplier): Promise<SupplierOutcome> => {
    try {
      const hotels = await CancellationScope.withTimeout(policy.supplierDeadlineMs, () =>
        fetchSupplierRates(supplier.id, query),
      );
      return { supplier, status: "ok", hotels };
    } catch (err) {
      // The whole search was cancelled: stop here instead of reporting a result.
      if (CancellationScope.current().consideredCancelled) throw err;
      // Only our own deadline can cancel the inner scope now.
      if (isCancellation(err) || isTimeout(err)) return { supplier, status: "timed_out" };
      return { supplier, status: "failed", reason: reasonOf(err) };
    }
  };

  const outcomes = await Promise.all(SUPPLIERS.map(askSupplier));
  const suppliers = toSupplierReports(outcomes);
  const decision = selectBestRate(outcomes);

  switch (decision.outcome) {
    case "found":
      return { outcome: "found", hotel: decision.hotel, supplier: decision.supplier, suppliers };
    case "no_hotels":
      return { outcome: "no_hotels", suppliers };
    case "unavailable":
      throw ApplicationFailure.create({
        type: FailureType.AllSuppliersFailed,
        message: "No supplier could be reached",
        nonRetryable: true,
        details: [suppliers],
      });
  }
}
