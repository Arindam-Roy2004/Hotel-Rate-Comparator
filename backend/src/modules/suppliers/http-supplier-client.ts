import { z } from "zod";
import type { Hotel } from "../hotel-search/hotel-search.types.js";
import { ATTEMPT_HEADER, SupplierRequestError, type SupplierClient } from "./supplier-client.js";

const hotelListSchema = z.array(
  z.object({
    hotelId: z.string().min(1),
    name: z.string().min(1),
    price: z.number().positive().finite(),
  }),
);

// Statuses that describe a passing condition on the supplier's side.
const RETRYABLE_STATUSES = new Set([408, 429]);
const isRetryableStatus = (status: number) => status >= 500 || RETRYABLE_STATUSES.has(status);

/**
 * A supplier reached over HTTP: `GET {baseUrl}/hotels?city&checkIn&checkOut`
 * answering a JSON array of `{ hotelId, name, price }`.
 *
 * Network errors and aborts are passed through untouched: the caller decides
 * whether to retry them.
 */
export const createHttpSupplierClient = (baseUrl: string, fetchFn: typeof fetch = fetch): SupplierClient => {
  // A trailing slash makes "hotels" resolve under the base path, not replace it.
  const endpoint = new URL("hotels", baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);

  return {
    async searchHotels(query, { signal, attempt }): Promise<Hotel[]> {
      const url = new URL(endpoint);
      url.search = new URLSearchParams(query).toString();

      const response = await fetchFn(url, {
        signal,
        headers: { accept: "application/json", [ATTEMPT_HEADER]: String(attempt) },
      });

      if (!response.ok) {
        throw new SupplierRequestError(`Supplier answered HTTP ${response.status}`, {
          retryable: isRetryableStatus(response.status),
        });
      }

      const parsed = hotelListSchema.safeParse(await response.json().catch(() => undefined));
      if (!parsed.success) {
        // The same request will get the same malformed answer.
        throw new SupplierRequestError("Supplier sent a response we could not read", { retryable: false });
      }
      return parsed.data;
    },
  };
};
