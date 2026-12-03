import { request } from '@/lib/api';
import type { SearchQuery, SearchResult } from './types';

export type SearchHotels = (query: SearchQuery, signal: AbortSignal) => Promise<SearchResult>;

export const searchHotels: SearchHotels = (query, signal) =>
  request<SearchResult>('/api/search-hotels', { method: 'POST', body: query, signal });
