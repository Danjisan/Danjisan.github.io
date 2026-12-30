import { useState } from "react";
import { isAtHook, isAtSpring, stackOffsets, trayPlace, type Bench, type Point } from "./benchLayout";
import Magnifier from "./Magnifier";
import { MassPiece, RulerPiece, type MassMode } from "./Pieces";
import { RULER_WIDTH } from "./rulerScale";
import { LOAD_IDS, MASSES, gramsOf, hungWith, lengthOf, type LoadId, type Spring } from "./springModel";
import SpringMark from "./SpringMark";
import StandDrawing from "./StandDrawing";
import type { DragPoint } from "./useDrag";
import { useSpringLength } from "./useSpringLength";

/** Masa stă puțin deasupra degetului, ca să se vadă (px) */
const FINGER_LIFT = 44;

export type Mark = "length" | "stretch" | "sum";

export interface Hung {
  id: LoadId;
  /** A ajuns la cârlig și trage de resort */
  ready: boolean;
}

/** Masa de lucru cu resortul: rigla, masele, pachetul și lupa. Ce ai voie să agăți hotărăște lecția. */
export default function SpringBench({ bench: b, spring, hung, calm, measuring, parcel, mark, onMeasure, onHang, onTake, inRoot }: {
  bench: Bench;
  spring: Spring;
  hung: Hung[];
  calm: boolean;
  /** Rigla e prinsă */
  measuring: boolean;
  /** Ce scrie pe pachet: „?” până la sfârșit */
  parcel: string;
  /** Ce se cere acum, arătat lângă resort: toată lungimea, doar cât s-a întins sau golul plus alungirea */
  mark: Mark | null;
  onMeasure: () => void;
  /** `ready` = e deja la cârlig, nu mai zboară până acolo */
  onHang: (id: LoadId, ready: boolean) => void;
  onTake: (id: LoadId) => void;
  inRoot: (at: DragPoint) => Point;
}) {
  const [held, setHeld] = useState<{ id: LoadId; at: Point } | null>(null);
  const [rulerAt, setRulerAt] = useState<Point | null>(null);
  const ids = hung.map(({ id }) => id);
  const grams = gramsOf(hung.filter(({ ready }) => ready).map(({ id }) => id), spring);
  const length = useSpringLength(spring, grams, calm);

  const needleY = b.top.y + length * b.pxPerCm;
  /** Masa atinsă zboară spre locul în care cârligul se va opri */
  const restY = b.top.y + lengthOf(spring, grams) * b.pxPerCm;
  const offsets = stackOffsets(ids);
  const placeOf = (id: LoadId): { at: Point; mode: MassMode } => {
    if (held?.id === id) return { at: held.at, mode: "held" };
    const index = ids.indexOf(id);
    if (index < 0) return { at: trayPlace(b, id), mode: "tray" };
    const { ready } = hung[index];
    return { at: { x: b.top.x, y: (ready ? needleY : restY) + offsets[index] }, mode: ready ? "hung" : "gliding" };
  };
  const aboveFinger = (point: DragPoint): Point => {
    const { x, y } = inRoot(point);
    return { x, y: y - (point.touch ? FINGER_LIFT : 0) };
  };

  return (
    <>
      <svg className="mech-layer" aria-hidden="true">
        <StandDrawing bench={b} needleY={needleY} loaded={grams > 0} target={held !== null && hungWith(ids, held.id) !== null} />
        {rulerAt && <rect x={b.ruler.x} y={b.ruler.y} width={RULER_WIDTH} height={b.rulerHeight} rx="4" className="mech-ruler-target" />}
      </svg>
      <div className="mech-tray" style={{ left: b.tray.left, top: b.tray.top, width: b.tray.width }} aria-hidden="true">
        {LOAD_IDS.map((id) => <span key={id}>{id === "parcel" ? "pachetul" : `${MASSES[id].grams} g`}</span>)}
      </div>
      <RulerPiece
        bench={b}
        at={rulerAt}
        placed={measuring}
        onPlace={onMeasure}
        onDrag={setRulerAt}
        onDrop={(at) => {
          setRulerAt(null);
          if (at && isAtSpring(b, at)) onMeasure();
        }}
        inRoot={inRoot}
      />
      {measuring && (
        <svg className="mech-layer">
          {mark && <SpringMark mark={mark} bench={b} needleY={needleY} emptyY={b.top.y + spring.rest * b.pxPerCm} />}
          <Magnifier bench={b} length={length} needleY={needleY} />
        </svg>
      )}
      {LOAD_IDS.map((id) => {
        const { at, mode } = placeOf(id);
        return (
          <MassPiece
            key={id}
            id={id}
            at={at}
            mode={mode}
            slot={b.tray.slot}
            parcel={parcel}
            onTap={() => (ids.includes(id) ? onTake(id) : onHang(id, calm))}
            onHold={(point) => {
              if (ids.includes(id)) onTake(id);
              setHeld({ id, at: aboveFinger(point) });
            }}
            onDrop={(point) => {
              setHeld(null);
              if (point && isAtHook(b, needleY, ids, aboveFinger(point))) onHang(id, true);
            }}
          />
        );
      })}
    </>
  );
}
