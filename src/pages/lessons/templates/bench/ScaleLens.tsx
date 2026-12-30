import { useId } from "react";
import type { Point } from "./stage";
import { lensMarks } from "./lensMarks";

/** Lupa peste o scară verticală: aceleași gradații, mult mărite, în jurul valorii de citit. */
export default function ScaleLens({ at, r, value, max, minor, perLabel, gap, up = false, water = false }: {
  at: Point;
  r: number;
  value: number;
  max: number;
  /** O diviziune, în unitatea scării */
  minor: number;
  /** Câte diviziuni sunt între două numere */
  perLabel: number;
  /** Câte unități de desen are o diviziune în lupă */
  gap: number;
  /** Valorile cresc în sus (cilindrul) sau în jos (dinamometrul) */
  up?: boolean;
  /** Nivel de apă, cu menisc, în loc de ac */
  water?: boolean;
}) {
  const clip = useId();
  const half = r * 0.45;
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <clipPath id={clip}><circle r={r} /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <circle r={r} fill="#f4f8fa" />
        {water && <path d={`M${-r} -14Q${-r + 8} 0 ${-half} 0H${half}Q${r - 8} 0 ${r} -14V${r}H${-r}Z`} className="bench-water" />}
        {lensMarks({ value, max, minor, perLabel, gap, reach: r }).map(({ index, offset, label }) => {
          const y = up ? -offset : offset;
          return (
            <g key={index} transform={`translate(0 ${y})`}>
              <path d={`M${-r} 0h${label ? r * 0.95 : r * 0.55}`} className={label ? "bench-tick is-main" : "bench-tick"} />
              {label && <text x={r * 0.42} dy="0.35em" className="bench-lens-number">{label}</text>}
            </g>
          );
        })}
        {!water && <path d={`M${-r} 0H${r * 0.1}`} className="bench-needle" />}
      </g>
      <circle r={r} className="bench-lens-rim" />
    </g>
  );
}
