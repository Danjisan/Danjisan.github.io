import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { prefersReducedMotion } from "../../lessons/templates/circuit3d/calm";

/**
 * Duce lin valorile județelor spre țintă și le aplică pe obiecte, fără să redeseneze React. Pornește de la zero.
 * `redo`: când se schimbă, valorile se aplică din nou, chiar dacă sunt aceleași.
 */
export function useGrowth(targets: number[], apply: (values: number[]) => void, redo?: unknown): void {
  const values = useRef<number[]>(targets.map(() => 0));
  const settled = useRef(false);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    settled.current = false;
    invalidate();
  }, [targets, redo, invalidate]);
  useFrame((_, dt) => {
    if (settled.current) return;
    const ease = prefersReducedMotion() ? 1 : 1 - Math.exp(-5 * Math.min(dt, 0.05));
    let moving = false;
    values.current = targets.map((target, i) => {
      const next = values.current[i] + (target - values.current[i]) * ease;
      if (Math.abs(target - next) < 0.004) return target;
      moving = true;
      return next;
    });
    apply(values.current);
    settled.current = !moving;
    if (moving) invalidate();
  });
}
