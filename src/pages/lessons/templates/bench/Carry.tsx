import { useState, type ReactNode } from "react";
import { useDrag, type DragPoint } from "../mechanics/useDrag";
import type { Point, Stage } from "./stage";

/** Obiectul stă puțin deasupra degetului, ca să se vadă (px) */
const FINGER_LIFT = 44;

/** Un obiect care se ia cu degetul și se lasă undeva; dacă locul lui nu se schimbă, se întoarce lin. Merge și atins sau de la tastatură. */
export default function Carry({ stage, label, at, width = 50, height = 50, pressed, onTap, onMove, onDrop, children }: {
  stage: Stage;
  label: string;
  /** Mijlocul locului în care stă, în unitățile scenei */
  at: Point;
  width?: number;
  height?: number;
  pressed?: boolean;
  onTap: () => void;
  /** Unde e acum, cât îl ții; `null` = nu mai e în mână */
  onMove?: (at: Point | null) => void;
  onDrop: (at: Point) => void;
  children?: ReactNode;
}) {
  const [held, setHeld] = useState<Point | null>(null);
  const tipOf = (point: DragPoint): Point => {
    const { x, y } = stage.toStage(point);
    return { x, y: y - (point.touch ? FINGER_LIFT / stage.scale : 0) };
  };
  const follow = (point: DragPoint) => {
    const tip = tipOf(point);
    setHeld(tip);
    onMove?.(tip);
  };
  const drag = useDrag({
    onTap,
    onStart: follow,
    onMove: follow,
    onEnd: (point, dropped) => {
      setHeld(null);
      onMove?.(null);
      if (dropped) onDrop(tipOf(point));
    },
  });
  const { x, y } = held ?? at;
  return (
    <button
      type="button"
      className={`bench-carry${held ? " is-held" : ""}`}
      aria-label={label}
      aria-pressed={pressed}
      style={{ width, height, transform: `translate(${x - width / 2}px, ${y - height / 2}px)` }}
      {...drag}
    >
      <svg width={width} height={height} viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`} aria-hidden="true">{children}</svg>
    </button>
  );
}
