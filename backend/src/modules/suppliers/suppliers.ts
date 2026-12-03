// The suppliers we compare, in priority order: when two offers cost the same,
// the supplier listed first wins. Plain data with no I/O, so the workflow
// sandbox can import it.
//
// Adding a supplier starts here. The compiler then points at every place that
// needs it: its URL in worker.ts and its mock behaviour in scenarios.ts.
export const SUPPLIERS = [
  { id: "A", name: "Supplier A" },
  { id: "B", name: "Supplier B" },
] as const;

export type SupplierId = (typeof SUPPLIERS)[number]["id"];

export type Supplier = { id: SupplierId; name: string };
