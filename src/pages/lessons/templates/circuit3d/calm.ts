import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

/** Cât se poate schimba lumina într-o secundă: aprinsul și stinsul durează cel puțin 0,6 s, deci nu clipesc. */
const PER_SECOND = 1.6;
/** Un LED se aprinde pe loc: mai puțin de o zecime de secundă. */
const AT_ONCE = 12;
/** Cât trebuie să treacă de la schimbarea dinainte ca următoarea să poată fi bruscă */
export const REST_MS = 500;

/** Cât de repede se schimbă ce pornește curentul: pe loc, dar lin când cineva apasă repede, ca ecranul să nu clipească. */
export const switchSpeed = (sinceLastMs: number, calm: boolean) => (calm || sinceLastMs < REST_MS ? PER_SECOND : AT_ONCE);

/** Duce lin o valoare spre țintă și o aplică direct pe obiecte, fără să redeseneze React. Pornește de la `initial`. */
export function useCalm(target: number, apply: (value: number) => void, initial = target, speed?: (sinceLastMs: number) => number): void {
  const value = useRef<number | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  const changedAt = useRef(-Infinity);
  const perSecond = useRef(PER_SECOND);
  const speedRef = useRef(speed);
  speedRef.current = speed;
  // Scena se redesenează doar la cerere: o țintă nouă cere primul cadru.
  useLayoutEffect(() => {
    const now = performance.now();
    perSecond.current = speedRef.current?.(now - changedAt.current) ?? PER_SECOND;
    changedAt.current = now;
    invalidate();
  }, [target, invalidate]);
  useFrame((_, dt) => {
    const from = value.current ?? initial;
    if (value.current !== null && from === target) return;
    const step = perSecond.current * Math.min(dt, 0.05);
    const next = Math.abs(target - from) <= step ? target : from + Math.sign(target - from) * step;
    value.current = next;
    apply(next);
    if (next !== target) invalidate();
  });
}

/** Ca `useCalm`, pentru ce pornește și oprește curentul (LED-ul, lumina lui, butonul, electronii): se schimbă pe loc. */
export function useSwitched(target: number, apply: (value: number) => void, initial = target): void {
  useCalm(target, apply, initial, (sinceLastMs) => switchSpeed(sinceLastMs, prefersReducedMotion()));
}

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
