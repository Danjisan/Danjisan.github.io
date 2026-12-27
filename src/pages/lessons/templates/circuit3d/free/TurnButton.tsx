import { useRef, type PointerEvent, type Ref } from "react";
import { RotateCw } from "lucide-react";
import { TAP_SLOP } from "../picking";

/** Iconița de rotire de lângă piesă: o atingere = un sfert de tură; ținută și trasă în jurul piesei = rotire liberă. */

interface Drag {
  start: { x: number; y: number };
  /** Unghiul degetului față de piesă, în sferturi de tură */
  last: number | null;
  moved: boolean;
}

export default function TurnButton({ ref, angleAt, onStep, onTurn, onEnd }: {
  ref: Ref<HTMLButtonElement>;
  angleAt: (client: { x: number; y: number }) => number | null;
  onStep: () => void;
  onTurn: (change: number) => void;
  /** `false` = gestul s-a pierdut, piesa rămâne cum era */
  onEnd: (keep: boolean) => void;
}) {
  const drag = useRef<Drag | null>(null);
  const at = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });

  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.start.x, e.clientY - d.start.y) < TAP_SLOP) return;
    d.moved = true;
    const angle = angleAt(at(e));
    if (angle === null) return;
    // Pe drumul scurt, ca să nu sară când trece de la o jumătate de tură la alta
    if (d.last !== null) onTurn(((((angle - d.last) % 4) + 6) % 4) - 2);
    d.last = angle;
  };
  const end = (keep: boolean) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) onEnd(keep);
    else if (keep) onStep();
  };

  return (
    <button
      ref={ref}
      type="button"
      className="c3d-spin"
      aria-label="Rotește piesa"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { start: at(e), last: angleAt(at(e)), moved: false };
      }}
      onPointerMove={move}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
      // Doar de la tastatură; degetul și mouse-ul trec prin gesturile de mai sus.
      onClick={(e) => {
        if (e.detail === 0) onStep();
      }}
    >
      <RotateCw size={22} aria-hidden />
    </button>
  );
}
