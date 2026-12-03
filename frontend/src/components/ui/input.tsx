import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** A bordered text or date input; leaves room on the left for a Field icon. */
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-11 w-full min-w-0 rounded-lg border border-line bg-surface pr-3 pl-10 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-150',
        'placeholder:text-subtle disabled:cursor-not-allowed disabled:opacity-60',
        'focus-visible:border-[#1d56d7] focus-visible:ring-3 focus-visible:ring-[#1d56d7]/15',
        'aria-invalid:border-err aria-invalid:ring-3 aria-invalid:ring-err/15',
        className,
      )}
      {...props}
    />
  );
}
