import { useEffect, useRef } from "react";

const TICK_MS = 100;

/** Strică piesele care stau prea mult încinse. Dacă desfaci un fir la timp, se răcesc și scapă. */
export function useHeating(hot: ReadonlyMap<string, number>, onBurn: (id: string) => void) {
  const spent = useRef(new Map<string, number>());
  useEffect(() => {
    for (const id of spent.current.keys()) if (!hot.has(id)) spent.current.delete(id);
    if (hot.size === 0) return;
    const timer = window.setInterval(() => {
      for (const [id, lasts] of hot) {
        const next = (spent.current.get(id) ?? 0) + TICK_MS;
        spent.current.set(id, next);
        if (next === lasts) onBurn(id);
      }
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [hot, onBurn]);
}
