import { Buildings } from '@phosphor-icons/react';
import type { ReactNode } from 'react';

/** A transparent bar over the hero's sky: white text, a hairline underneath. */
export function SiteHeader({ children }: { children: ReactNode }) {
  return (
    <header className="border-b border-white/10">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <a href="/" className="flex items-center gap-2.5 rounded-md text-white" aria-label="Hotel Rate Comparator, home">
          <span className="btn-primary grid size-7 place-items-center rounded-[7px]" aria-hidden>
            <Buildings size={15} weight="fill" />
          </span>
          <span className="text-[15px] font-semibold tracking-tight">Hotel Rate Comparator</span>
        </a>
        <nav aria-label="Tools" className="flex items-center gap-1">
          {children}
        </nav>
      </div>
    </header>
  );
}
