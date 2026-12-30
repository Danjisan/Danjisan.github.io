import { useCallback, useEffect, useRef, useState } from "react";
import { invalidate } from "@react-three/fiber";
import { START_VIEW, isSameView, mixView, type View } from "./view";

const RESET_MS = 450;

/** Vederea mesei: se schimbă fără să redeseneze React și se întoarce lin la cea de pornire. */
export function useTableView(initial: View = START_VIEW) {
  const [turned, setTurned] = useState(false);
  const view = useRef<View>(initial);
  /** Vederea la care se întoarce „Îndreaptă vederea” */
  const home = useRef<View>(initial);
  const frame = useRef(0);

  const changeView = useCallback((next: View) => {
    cancelAnimationFrame(frame.current);
    view.current = next;
    setTurned(!isSameView(next, home.current));
    invalidate();
  }, []);

  /** `aside`: doar o apropiere; „Îndreaptă vederea” duce tot unde ducea. */
  const goTo = useCallback((to: View, ms: number, aside = false) => {
    if (!aside) home.current = to;
    cancelAnimationFrame(frame.current);
    const start = view.current;
    const began = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - began) / ms));
      view.current = mixView(start, to, t * t * (3 - 2 * t));
      invalidate();
      if (t < 1) frame.current = requestAnimationFrame(step);
      else setTurned(!isSameView(to, home.current));
    };
    frame.current = requestAnimationFrame(step);
  }, []);
  const straighten = useCallback(() => goTo(home.current, RESET_MS), [goTo]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return { view, turned, changeView, goTo, straighten };
}
