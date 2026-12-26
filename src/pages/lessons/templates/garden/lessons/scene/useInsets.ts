import { useEffect, useRef, useState } from "react";
import type { ScreenInsets } from "../../lab/labCamera";

/** Distanța dintre interfață și ghivece (px). */
const GAP = 8;
/** De la lățimea asta bula stă în stânga plantelor, nu deasupra lor (la fel în scene-lesson.css). */
const WIDE_PX = 600;

export const isWideScreen = () => window.matchMedia(`(min-width: ${WIDE_PX}px)`).matches;

/**
 * Cât acoperă interfața sus și jos; doar crește, ca să nu se miște camera la fiecare text care se schimbă.
 * Când se schimbă `phase` se măsoară din nou.
 */
export function useInsets(phase: string) {
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [insets, setInsets] = useState<ScreenInsets>({ top: 0, bottom: 0 });
  useEffect(() => {
    const top = topRef.current;
    const bottom = bottomRef.current;
    const root = top?.parentElement;
    if (!top || !bottom || !root) return;
    let size = "";
    const measure = () => {
      const box = root.getBoundingClientRect();
      const above = box.width >= WIDE_PX ? (top.firstElementChild ?? top) : top;
      const now = {
        top: above.getBoundingClientRect().bottom - box.top + GAP,
        bottom: box.bottom - bottom.getBoundingClientRect().top + GAP,
      };
      const key = `${box.width}x${box.height}`;
      const resized = key !== size;
      size = key;
      setInsets((prev) => {
        const next = resized ? now : { top: Math.max(prev.top, now.top), bottom: Math.max(prev.bottom, now.bottom) };
        return next.top === prev.top && next.bottom === prev.bottom ? prev : next;
      });
    };
    const observer = new ResizeObserver(measure);
    for (const el of [root, top, bottom]) observer.observe(el);
    return () => observer.disconnect();
  }, [phase]);
  return { topRef, bottomRef, insets };
}
