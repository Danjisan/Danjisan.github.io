import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { PerspectiveCamera, Vector3 } from "three";
import { TAP_SLOP } from "../circuit3d/picking";
import { toScreen } from "../circuit3d/view";

/** Zonele invizibile de peste obiecte: le tragi, le atingi sau le folosești de la tastatură. */

export interface Lens {
  camera: PerspectiveCamera;
  size: { width: number; height: number };
}

export interface SpotAt {
  at: Vector3;
  /** Cât e de mare obiectul, în cm; 0 = etichetă, doar o mută */
  width: number;
  height: number;
}

/** Ține zonele și etichetele peste obiectele lor, la fiecare cadru desenat. */
export function SpotPlacer({ spots, elements, lens }: {
  spots: () => Record<string, SpotAt>;
  elements: RefObject<Map<string, HTMLElement>>;
  lens: RefObject<Lens | null>;
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  useFrame(() => {
    lens.current = { camera, size };
    camera.updateMatrixWorld();
    for (const [id, { at, width, height }] of Object.entries(spots())) {
      const element = elements.current.get(id);
      if (!element) continue;
      const { x, y } = toScreen(at, camera, size);
      element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      if (width === 0) continue;
      const perCm = size.height / 2 / Math.tan((camera.fov * Math.PI) / 360) / camera.position.distanceTo(at);
      // Destul de mare pentru deget, oricât de departe e camera
      element.style.width = `${Math.max(56, width * perCm)}px`;
      element.style.height = `${Math.max(56, height * perCm)}px`;
    }
  });
  return null;
}

export default function Spot({ ref, label, hinted = false, slider, onPress, onRelease, onTap, onStart, onDrag, onDrop, onKey, children }: {
  ref: (element: HTMLElement | null) => void;
  label: string;
  /** Pulsează, ca să arate că aici e de lucru */
  hinted?: boolean;
  /** Se reglează, nu doar se atinge */
  slider?: { now: number; min: number; max: number; text: string };
  /** Imediat ce pui degetul; `touch` = cu degetul, nu cu mouse-ul */
  onPress?: (at: { x: number; y: number }, touch: boolean) => void;
  /** Când ridici degetul, oricum s-ar fi terminat; `moved` = l-ai tras */
  onRelease?: (moved: boolean) => void;
  onTap?: (at: { x: number; y: number }) => void;
  onStart?: (at: { x: number; y: number }) => void;
  onDrag?: (at: { x: number; y: number }) => void;
  onDrop?: () => void;
  /** true = tasta a fost folosită */
  onKey?: (key: string) => boolean;
  children?: ReactNode;
}) {
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
    onPress?.({ x: e.clientX, y: e.clientY }, e.pointerType === "touch");
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < TAP_SLOP) return;
      d.moved = true;
      onStart?.({ x: d.x, y: d.y });
    }
    onDrag?.({ x: e.clientX, y: e.clientY });
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    onRelease?.(d.moved);
    if (d.moved) onDrop?.();
    else if (e.type === "pointerup") onTap?.({ x: e.clientX, y: e.clientY });
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const used = onKey?.(e.key) ?? false;
    if (!used && (e.key === "Enter" || e.key === " ")) {
      const box = e.currentTarget.getBoundingClientRect();
      onTap?.({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
    } else if (!used) return;
    e.preventDefault();
  };
  return (
    <div
      ref={ref}
      className={`chem-spot${hinted ? " is-hinted" : ""}`}
      role={slider ? "slider" : "button"}
      tabIndex={0}
      aria-label={label}
      {...(slider && { "aria-valuenow": slider.now, "aria-valuemin": slider.min, "aria-valuemax": slider.max, "aria-valuetext": slider.text })}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={key}
    >
      {children}
    </div>
  );
}
