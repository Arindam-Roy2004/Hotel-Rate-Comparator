import { X } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

/** A small X that dismisses the thing it sits in. */
export function CloseButton({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn('grid size-7 place-items-center rounded-md text-subtle transition-colors hover:bg-sunken hover:text-ink', className)}
    >
      <X size={14} weight="bold" aria-hidden />
    </button>
  );
}
