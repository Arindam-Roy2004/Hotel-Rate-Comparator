import { cn } from '@/lib/utils';
import type { SupplierReport } from '../types';

type Tone = 'ok' | 'neutral' | 'warn' | 'err';

const statusOf = (report: SupplierReport): { tone: Tone; text: string } => {
  switch (report.status) {
    case 'ok':
      if (report.offers === 0) return { tone: 'neutral', text: 'No hotels' };
      return { tone: 'ok', text: report.offers === 1 ? '1 offer' : `${report.offers} offers` };
    case 'timed_out':
      return { tone: 'warn', text: 'Timed out' };
    case 'failed':
      return { tone: 'err', text: 'Unavailable' };
  }
};

const BADGE: Record<Tone, string> = {
  ok: 'bg-ok-wash text-ok',
  neutral: 'bg-sunken text-muted',
  warn: 'bg-warn-wash text-warn',
  err: 'bg-err-wash text-err',
};

/** How each supplier answered, one row per supplier. */
export function SupplierList({ suppliers }: { suppliers: SupplierReport[] }) {
  if (suppliers.length === 0) return null;
  return (
    <div>
      <p className="text-[12px] font-medium text-muted">Supplier responses</p>
      <ul className="mt-2 divide-y divide-line">
        {suppliers.map((report) => {
          const { tone, text } = statusOf(report);
          return (
            <li key={report.supplier.id} className="flex items-center justify-between gap-3 py-2">
              <span className="text-[13px] text-ink">{report.supplier.name}</span>
              <span className={cn('rounded-full px-2 py-0.5 text-[12px] font-medium', BADGE[tone])}>{text}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
