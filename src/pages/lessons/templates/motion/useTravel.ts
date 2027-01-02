import { useEffect, useRef, useState } from "react";
import { usePrefersCalm } from "../mechanics/usePrefersCalm";

/** Ceasul mișcării: merge lin de la un moment la altul. Cu animațiile reduse, sare direct la capăt. */
export function useTravel(begin = 0) {
  const calm = usePrefersCalm();
  const [time, setTime] = useState(begin);
  const [playing, setPlaying] = useState(false);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const play = (from: number, to: number, ms: number, onEnd?: () => void) => {
    cancelAnimationFrame(frame.current);
    setPlaying(true);
    setTime(from);
    const began = performance.now();
    frame.current = requestAnimationFrame(function next(now) {
      const k = calm ? 1 : Math.min(1, Math.max(0, (now - began) / ms));
      setTime(from + (to - from) * k);
      if (k < 1) {
        frame.current = requestAnimationFrame(next);
        return;
      }
      setPlaying(false);
      onEnd?.();
    });
  };
  return { time, playing, play };
}
