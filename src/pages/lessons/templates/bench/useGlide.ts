import { useEffect, useRef, useState } from "react";
import { usePrefersCalm } from "../mechanics/usePrefersCalm";

/** Un număr care ajunge lin la `target`; cu animații reduse, direct. */
export function useGlide(target: number, ms = 600): number {
  const calm = usePrefersCalm();
  const [shown, setShown] = useState(target);
  const now = useRef(target);
  useEffect(() => {
    const from = now.current;
    if (from === target) return;
    const began = performance.now();
    let frame = requestAnimationFrame(function next(at) {
      const k = calm ? 1 : Math.min(1, Math.max(0, (at - began) / ms));
      now.current = k === 1 ? target : from + (target - from) * (1 - (1 - k) ** 3);
      setShown(now.current);
      if (k < 1) frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, ms, calm]);
  return shown;
}
