import { memo } from "react";
import { RULER_MARKS, RULER_PAD, RULER_WIDTH, type MarkKind } from "./rulerScale";

const TICK: Record<MarkKind, number> = { cm: 14, half: 9, mm: 6 };

/** Rigla întreagă, la scara mesei. Pe telefon, milimetrii se citesc în lupă. */
export default memo(function RulerDrawing({ pxPerCm, height }: { pxPerCm: number; height: number }) {
  const ticks = (kinds: MarkKind[]) =>
    RULER_MARKS.filter(({ kind }) => kinds.includes(kind))
      .map(({ mm, kind }) => `M0 ${(RULER_PAD + (mm / 10) * pxPerCm).toFixed(2)}h${TICK[kind]}`)
      .join("");
  return (
    <svg width={RULER_WIDTH} height={height} aria-hidden="true">
      <rect x="0.75" y="0.75" width={RULER_WIDTH - 1.5} height={height - 1.5} rx="4" className="mech-wood" />
      <path d={ticks(["mm", "half"])} className="mech-tick-mm" />
      <path d={ticks(["cm"])} className="mech-tick-cm" />
      {[0, 5, 10, 15].map((cm) => (
        <text key={cm} x={RULER_WIDTH - 5} y={RULER_PAD + cm * pxPerCm} dy="0.35em" textAnchor="end" className="mech-ruler-number">
          {cm}
        </text>
      ))}
    </svg>
  );
});
