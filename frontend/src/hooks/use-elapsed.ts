import { useEffect, useState } from 'react';

/** Milliseconds since the component mounted, updated every `tickMs`. */
export function useElapsed(tickMs = 100) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => setElapsed(Date.now() - startedAt), tickMs);
    return () => window.clearInterval(timer);
  }, [tickMs]);

  return elapsed;
}
