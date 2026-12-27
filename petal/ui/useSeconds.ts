import { useEffect, useRef, useState } from "react";

/** Whole seconds since \`running\` began, or since \`since\` (a time in ms). Counts up while it runs, else 0. */
export function useSeconds(running = true, since?: number): number {
  const [now, setNow] = useState(() => Date.now());
  const began = useRef<number>(undefined);
  if (!running) began.current = undefined;
  else began.current ??= Date.now();
  useEffect(() => {
    if (!running) return;
    const tick = (): void => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [running]);
  const from = since ?? began.current;
  return running && from !== undefined ? Math.max(0, Math.floor((now - from) / 1000)) : 0;
}

/** A time in words short enough for a button: "12 s", "2 min 5 s". */
export const duration = (seconds: number): string =>
  seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
