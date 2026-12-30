import type { PointerEvent } from "react";
import { endOf, ticksTo } from "./axis";

const PLOT = { left: 44, top: 26, width: 236, height: 186 };

/** Dreapta pe care o așază elevul: pleacă din origine și se trage de cercul din capăt. */
export interface OwnLine {
  slope: number;
  /** Lipsește = dreapta e deja așezată */
  onSlope?: (slope: number) => void;
  /** A dat drumul cercului */
  onDone?: (slope: number) => void;
  /** De la valoarea aceasta de pe axa verticală, linie întreruptă până la dreaptă și în jos, la axă */
  from?: number;
}

/** Graficul din tabel: punctele elevului, cu litera lângă ele, și drepte de comparat prin origine. */
export default function Graph({ x, y, points, lines = [], own, label }: {
  /** `atLeast` = până unde merge axa chiar dacă punctele sunt mai jos */
  /** `minor` = liniuțe mai dese pe axă, ca să se citească între numere */
  x: { name: string; atLeast: number; minor?: number };
  y: { name: string; atLeast: number };
  /** `name` = ce scrie lângă punct, dacă nu chiar `id` */
  points: { id: string; name?: string; x: number; y: number }[];
  lines?: { name: string; slope: number }[];
  own?: OwnLine;
  /** Ce arată, pentru cititorul de ecran; cifrele sunt în tabel */
  label: string;
}) {
  const xs = ticksTo(Math.max(x.atLeast, ...points.map((p) => p.x)));
  const ys = ticksTo(Math.max(y.atLeast, ...points.map((p) => p.y)));
  const [maxX, maxY] = [xs[xs.length - 1], ys[ys.length - 1]];
  const px = (value: number) => PLOT.left + (value / maxX) * PLOT.width;
  const py = (value: number) => PLOT.top + PLOT.height * (1 - value / maxY);
  const text = (value: number) => String(value).replace(".", ",");
  const steepest = maxY / maxX;
  const slopeAt = (e: PointerEvent<SVGGElement>) => {
    const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const y = ((e.clientY - box.top) / box.height) * 258;
    return Math.max(0, Math.min(1, 1 - (y - PLOT.top) / PLOT.height)) * steepest;
  };
  return (
    <svg className="measure-graph" viewBox="0 0 340 258" role={own?.onSlope ? "group" : "img"} aria-label={label}>
      {xs.map((value) => (
        <g key={value}>
          <path d={`M${px(value)} ${PLOT.top}v${PLOT.height}`} className="measure-grid" />
          <text x={px(value)} y={PLOT.top + PLOT.height + 17} textAnchor="middle">{text(value)}</text>
        </g>
      ))}
      {ys.map((value) => (
        <g key={value}>
          <path d={`M${PLOT.left} ${py(value)}h${PLOT.width}`} className="measure-grid" />
          <text x={PLOT.left - 7} y={py(value)} dy="0.35em" textAnchor="end">{text(value)}</text>
        </g>
      ))}
      <path d={`M${PLOT.left} ${PLOT.top}v${PLOT.height}h${PLOT.width}`} className="measure-axis" />
      {x.minor && Array.from({ length: Math.round(maxX / x.minor) + 1 }, (_, i) => (
        <path key={i} d={`M${px(i * x.minor!)} ${PLOT.top + PLOT.height}v${i % 5 === 0 ? 6 : 3.5}`} className="measure-axis" />
      ))}
      <text x="4" y="13" className="is-name">{y.name}</text>
      <text x={PLOT.left + PLOT.width} y="252" textAnchor="end" className="is-name">{x.name}</text>
      {lines.map(({ name, slope }) => {
        const end = endOf(slope, maxX, maxY);
        const above = end.x < maxX;
        return (
          <g key={name}>
            <path d={`M${px(0)} ${py(0)}L${px(end.x)} ${py(end.y)}`} className="measure-line" />
            <text x={px(end.x) + (above ? 0 : 5)} y={py(end.y) - (above ? 6 : 0)} dy={above ? 0 : "0.35em"} textAnchor={above ? "middle" : "start"}>{name}</text>
          </g>
        );
      })}
      {own && <path d={`M${px(0)} ${py(0)}L${px(maxX)} ${py(own.slope * maxX)}`} className="measure-line is-own" />}
      {own?.from !== undefined && <path d={`M${px(0)} ${py(own.from)}H${px(own.from / own.slope)}V${py(0)}`} className="measure-guide" />}
      {points.map((point) => (
        <g key={point.id}>
          <circle cx={px(point.x)} cy={py(point.y)} r="5.5" className="measure-point" />
          <text x={px(point.x) + 9} y={py(point.y) + 13} className="is-point">{point.name ?? point.id}</text>
        </g>
      ))}
      {own?.onSlope && (
        <g
          className="measure-grip"
          role="slider"
          tabIndex={0}
          aria-label="Capătul dreptei"
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={maxY}
          aria-valuenow={Number((own.slope * maxX).toFixed(1))}
          transform={`translate(${px(maxX)} ${py(own.slope * maxX)})`}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && own.onSlope!(slopeAt(e))}
          onPointerUp={(e) => own.onDone?.(slopeAt(e))}
          onKeyDown={(e) => {
            const step = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            const next = Math.max(0, Math.min(steepest, own.slope + (step * steepest) / 50));
            own.onSlope!(next);
            own.onDone?.(next);
          }}
        >
          <circle r="25" fill="transparent" />
          <circle r="12" className="measure-grip-ring" />
          <path d="M-4 -3L0 -7L4 -3M-4 3L0 7L4 3" className="measure-grip-arrows" />
        </g>
      )}
    </svg>
  );
}
