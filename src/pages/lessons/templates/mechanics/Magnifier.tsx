import { useId } from "react";
import { lensYAt, type Bench } from "./benchLayout";
import { LENS_PX_PER_MM, LENS_RADIUS as R, RULER_WIDTH, lensMarks, type MarkKind } from "./rulerScale";

const TICK: Record<MarkKind, number> = { cm: 46, half: 34, mm: 22 };
/** Marginea riglei, în stânga centrului lupei */
const EDGE = -48;

/** Acul roșu și lupa care îl urmărește. Arată liniuțele, nu cifra citită. */
export default function Magnifier({ bench, length, needleY }: { bench: Bench; length: number; needleY: number }) {
  const clip = useId();
  const { lensX, ruler, top, pxPerCm } = bench;
  const lensY = lensYAt(bench, needleY);
  const spotX = ruler.x + 11;
  /** Cât din riglă se vede în lupă, la scara mesei */
  const spot = (R / LENS_PX_PER_MM / 10) * pxPerCm;
  /** Raza de la rigla mică la lupă pornește abia din marginea riglei, ca să nu taie cifrele */
  const beam = (side: 1 | -1) => {
    const from = needleY + side * spot;
    const to = lensY + side * (R - 3);
    const edge = ruler.x + RULER_WIDTH;
    const endX = lensX - 20;
    return `M${edge} ${from + ((to - from) * (edge - spotX)) / (endX - spotX)}L${endX} ${to}`;
  };
  return (
    <g role="img" aria-label="Lupa mărește rigla în dreptul acului roșu">
      <path d={`M${top.x} ${needleY}H${ruler.x + 3}`} className="mech-needle" />
      <circle cx={top.x} cy={needleY} r="4" className="mech-needle-dot" />
      <path d={beam(-1) + beam(1)} className="mech-lens-beam" />
      <circle cx={spotX} cy={needleY} r={spot} className="mech-lens-spot" />
      <g transform={`translate(${lensX} ${lensY})`}>
        <clipPath id={clip}>
          <circle r={R} />
        </clipPath>
        <g clipPath={`url(#${clip})`}>
          <rect x={-R} y={-R} width={2 * R} height={2 * R} className="mech-lens-back" />
          <rect x={EDGE} y={-R - 4} width={RULER_WIDTH * 4} height={2 * R + 8} className="mech-wood" />
          {lensMarks(length).map(({ mm, kind, y, label }) => (
            <g key={mm} transform={`translate(0 ${y})`}>
              <path d={`M${EDGE} 0h${TICK[kind]}`} className={kind === "cm" ? "mech-lens-cm" : "mech-lens-mm"} />
              {label && <text x={EDGE + TICK.cm + 6} dy="0.35em" className="mech-lens-number">{label}</text>}
            </g>
          ))}
          <path d={`M${-R} 0H${EDGE + 6}`} className="mech-needle" />
        </g>
        <circle r={R} className="mech-lens-rim" />
        <circle r={R + 3} className="mech-lens-line" />
      </g>
    </g>
  );
}
