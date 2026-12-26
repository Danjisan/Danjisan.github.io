import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

/** Cât se poate schimba lumina într-o secundă: aprinsul și stinsul durează cel puțin 0,6 s, deci nu clipesc. */
const PER_SECOND = 1.6;

/** Duce lin o valoare spre țintă și o aplică direct pe obiecte, fără să redeseneze React. Pornește de la `initial`. */
export function useCalm(target: number, apply: (value: number) => void, initial = target): void {
  const value = useRef<number | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  // Scena se redesenează doar la cerere: o țintă nouă cere primul cadru.
  useEffect(() => invalidate(), [target, invalidate]);
  useFrame((_, dt) => {
    const from = value.current ?? initial;
    if (value.current !== null && from === target) return;
    const step = PER_SECOND * Math.min(dt, 0.05);
    const next = Math.abs(target - from) <= step ? target : from + Math.sign(target - from) * step;
    value.current = next;
    apply(next);
    if (next !== target) invalidate();
  });
}

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
