import { Button } from '@/components/ui/button';
import { SpinnerRing } from '@/components/ui/spinner-ring';
import { useElapsed } from '@/hooks/use-elapsed';
import { formatElapsed, formatNights, nightsBetween } from '@/lib/format';
import type { SearchQuery } from '../types';

/** Matches the backend's supplier deadline (search-policy.ts); here it only drives the meter. */
const SUPPLIER_DEADLINE_MS = 5_000;

/**
 * The search is one request, so there is no per-supplier progress to show. What is known
 * is shown honestly: how long it has run, and that slow suppliers are cut off at the deadline.
 */
export function SearchProgress({ query, onCancel }: { query: SearchQuery; onCancel: () => void }) {
  const elapsed = useElapsed();
  const progress = Math.min(elapsed / SUPPLIER_DEADLINE_MS, 1);

  return (
    <section aria-busy="true" className="rounded-xl bg-surface p-5 shadow-card sm:p-6">
      <div className="flex items-center gap-3">
        <SpinnerRing className="size-5" />
        <div className="min-w-0 flex-1">
          <p role="status" className="text-[15px] font-medium text-ink">
            Comparing rates…
          </p>
          <p className="mt-0.5 text-[13px] text-muted">
            {query.city} · {formatNights(nightsBetween(query.checkIn, query.checkOut))}
          </p>
        </div>
        <span className="tabular font-mono text-[12px] text-subtle">{formatElapsed(elapsed)}</span>
      </div>

      <div className="mt-5 h-1 overflow-hidden rounded-full bg-sunken">
        <div className="h-full rounded-full bg-[#1d56d7]" style={{ width: `${progress * 100}%` }} />
      </div>

      <div className="mt-4 flex justify-end">
        <Button size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </section>
  );
}
