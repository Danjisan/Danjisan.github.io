import { useRef, type MouseEvent, type PointerEvent } from "react";

/** Sub atâția pixeli e o atingere, nu o tragere (la fel în `circuit3d/picking.ts`) */
const TAP_SLOP = 8;

export interface DragPoint {
  x: number;
  y: number;
  /** Cu degetul, nu cu mouse-ul */
  touch: boolean;
}

/** Același buton se trage, se atinge sau se apasă de la tastatură. Punctele sunt în coordonatele ferestrei. */
export function useDrag({ onTap, onStart, onMove, onEnd }: {
  onTap: () => void;
  onStart: (at: DragPoint) => void;
  onMove: (at: DragPoint) => void;
  /** `dropped` = false când telefonul a întrerupt gestul */
  onEnd: (at: DragPoint, dropped: boolean) => void;
}) {
  const drag = useRef<{ pointerId: number; x: number; y: number; moved: boolean } | null>(null);
  const pointOf = (e: PointerEvent): DragPoint => ({ x: e.clientX, y: e.clientY, touch: e.pointerType === "touch" });
  const end = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    drag.current = null;
    if (d.moved) onEnd(pointOf(e), e.type === "pointerup");
    else if (e.type === "pointerup") onTap();
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0 || drag.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    },
    onPointerMove: (e: PointerEvent) => {
      const d = drag.current;
      if (!d || d.pointerId !== e.pointerId) return;
      if (!d.moved) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < TAP_SLOP) return;
        d.moved = true;
        onStart({ x: d.x, y: d.y, touch: e.pointerType === "touch" });
      }
      onMove(pointOf(e));
    },
    onPointerUp: end,
    onPointerCancel: end,
    onClick: (e: MouseEvent) => {
      // `detail` 0 = de la tastatură sau de la cititorul de ecran; degetul a trecut deja prin pointerup
      if (e.detail === 0) onTap();
    },
  };
}
