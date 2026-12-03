import { randomUUID } from "node:crypto";
import { WorkflowFailedError, type Client, type WorkflowHandle } from "@temporalio/client";
import { ApplicationFailure, CancelledFailure, TimeoutFailure } from "@temporalio/common";
import ApiError from "../../common/utils/api-error.js";
import { FailureType, SEARCH_EXECUTION_TIMEOUT_MS } from "../../temporal/search-policy.js";
// Type only: the API starts the workflow by name and never loads workflow code.
import type { searchHotels } from "../../temporal/workflows/search-hotels.workflow.js";
import type { SearchQuery, SearchResult } from "./hotel-search.types.js";

export type HotelSearchService = {
  /** Runs one search. Aborting `signal` cancels the search workflow. */
  search(query: SearchQuery, signal: AbortSignal): Promise<SearchResult>;
};

type Deps = { client: Client; taskQueue: string };

/** Turns how a search workflow ended into an error the client can act on. */
const toApiError = (err: unknown, workflowId: string): unknown => {
  if (!(err instanceof WorkflowFailedError)) return err;
  const { cause } = err;

  if (cause instanceof ApplicationFailure && cause.type === FailureType.AllSuppliersFailed) {
    return ApiError.badGateway("Couldn't reach any supplier. Try again.");
  }
  if (cause instanceof CancelledFailure) {
    return ApiError.clientClosed("Search cancelled");
  }
  if (cause instanceof TimeoutFailure) {
    console.error(`Search ${workflowId} timed out: is a worker polling the task queue?`);
    return ApiError.gatewayTimeout("The search took too long. Try again.");
  }
  return err;
};

export const createHotelSearchService = ({ client, taskQueue }: Deps): HotelSearchService => {
  const start = async (query: SearchQuery): Promise<WorkflowHandle<typeof searchHotels>> => {
    try {
      return await client.workflow.start<typeof searchHotels>("searchHotels", {
        taskQueue,
        workflowId: `hotel-search-${randomUUID()}`,
        args: [{ query }],
        workflowExecutionTimeout: SEARCH_EXECUTION_TIMEOUT_MS,
      });
    } catch (err) {
      console.error("Could not start a search workflow:", err);
      throw ApiError.unavailable("Search is unavailable. Try again shortly.");
    }
  };

  return {
    async search(query, signal) {
      const handle = await start(query);

      const cancel = () => {
        handle.cancel().catch((err: Error) => console.error(`Could not cancel ${handle.workflowId}:`, err.message));
      };
      if (signal.aborted) cancel();
      else signal.addEventListener("abort", cancel, { once: true });

      try {
        return await handle.result();
      } catch (err) {
        throw toApiError(err, handle.workflowId);
      } finally {
        signal.removeEventListener("abort", cancel);
      }
    },
  };
};
