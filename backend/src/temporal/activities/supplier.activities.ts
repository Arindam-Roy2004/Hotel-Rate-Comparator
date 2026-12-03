import { ApplicationFailure, Context } from "@temporalio/activity";
import type { Hotel, SearchQuery } from "../../modules/hotel-search/hotel-search.types.js";
import { SupplierRequestError, type SupplierClient } from "../../modules/suppliers/supplier-client.js";
import type { SupplierId } from "../../modules/suppliers/suppliers.js";
import { FailureType } from "../search-policy.js";

export type SupplierClients = Readonly<Record<SupplierId, SupplierClient>>;

/**
 * Heartbeats keep the activity visibly alive, and they are how a cancellation
 * from the workflow reaches it: without them the HTTP call could not be aborted.
 */
const startHeartbeat = (ctx: Context): (() => void) => {
  const timeoutMs = ctx.info.heartbeatTimeoutMs;
  if (!timeoutMs) return () => {};
  const timer = setInterval(() => ctx.heartbeat(), Math.max(timeoutMs / 2, 50));
  return () => clearInterval(timer);
};

export const createSupplierActivities = (clients: SupplierClients) => ({
  async fetchSupplierRates(supplierId: SupplierId, query: SearchQuery): Promise<Hotel[]> {
    const ctx = Context.current();
    const stopHeartbeat = startHeartbeat(ctx);
    try {
      return await clients[supplierId].searchHotels(query, {
        signal: ctx.cancellationSignal,
        attempt: ctx.info.attempt,
      });
    } catch (err) {
      if (err instanceof SupplierRequestError && !err.retryable) {
        throw ApplicationFailure.nonRetryable(err.message, FailureType.SupplierRejected);
      }
      throw err;
    } finally {
      stopHeartbeat();
    }
  },
});

export type SupplierActivities = ReturnType<typeof createSupplierActivities>;
