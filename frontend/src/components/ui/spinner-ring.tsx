import { cn } from '@/lib/utils';

/** A thin spinning arc on a faint track: the "working" mark. */
export function SpinnerRing({ className }: { className?: string }) {
  return (
    <span className={cn('relative grid size-4 shrink-0 place-items-center text-brand', className)} aria-hidden>
      <svg viewBox="0 0 20 20" className="absolute inset-0 size-full animate-spin [animation-duration:1.1s]">
        <circle cx="10" cy="10" r="8.5" fill="none" stroke="var(--line)" strokeWidth="2" />
        <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray="14 60" />
      </svg>
    </span>
  );
}
