import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from "react";
import type { Insets, Orbit } from "./LabScene";

/** Mutat și apropiat cu degetele, cu mouse-ul sau din butoane, la fel pentru schema 2D și pentru scena 3D. */

export interface PanZoom {
  /** Cât e mutată imaginea, în pixeli la mărimea ei normală */
  x: number;
  y: number;
  zoom: number;
}

const MIN = 0.7;
const MAX = 7;
const TAP_SLOP = 8;

export function usePanZoom({ stage, insets, orbit, onChange, onTap }: {
  stage: () => HTMLElement | null | undefined;
  insets: RefObject<Insets>;
  /** Clic dreapta sau Shift rotește scena 3D; lipsește = nu se rotește */
  orbit: RefObject<Orbit> | null;
  onChange: () => void;
  onTap: () => void;
}) {
  const at = useRef<PanZoom>({ x: 0, y: 0, zoom: 1 });
  /** S-a mutat ceva, deci are rost butonul de revenire */
  const [moved, setMoved] = useState(false);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ moved: false, turning: false });
  const latest = useRef({ stage, orbit, onChange, onTap });
  latest.current = { stage, orbit, onChange, onTap };

  const changed = useCallback(() => {
    setMoved(true);
    latest.current.onChange();
  }, []);
  /** `x`, `y` = locul de pe ecran care rămâne pe loc; fără ele, mijlocul */
  const zoomBy = useCallback((factor: number, point?: { x: number; y: number }) => {
    const now = at.current;
    const zoom = Math.min(MAX, Math.max(MIN, now.zoom * factor));
    const box = latest.current.stage()?.getBoundingClientRect();
    if (point && box) {
      const { top, bottom } = insets.current;
      const x = point.x - box.left - box.width / 2;
      const y = point.y - box.top - box.height / 2 - (top - bottom) / 2;
      now.x += x / zoom - x / now.zoom;
      now.y += y / zoom - y / now.zoom;
    }
    now.zoom = zoom;
    changed();
  }, [changed, insets]);
  const reset = useCallback(() => {
    at.current.x = at.current.y = 0;
    at.current.zoom = 1;
    const turn = latest.current.orbit?.current;
    if (turn) turn.azimuth = turn.elevation = 0;
    setMoved(false);
    latest.current.onChange();
  }, []);

  const handlers = useMemo(() => {
    const middle = () => {
      const all = [...fingers.current.values()];
      const x = all.reduce((sum, p) => sum + p.x, 0) / all.length;
      const y = all.reduce((sum, p) => sum + p.y, 0) / all.length;
      return { x, y, apart: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 };
    };
    return {
      down: (e: PointerEvent) => {
        if (fingers.current.size === 0) gesture.current = { moved: false, turning: e.button === 2 || e.shiftKey };
        else gesture.current.moved = true;
        fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      move: (e: PointerEvent) => {
        const finger = fingers.current.get(e.pointerId);
        if (!finger) return;
        if (!gesture.current.moved && Math.hypot(e.clientX - finger.x, e.clientY - finger.y) < TAP_SLOP) return;
        gesture.current.moved = true;
        const before = middle();
        fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const now = middle();
        const [dx, dy] = [now.x - before.x, now.y - before.y];
        const turn = latest.current.orbit?.current;
        if (gesture.current.turning && turn) {
          turn.azimuth -= dx * 0.007;
          turn.elevation = Math.min(1.2, Math.max(-1.2, turn.elevation + dy * 0.005));
        } else {
          at.current.x += dx / at.current.zoom;
          at.current.y += dy / at.current.zoom;
          if (before.apart > 0 && now.apart > 0) zoomBy(now.apart / before.apart, now);
        }
        changed();
      },
      up: (e: PointerEvent) => {
        if (!fingers.current.delete(e.pointerId)) return;
        if (fingers.current.size === 0 && !gesture.current.moved && e.type === "pointerup" && !gesture.current.turning) latest.current.onTap();
      },
    };
  }, [changed, zoomBy]);

  return { at, moved, zoomBy, reset, handlers };
}

/** Rotița mouse-ului: React o ascultă pasiv, deci pagina s-ar mișca și ea. */
export function useWheelZoom(active: boolean, stage: () => HTMLElement | null | undefined, zoomBy: (factor: number, point: { x: number; y: number }) => void) {
  const find = useRef(stage);
  find.current = stage;
  useEffect(() => {
    const element = active ? find.current() : null;
    if (!element) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0022), { x: e.clientX, y: e.clientY });
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [active, zoomBy]);
}
