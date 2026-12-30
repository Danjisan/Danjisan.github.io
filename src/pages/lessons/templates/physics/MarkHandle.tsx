import { useRef, type PointerEvent } from "react";
import type { Stage } from "../bench/stage";

/** Eticheta de care se trage un semn în sus și în jos. Stă lângă scală, ca degetul să nu acopere acul. */
export default function MarkHandle({ stage, name, y, min, max, onMove }: {
  stage: Stage;
  /** „1 N” */
  name: string;
  y: number;
  min: number;
  max: number;
  onMove: (y: number) => void;
}) {
  /** Cât era între deget și semn când l-a prins: semnul nu sare sub deget */
  const grip = useRef(0);
  const at = (e: PointerEvent) => stage.toStage({ x: e.clientX, y: e.clientY }).y;
  const move = (to: number) => onMove(Math.max(min, Math.min(max, to)));
  return (
    <div
      className="dynamo-handle"
      role="slider"
      tabIndex={0}
      aria-label={`Semnul ${name}`}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(y)}
      style={{ top: y - 25 }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        grip.current = y - at(e);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(at(e) + grip.current)}
      onKeyDown={(e) => {
        const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        move(y + step * (e.shiftKey ? 10 : 1));
      }}
    >
      <span>
        <svg width="12" height="20" viewBox="-6 -10 12 20" aria-hidden="true"><path d="M-4 -3L0 -8L4 -3M-4 3L0 8L4 3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        {name}
      </span>
    </div>
  );
}
