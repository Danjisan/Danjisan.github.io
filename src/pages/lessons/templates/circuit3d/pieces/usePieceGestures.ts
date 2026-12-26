import { useEffect, useRef, type RefObject } from "react";
import { invalidate } from "@react-three/fiber";
import { MathUtils, Quaternion, Vector3, type PerspectiveCamera } from "three";
import { TAP_SLOP } from "../picking";
import { rotateView, zoomView, type ScreenPoint, type View } from "../view";

/** Pe masă: un deget rotește camera, două apropie, ca în proba 1. În mână: un deget rotește liber piesa. */

export const HAND_ZOOM = { min: 0.4, max: 1.25 };

export function usePieceGestures({ surface, camera, view, held, turn, handZoom, onTap, onTurned }: {
  surface: RefObject<HTMLElement | null>;
  camera: PerspectiveCamera;
  view: RefObject<View>;
  held: boolean;
  turn: RefObject<Quaternion>;
  handZoom: RefObject<number>;
  onTap: (at: ScreenPoint) => void;
  /** Camera sau piesa s-a mișcat din poziția de pornire */
  onTurned: () => void;
}) {
  const latest = useRef({ held, onTap, onTurned });
  useEffect(() => {
    latest.current = { held, onTap, onTurned };
  });

  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const pointers = new Map<number, ScreenPoint>();
    let start: ScreenPoint | null = null;
    let moved = false;
    const size = () => ({ width: element.clientWidth, height: element.clientHeight });
    const pointOf = (e: MouseEvent): ScreenPoint => {
      const rect = element.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const zoom = (from: ScreenPoint, to: ScreenPoint, factor: number) => {
      if (latest.current.held) {
        handZoom.current = MathUtils.clamp(handZoom.current * factor, HAND_ZOOM.min, HAND_ZOOM.max);
      } else {
        view.current = zoomView(view.current, from, to, factor, size());
      }
      latest.current.onTurned();
      invalidate();
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (e.isPrimary) pointers.clear();
      const at = pointOf(e);
      pointers.set(e.pointerId, at);
      moved = pointers.size > 1;
      start = at;
      try {
        element.setPointerCapture(e.pointerId);
      } catch {
        // Evenimentele sintetice din teste nu au un pointer activ de capturat.
      }
    };
    const pair = () => {
      const [a, b] = [...pointers.values()];
      return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, spread: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
    };
    const onMove = (e: PointerEvent) => {
      const last = pointers.get(e.pointerId);
      if (!last) return;
      const at = pointOf(e);
      if (pointers.size >= 2) {
        const was = pair();
        pointers.set(e.pointerId, at);
        const now = pair();
        zoom(was.mid, now.mid, was.spread / now.spread);
        return;
      }
      if (start && Math.hypot(at.x - start.x, at.y - start.y) > TAP_SLOP) moved = true;
      if (!moved) return;
      pointers.set(e.pointerId, at);
      const dx = at.x - last.x;
      const dy = at.y - last.y;
      if (latest.current.held) {
        const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
        turn.current
          .premultiply(new Quaternion().setFromAxisAngle(up, dx * 0.011))
          .premultiply(new Quaternion().setFromAxisAngle(right, dy * 0.011))
          .normalize();
      } else {
        view.current = rotateView(view.current, dx, dy, size());
      }
      latest.current.onTurned();
      invalidate();
    };
    const onUp = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return;
      if (!moved && e.type === "pointerup") latest.current.onTap(pointOf(e));
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const at = pointOf(e);
      zoom(at, at, Math.exp(MathUtils.clamp(e.deltaY * 0.0014, -0.3, 0.3)));
    };
    const block = (e: Event) => e.preventDefault();

    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerup", onUp);
    element.addEventListener("pointercancel", onUp);
    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("contextmenu", block);
    return () => {
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", onUp);
      element.removeEventListener("pointercancel", onUp);
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("contextmenu", block);
    };
  }, [surface, camera, view, turn, handZoom]);
}
