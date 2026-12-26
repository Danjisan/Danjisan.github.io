import { useCallback, useEffect, useRef, useState } from "react";

export const LAB_MAX_DAYS = 70;
/** La viteza ×1, o zi de experiment durează atâtea secunde. */
export const SECONDS_PER_DAY = 20;
export const LAB_SPEEDS = [1, 4, 16] as const;

const MAX_HOUR = LAB_MAX_DAYS * 24;

/**
 * Ceasul virtual al laboratorului. Starea React se schimbă doar la ore întregi
 * (simularea merge pe ore), ora exactă stă într-un ref.
 * `stopAt` oprește timpul la o oră anume (ex. ziua până la care rulează un pas de lecție).
 */
export function useLabClock(initialSpeed = 1, initialHour = 0, maxHour = MAX_HOUR) {
  const [hour, setHour] = useState(Math.floor(initialHour));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(initialSpeed);
  const [stopAt, setStopAt] = useState(maxHour);
  const exact = useRef(initialHour);

  useEffect(() => {
    if (!playing) return;
    const limit = Math.min(stopAt, maxHour);
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      exact.current = Math.min(limit, exact.current + (dt * speed * 24) / SECONDS_PER_DAY);
      const h = Math.floor(exact.current);
      setHour((prev) => (prev === h ? prev : h));
      if (exact.current >= limit) {
        setPlaying(false);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, stopAt, maxHour]);

  const seek = useCallback((h: number) => {
    exact.current = Math.min(maxHour, Math.max(0, h));
    setHour(Math.floor(exact.current));
  }, [maxHour]);
  /** Ora exactă, cu tot cu fracțiune: la viteză mică o oră ține mult */
  const exactHour = useCallback(() => exact.current, []);

  return { hour, exactHour, maxHour, playing, setPlaying, speed, setSpeed, stopAt, setStopAt, seek };
}
