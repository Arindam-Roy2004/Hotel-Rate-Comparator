import { CaretDown, Flask } from '@phosphor-icons/react';
import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { DEMO_CITIES } from '../demo-cities';

/**
 * A small trigger in the search card that opens the demo cities in a floating panel, so it
 * never pushes the results down. Picking a city searches it straight away.
 */
export function ScenarioPicker({ disabled, onPick }: { disabled: boolean; onPick: (city: string) => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  // Close on a click outside or on Escape.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const pick = (city: string) => {
    setOpen(false);
    onPick(city);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        disabled={disabled}
        aria-expanded={open}
        aria-controls={panelId}
        className={cn(
          'flex h-10 items-center gap-1.5 rounded-[7px] px-2.5 text-[13px] font-medium text-muted transition-colors hover:bg-sunken hover:text-ink disabled:opacity-50',
          open && 'bg-sunken text-ink',
        )}
      >
        <Flask size={15} aria-hidden />
        Test scenarios
        <CaretDown size={12} aria-hidden className={cn('transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div id={panelId} className="absolute right-0 z-20 mt-2 w-[min(calc(100vw-2rem),320px)] overflow-hidden rounded-xl bg-surface shadow-panel">
          <ul aria-label="Test scenarios" className="max-h-[min(60vh,400px)] overflow-y-auto p-1.5">
            {DEMO_CITIES.map(({ city, hint }) => (
              <li key={city}>
                <button
                  type="button"
                  onClick={() => pick(city)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-sunken"
                >
                  <span className="text-[13px] font-medium text-ink">{city}</span>
                  <span className="text-[12px] text-muted">{hint}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
