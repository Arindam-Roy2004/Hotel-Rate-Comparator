import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

type Preference = 'light' | 'dark' | 'system';
type Resolved = 'light' | 'dark';

/** Also read by the inline script in index.html, which applies the theme before first paint. */
const STORAGE_KEY = 'hotel-rates:theme';

const ThemeContext = createContext<{ resolved: Resolved; setPreference: (p: Preference) => void } | null>(null);

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

function readPreference(): Preference {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<Preference>(readPreference);
  const [prefersDark, setPrefersDark] = useState(systemDark);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setPrefersDark(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const resolved: Resolved = preference === 'system' ? (prefersDark ? 'dark' : 'light') : preference;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolved === 'dark');
  }, [resolved]);

  const setPreference = useCallback((next: Preference) => {
    setPreferenceState(next);
    try {
      if (next === 'system') window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* the preference just won't persist */
    }
  }, []);

  const value = useMemo(() => ({ resolved, setPreference }), [resolved, setPreference]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>');
  return context;
}
