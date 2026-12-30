import { useEffect, useRef, useState } from "react";
import { lengthOf, motionAt, type Spring } from "./springModel";

/** Lungimea resortului, cadru cu cadru. Alt resort apare direct gol, liniștit. */
export function useSpringLength(spring: Spring, grams: number, calm: boolean): number {
  const [length, setLength] = useState(() => lengthOf(spring, grams));
  const current = useRef(length);
  const shown = useRef(spring);
  useEffect(() => {
    const to = lengthOf(spring, grams);
    if (shown.current !== spring) {
      shown.current = spring;
      current.current = to;
      setLength(to);
      return;
    }
    if (current.current === to) return;
    const motion = { spring, grams, calm, from: current.current };
    let frame = 0;
    let start: number | null = null;
    const draw = (now: number) => {
      start ??= now;
      const next = motionAt(motion, (now - start) / 1000);
      current.current = next.length;
      setLength(next.length);
      if (!next.still) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [spring, grams, calm]);
  return length;
}
