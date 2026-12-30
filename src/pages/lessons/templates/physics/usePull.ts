import { useEffect, useRef, useState } from "react";
import { usePrefersCalm } from "../mechanics/usePrefersCalm";
import { pulledTo, type Pulled } from "./frictionModel";

const PULL_MS = 1500;
const START: Pulled = { slide: 0, stretch: 0, from: 0 };

/** Corpul și inelul: se trag cu degetul, înainte și înapoi, de câte ori vrei. O atingere pe inel trage singură. */
export function usePull(limit: number, max: number) {
  const calm = usePrefersCalm();
  const [at, setAt] = useState(START);
  /** Se mișcă: ținut în mână sau pe drum */
  const [moving, setMoving] = useState(false);
  const frame = useRef(0);
  const stop = () => cancelAnimationFrame(frame.current);
  useEffect(() => stop, []);
  const slideTo = (to: number) => {
    stop();
    const slide = Math.max(0, Math.min(max, to));
    setAt({ slide, stretch: 0, from: slide });
  };
  return {
    ...at,
    moving,
    pullTo: (ring: number) => {
      stop();
      setMoving(true);
      setAt((now) => pulledTo(now, ring, limit, max));
    },
    /** Împingi corpul cu mâna; resortul se strânge la loc */
    pushTo: (to: number) => {
      setMoving(true);
      slideTo(to);
    },
    release: () => setMoving(false),
    reset: () => {
      setMoving(false);
      slideTo(0);
    },
    /** Trage încet până la capăt; dacă nu mai e loc, de la început */
    run: () => {
      const begin = at.slide > max / 2 ? 0 : at.slide;
      slideTo(begin);
      setMoving(true);
      const began = performance.now();
      frame.current = requestAnimationFrame(function next(time) {
        const k = calm ? 1 : Math.min(1, Math.max(0, (time - began) / PULL_MS));
        setAt((now) => pulledTo(now, begin + (max + limit - begin) * k, limit, max));
        if (k < 1) frame.current = requestAnimationFrame(next);
        else setMoving(false);
      });
    },
  };
}
