import { SealCheck } from '@phosphor-icons/react';
import { CloseButton } from '@/components/ui/close-button';
import { formatNights, formatPrice, nightsBetween } from '@/lib/format';
import type { SearchQuery, SearchResult } from '../types';
import { SupplierList } from './supplier-list';

type Found = Extract<SearchResult, { outcome: 'found' }>;

export function BestRateCard({ query, result, onDismiss }: { query: SearchQuery; result: Found; onDismiss: () => void }) {
  const nights = nightsBetween(query.checkIn, query.checkOut);
  return (
    <section aria-label="Best rate" className="overflow-hidden rounded-xl bg-surface shadow-card">
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-wash px-2.5 py-1 text-[12px] font-medium text-brand">
            <SealCheck size={14} weight="fill" aria-hidden />
            Best rate
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[13px] text-muted">
              via <span className="font-medium text-ink">{result.supplier.name}</span>
            </span>
            <CloseButton label="Close result" onClick={onDismiss} className="-mr-1.5" />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h2 className="text-[26px] leading-tight font-semibold tracking-[-0.02em] text-ink-strong">{result.hotel.name}</h2>
            <p className="mt-1 text-[13px] text-muted">
              {query.city} · {formatNights(nights)}
            </p>
          </div>
          <div className="sm:text-right">
            <p aria-label="Price" className="tabular text-[30px] leading-none font-semibold tracking-[-0.02em] text-ink-strong">
              {formatPrice(result.hotel.price)}
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-line bg-tray px-5 pt-4 pb-2 sm:px-6">
        <SupplierList suppliers={result.suppliers} />
      </div>
    </section>
  );
}
