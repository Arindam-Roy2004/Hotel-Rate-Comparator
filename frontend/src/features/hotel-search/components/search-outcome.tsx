import { ArrowClockwise, MagnifyingGlass, Prohibit, WarningCircle } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { CloseButton } from '@/components/ui/close-button';
import { cn } from '@/lib/utils';
import type { SearchState } from '../use-hotel-search';
import { BestRateCard } from './best-rate-card';
import { SearchProgress } from './search-progress';
import { SupplierList } from './supplier-list';

/** A centred message about how a search ended, with an optional action and detail below. */
function Notice({ tone = 'neutral', icon, title, role = 'status', children, action, footer, onDismiss }: { tone?: 'neutral' | 'error'; icon: ReactNode; title: string; role?: 'status' | 'alert'; children?: ReactNode; action?: ReactNode; footer?: ReactNode; onDismiss: () => void }) {
  return (
    <section className="relative overflow-hidden rounded-xl bg-surface shadow-card">
      <CloseButton label="Close" onClick={onDismiss} className="absolute top-3 right-3" />
      <div className="flex flex-col items-center px-6 py-8 text-center">
        <span className={cn('grid size-10 place-items-center rounded-full', tone === 'error' ? 'bg-err-wash text-err' : 'bg-sunken text-muted')} aria-hidden>
          {icon}
        </span>
        <p role={role} className="mt-3 text-[15px] font-medium text-ink">
          {title}
        </p>
        {children && <p className="mt-1 max-w-sm text-[13px] text-muted">{children}</p>}
        {action && <div className="mt-4">{action}</div>}
      </div>
      {footer && <div className="border-t border-line bg-tray px-5 pt-4 pb-2 sm:px-6">{footer}</div>}
    </section>
  );
}

type Props = {
  state: SearchState;
  onCancel: () => void;
  onRetry: () => void;
  onDismiss: () => void;
};

export function SearchOutcome({ state, onCancel, onRetry, onDismiss }: Props) {
  switch (state.status) {
    case 'idle':
      return null;

    case 'loading':
      // Keyed by query so a new search restarts the timer.
      return <SearchProgress key={JSON.stringify(state.query)} query={state.query} onCancel={onCancel} />;

    case 'cancelled':
      return (
        <Notice
          onDismiss={onDismiss}
          icon={<Prohibit size={20} />}
          title="Search cancelled."
          action={
            <Button size="sm" onClick={onRetry}>
              <ArrowClockwise />
              Search again
            </Button>
          }
        />
      );

    case 'error':
      return (
        <Notice
          onDismiss={onDismiss}
          tone="error"
          role="alert"
          icon={<WarningCircle size={20} weight="fill" />}
          title={state.message}
          action={
            <Button size="sm" onClick={onRetry}>
              <ArrowClockwise />
              Try again
            </Button>
          }
        />
      );

    case 'success':
      if (state.result.outcome === 'found') return <BestRateCard query={state.query} result={state.result} onDismiss={onDismiss} />;
      return (
        <Notice onDismiss={onDismiss} icon={<MagnifyingGlass size={20} />} title="No hotels found" footer={<SupplierList suppliers={state.result.suppliers} />}>
          Try other dates or another city.
        </Notice>
      );
  }
}
