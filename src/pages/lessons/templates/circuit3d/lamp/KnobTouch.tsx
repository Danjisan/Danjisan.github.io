import { useRef, type KeyboardEvent, type PointerEvent, type Ref } from "react";
import { MathUtils } from "three";
import { TAP_SLOP } from "../picking";

/** Ținta degetului pentru un buton rotativ: îl învârți în cerc sau îl tragi în lateral. */

/** De la un capăt la altul */
const FULL_TURN = MathUtils.degToRad(270);
const FULL_SLIDE_PX = 130;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

interface Drag {
  center: { x: number; y: number };
  start: { x: number; y: number };
  last: { x: number; y: number };
  /** Se hotărăște după primii pixeli: pe lângă centru = rotire, altfel = tras */
  mode: "turn" | "slide" | null;
  /** Ținut aici, nu luat din randare: între două randări pot veni mai multe mișcări */
  amount: number;
}

export default function KnobTouch({ ref, label = "Butonul rotund al lămpii", wide = false, amount, onChange }: { ref: Ref<HTMLDivElement>; label?: string; /** Inelul cuprinde o piesă mai mare decât butonul */ wide?: boolean; amount: number; onChange: (amount: number) => void }) {
  const drag = useRef<Drag | null>(null);
  const set = (next: number) => onChange(MathUtils.clamp(next, 0, 1));

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = { x: e.clientX, y: e.clientY };
    drag.current = { center: { x: box.left + box.width / 2, y: box.top + box.height / 2 }, start: at, last: at, mode: null, amount };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const at = { x: e.clientX, y: e.clientY };
    if (!d.mode) {
      const dx = at.x - d.start.x;
      const dy = at.y - d.start.y;
      if (Math.hypot(dx, dy) < TAP_SLOP) return;
      const rx = d.start.x - d.center.x;
      const ry = d.start.y - d.center.y;
      d.mode = Math.hypot(rx, ry) > 14 && Math.abs(rx * dy - ry * dx) > Math.abs(rx * dx + ry * dy) ? "turn" : "slide";
    }
    const angle = (p: { x: number; y: number }) => Math.atan2(p.y - d.center.y, p.x - d.center.x);
    const change = d.mode === "turn" ? wrap(angle(at) - angle(d.last)) / FULL_TURN : (at.x - d.last.x - (at.y - d.last.y)) / FULL_SLIDE_PX;
    d.last = at;
    d.amount = MathUtils.clamp(d.amount + change, 0, 1);
    onChange(d.amount);
  };
  const end = () => {
    drag.current = null;
  };
  const key = (e: KeyboardEvent) => {
    const step = { ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1, Home: -1, End: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    set(amount + step);
  };

  return (
    <div
      ref={ref}
      className={`c3d-knob${wide ? " c3d-knob--wide" : ""}`}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(amount * 100)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={key}
    >
      <svg viewBox="0 0 84 84" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17.3 66.7A35 35 0 1 1 66.7 66.7" />
        <path d="M27.5 67.5 17 67l.5-10.5M56.5 67.5 67 67l-.5-10.5" />
      </svg>
    </div>
  );
}
