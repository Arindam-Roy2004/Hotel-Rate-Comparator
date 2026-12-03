import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiRequestError, errorMessage, isAbort } from '@/lib/api';
import type { SearchHotels } from './api';
import type { SearchQuery, SearchResult } from './types';

export type FieldErrors = Partial<Record<keyof SearchQuery, string>>;

/** Every state after idle remembers its query, so the UI can describe it and retry it. */
export type SearchState =
  | { status: 'idle' }
  | { status: 'loading'; query: SearchQuery }
  | { status: 'success'; query: SearchQuery; result: SearchResult }
  | { status: 'error'; query: SearchQuery; message: string; fieldErrors: FieldErrors }
  | { status: 'cancelled'; query: SearchQuery };

const FIELDS: Array<keyof SearchQuery> = ['city', 'checkIn', 'checkOut'];

const fieldErrorsOf = (err: unknown): FieldErrors => {
  if (!(err instanceof ApiRequestError)) return {};
  const errors: FieldErrors = {};
  for (const field of FIELDS) {
    const message = err.issueFor(field);
    if (message) errors[field] = message;
  }
  return errors;
};

/**
 * One search at a time. Starting a new search or cancelling aborts the request
 * in flight; the server sees the disconnect and cancels its workflow.
 */
export function useHotelSearch(search: SearchHotels) {
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  const controllerRef = useRef<AbortController | null>(null);

  // Leaving the page cancels a search that is still running.
  useEffect(() => () => controllerRef.current?.abort(), []);

  const submit = useCallback(
    async (query: SearchQuery) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      setState({ status: 'loading', query });

      try {
        const result = await search(query, controller.signal);
        if (controllerRef.current === controller) setState({ status: 'success', query, result });
      } catch (err) {
        // A newer search replaced this one; its outcome no longer matters.
        if (controllerRef.current !== controller) return;
        setState(
          isAbort(err)
            ? { status: 'cancelled', query }
            : { status: 'error', query, message: errorMessage(err), fieldErrors: fieldErrorsOf(err) },
        );
      } finally {
        if (controllerRef.current === controller) controllerRef.current = null;
      }
    },
    [search],
  );

  const cancel = useCallback(() => controllerRef.current?.abort(), []);

  const retry = useCallback(() => {
    if (state.status !== 'idle') void submit(state.query);
  }, [state, submit]);

  /** Clears a finished search and goes back to the empty page. */
  const dismiss = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setState({ status: 'idle' });
  }, []);

  return { state, submit, cancel, retry, dismiss };
}
