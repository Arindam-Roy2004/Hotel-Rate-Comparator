import type { ReactNode } from 'react';
import { SiteHeader } from './site-header';
import { ThemeToggle } from './theme-toggle';

/** The frame every screen sits in: the sky behind the top of the page, the header, one centred column. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate min-h-svh">
      <div aria-hidden className="sky pointer-events-none absolute inset-x-0 top-0 -z-10 h-[880px]" />
      <SiteHeader>
        <ThemeToggle className="text-white hover:bg-white/10" />
      </SiteHeader>
      <main className="mx-auto w-full max-w-[720px] px-4 pb-24">{children}</main>
    </div>
  );
}
