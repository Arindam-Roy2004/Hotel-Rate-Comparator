import type { ReactNode } from 'react';

type Props = {
  id: string;
  label: ReactNode;
  icon: ReactNode;
  error?: string;
  children: ReactNode;
};

/** A label above an input with an icon set inside it, and the field's error below. */
export function Field({ id, label, icon, error, children }: Props) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-[13px] font-medium text-ink">
        {label}
      </label>
      <div className="relative mt-1.5">
        <span className={error ? 'pointer-events-none absolute inset-y-0 left-3.5 z-10 flex items-center text-err' : 'pointer-events-none absolute inset-y-0 left-3.5 z-10 flex items-center text-subtle'} aria-hidden>
          {icon}
        </span>
        {children}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-[12px] text-err">
          {error}
        </p>
      )}
    </div>
  );
}
