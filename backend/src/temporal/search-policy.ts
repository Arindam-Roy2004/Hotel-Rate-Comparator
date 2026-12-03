// Timing and retry rules for a hotel search, in one place. Workflow-safe:
// constants only, no env and no I/O.

export type RetryRule = {
  maximumAttempts: number;
  initialIntervalMs: number;
  backoffCoefficient: number;
};

export type SearchPolicy = {
  /** Total time one supplier gets, retries included. After it the activity is cancelled. */
  supplierDeadlineMs: number;
  /** A running activity must heartbeat this often, or it is treated as lost (and cancellation reaches it). */
  heartbeatTimeoutMs: number;
  retry: RetryRule;
};

export const DEFAULT_SEARCH_POLICY: SearchPolicy = {
  supplierDeadlineMs: 5_000,
  heartbeatTimeoutMs: 2_000,
  // Three attempts. The server treats short intervals loosely (we measured
  // 0.5s to 1s between attempts with 200ms configured), so two quick failures
  // cost at most ~2s and the third attempt still has ~3s of the 5s deadline.
  retry: { maximumAttempts: 3, initialIntervalMs: 200, backoffCoefficient: 2 },
};

/**
 * Upper bound on a whole search run, set when the API starts the workflow.
 * The workflow itself finishes well within the supplier deadline; this only
 * matters when no worker is running, so the API answers instead of hanging.
 */
export const SEARCH_EXECUTION_TIMEOUT_MS = 15_000;

/** Failure types that cross the workflow boundary. */
export const FailureType = {
  /** Workflow: no supplier answered. */
  AllSuppliersFailed: "AllSuppliersFailed",
  /** Activity: the supplier refused the request; retrying will not help. */
  SupplierRejected: "SupplierRejected",
} as const;
