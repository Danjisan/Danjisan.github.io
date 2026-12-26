import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

/** Lucrurile pe care le ții în mână: le iei dintr-un buton și le duci deasupra ghiveciului. */
export type HandItem = "soil" | "finger" | "bean" | "water" | "ph";

/** Locul degetului pe ecran (px) și cu cât stă obiectul deasupra lui, ca să se vadă */
export interface HandAt {
  x: number;
  y: number;
  lift: number;
}

/** Sub atâția pixeli e o atingere, nu o tragere */
const TAP_SLOP = 8;
const FINGER_LIFT = 44;

export interface Hand {
  item: HandItem | null;
  /** `null` cât timp obiectul lucrează singur, după o atingere */
  at: RefObject<HandAt | null>;
  /** Scena spune deasupra cărui ghiveci e punctul */
  locate: RefObject<(at: HandAt) => string | null>;
  /** Pentru butonul din care iei obiectul; `onTap` = l-ai atins fără să tragi */
  grab: (item: HandItem, onTap: () => void, onTake?: () => void) => {
    className: string;
    onPointerDown: (e: ReactPointerEvent) => void;
    onClick: (e: ReactMouseEvent) => void;
  };
  /** Obiectul se duce singur la ghiveci */
  auto: (item: HandItem) => void;
  release: () => void;
}

export function useHand(onDrop: (item: HandItem, target: string | null) => void): Hand {
  const [item, setItem] = useState<HandItem | null>(null);
  const at = useRef<HandAt | null>(null);
  const locate = useRef<(at: HandAt) => string | null>(() => null);
  const drop = useRef(onDrop);
  const stop = useRef<(() => void) | null>(null);
  /** După o tragere, browserul trimite uneori și un click pe buton */
  const dragged = useRef(false);
  useEffect(() => {
    drop.current = onDrop;
  });
  useEffect(() => () => stop.current?.(), []);

  const release = useCallback(() => {
    stop.current?.();
    stop.current = null;
    at.current = null;
    setItem(null);
  }, []);

  const auto = useCallback((next: HandItem) => {
    stop.current?.();
    stop.current = null;
    at.current = null;
    setItem(next);
  }, []);

  const start = (next: HandItem, e: ReactPointerEvent, onTake?: () => void) => {
    if (e.button !== 0 || stop.current) return;
    dragged.current = false;
    const { pointerId, clientX, clientY } = e;
    const lift = e.pointerType === "touch" ? FINGER_LIFT : 0;
    const move = (m: PointerEvent) => {
      if (m.pointerId !== pointerId) return;
      if (!dragged.current) {
        if (Math.hypot(m.clientX - clientX, m.clientY - clientY) < TAP_SLOP) return;
        dragged.current = true;
        setItem(next);
        onTake?.();
      }
      at.current = { x: m.clientX, y: m.clientY, lift };
    };
    const end = (u: PointerEvent) => {
      if (u.pointerId !== pointerId) return;
      const last = at.current;
      const target = u.type === "pointerup" && last ? locate.current(last) : null;
      if (dragged.current) {
        release();
        drop.current(next, target);
      } else {
        stop.current?.();
        stop.current = null;
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    stop.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  };

  const grab: Hand["grab"] = (next, onTap, onTake) => ({
    className: "home-grab",
    onPointerDown: (e) => start(next, e, onTake),
    onClick: (e) => {
      // `detail` 0 = de la tastatură
      if (dragged.current && e.detail > 0) dragged.current = false;
      else onTap();
    },
  });

  return { item, at, locate, grab, auto, release };
}
