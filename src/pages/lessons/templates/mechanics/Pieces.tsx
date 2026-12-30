import { useRef, type CSSProperties } from "react";
import type { Bench, Point } from "./benchLayout";
import MassDrawing from "./MassDrawing";
import RulerDrawing from "./RulerDrawing";
import { RULER_WIDTH } from "./rulerScale";
import { MASSES, sizeOf, type LoadId } from "./springModel";
import { useDrag, type DragPoint } from "./useDrag";

const moveTo = ({ x, y }: Point, rest = ""): CSSProperties => ({ transform: `translate(${x}px, ${y}px)${rest}` });

/** `tray` = în tavă; `gliding` = zboară spre cârlig; `hung` = urmează resortul; `held` = în mână */
export type MassMode = "tray" | "gliding" | "hung" | "held";

export function MassPiece({ id, at, mode, slot, parcel, onTap, onHold, onDrop }: {
  id: LoadId;
  at: Point;
  mode: MassMode;
  slot: number;
  /** Ce scrie pe pachet */
  parcel: string;
  onTap: () => void;
  onHold: (at: DragPoint) => void;
  /** `null` = gest întrerupt */
  onDrop: (at: DragPoint | null) => void;
}) {
  const drag = useDrag({ onTap, onStart: onHold, onMove: onHold, onEnd: (at, dropped) => onDrop(dropped ? at : null) });
  const { width, height } = sizeOf(id);
  const inTray = mode === "tray" || mode === "held";
  const name = id === "parcel" ? "Pachetul" : `Masa de ${MASSES[id].grams} g`;
  return (
    <button
      type="button"
      className={`mech-piece mech-mass is-${mode}`}
      aria-label={`${name}, ${inTray ? "în tavă. Agață" : "pe cârlig. Dă jos"}`}
      style={{ ...moveTo(at, " translate(-50%, -50%)"), width: mode === "tray" ? slot : width, height: mode === "tray" ? 62 : height }}
      {...drag}
    >
      <MassDrawing id={id} parcel={parcel} />
    </button>
  );
}

export function RulerPiece({ bench, at, placed, onPlace, onDrag, onDrop, inRoot }: {
  bench: Bench;
  /** Cât e în mână; altfel stă sprijinită sau prinsă */
  at: Point | null;
  placed: boolean;
  onPlace: () => void;
  onDrag: (at: Point) => void;
  /** `null` = gest întrerupt */
  onDrop: (at: Point | null) => void;
  inRoot: (at: DragPoint) => Point;
}) {
  /** Unde ai apucat-o, față de colțul ei */
  const grip = useRef<Point>({ x: 0, y: 0 });
  const cornerAt = (point: DragPoint, from = grip.current) => {
    const { x, y } = inRoot(point);
    return { x: x - from.x, y: y - from.y };
  };
  const drag = useDrag({
    onTap: onPlace,
    onStart: (point) => {
      grip.current = cornerAt(point, bench.parked);
    },
    onMove: (point) => onDrag(cornerAt(point)),
    onEnd: (point, dropped) => onDrop(dropped ? cornerAt(point) : null),
  });
  const place = at ?? (placed ? bench.ruler : bench.parked);
  return (
    <button
      type="button"
      className={`mech-piece mech-ruler${at ? " is-held" : ""}${placed ? " is-placed" : ""}`}
      aria-label={placed ? "Rigla, cu zeroul la capătul de sus al resortului" : "Rigla. Pune-o lângă resort"}
      disabled={placed}
      style={{ ...moveTo(place, at || placed ? "" : " rotate(5deg)"), width: RULER_WIDTH, height: bench.rulerHeight }}
      {...drag}
    >
      <RulerDrawing pxPerCm={bench.pxPerCm} height={bench.rulerHeight} />
    </button>
  );
}
