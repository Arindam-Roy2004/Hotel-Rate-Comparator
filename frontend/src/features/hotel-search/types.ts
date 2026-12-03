// Mirrors backend/src/modules/hotel-search/hotel-search.types.ts.

export type SearchQuery = {
  city: string;
  checkIn: string;
  checkOut: string;
};

export type Hotel = {
  hotelId: string;
  name: string;
  price: number;
};

export type Supplier = { id: string; name: string };

export type SupplierReport = {
  supplier: Supplier;
  status: 'ok' | 'failed' | 'timed_out';
  offers: number;
};

export type SearchResult =
  | { outcome: 'found'; hotel: Hotel; supplier: Supplier; suppliers: SupplierReport[] }
  | { outcome: 'no_hotels'; suppliers: SupplierReport[] };
