import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { Insets } from "./LabScene";
import { FRAME, type Core, type Figure } from "./scheme";
import type { PanZoom } from "./usePanZoom";

/** Schema ca în manual, desenată în SVG, deci rămâne clară oricât o apropii. */

const NUCLEUS: Record<Core["kind"], { r: number; charge: string; className: string }> = {
  na: { r: 0.78, charge: "11+", className: "is-sodium" },
  o: { r: 0.7, charge: "8+", className: "is-water" },
  h: { r: 0.5, charge: "1+", className: "is-hydrogen" },
};

export default function Scheme2D({ figure, paint, lens, insets, playing, onTick }: {
  /** Desenul de acum */
  figure: () => Figure;
  /** Se cheamă când s-a schimbat timpul sau s-a mutat imaginea */
  paint: RefObject<(() => void) | null>;
  lens: RefObject<PanZoom>;
  insets: Insets;
  playing: boolean;
  onTick: (dt: number) => void;
}) {
  const box = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [, redraw] = useState(0);
  useLayoutEffect(() => {
    const svg = box.current!;
    const measure = () => setSize({ width: svg.clientWidth, height: svg.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(svg);
    return () => watch.disconnect();
  }, []);
  useLayoutEffect(() => {
    paint.current = () => redraw((n) => n + 1);
    return () => {
      paint.current = null;
    };
  }, [paint]);
  useEffect(() => {
    if (!playing) return;
    let before = performance.now();
    let frame = requestAnimationFrame(function next(at) {
      onTick(Math.min(0.05, Math.max(0, at - before) / 1000));
      before = at;
      frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, onTick]);

  const { cores, electrons, names, gaps, charges, pulls, rising, alpha: shown = 1, heat = [], steps = [], rays = [], pushes = [], scale = 1 } = figure();
  const free = Math.max(140, size.height - insets.top - insets.bottom);
  const unit = Math.min(free / FRAME.height, size.width / FRAME.width);
  const { x, y, zoom } = lens.current;
  const middle = { x: size.width / 2 + x * zoom, y: size.height / 2 + (insets.top - insets.bottom) / 2 + y * zoom };
  return (
    <svg ref={box} className="chem-scheme" role="img" aria-label="Schema reacției: atomii cu nucleul și straturile de electroni">
      <defs>
        <radialGradient id="chem-heat">
          <stop offset="0" stopColor="#ff9a3c" stopOpacity="0.75" />
          <stop offset="0.5" stopColor="#ff6a2a" stopOpacity="0.32" />
          <stop offset="1" stopColor="#ff6a2a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform={`translate(${middle.x} ${middle.y}) scale(${unit * zoom * scale})`} opacity={shown}>
        {heat.map((h, i) => <circle key={i} cx={h.x} cy={h.y} r={h.r} fill="url(#chem-heat)" opacity={h.alpha} />)}
        {steps.map((step, i) => <circle key={i} cx={step.x} cy={step.y} r={step.r} className="chem-step" opacity={step.alpha} />)}
        {rays.map((ray, i) => <path key={i} className="chem-ray" opacity={ray.alpha} transform={`translate(${ray.x} ${ray.y}) rotate(${(ray.angle * 180) / Math.PI})`} d="M-1.6 0q0.2 -0.7 0.4 0t0.4 0t0.4 0t0.4 0h0.4m-0.35 -0.35l0.35 0.35l-0.35 0.35" />)}
        {cores.map(({ kind, x: cx, y: cy, shells, alpha: whole = 1 }, i) => (
          <g key={i} transform={`translate(${cx} ${cy})`} className={NUCLEUS[kind].className}>
            {shells.map(({ r, alpha }, j) => <circle key={j} r={r} className="chem-shell" opacity={alpha} />)}
            <circle r={NUCLEUS[kind].r} className="chem-nucleus" opacity={whole} />
            <text className="chem-charge" opacity={whole} fontSize={NUCLEUS[kind].r * 0.95} dy="0.35em">{NUCLEUS[kind].charge}</text>
          </g>
        ))}
        {gaps.map((gap, i) => <circle key={i} cx={gap.x} cy={gap.y} r={0.34} className={`chem-gap is-${gap.of}`} opacity={gap.alpha} />)}
        {electrons.map((e, i) => (
          <g key={i} transform={`translate(${e.x} ${e.y})`} opacity={e.alpha ?? 1}>
            {e.from === "sodium" && <circle r={0.52} className="chem-electron-glow" />}
            <circle r={e.from === "sodium" ? 0.3 : 0.22} className={e.from ? `chem-electron is-from-${e.from}` : "chem-electron"} />
          </g>
        ))}
        {names.map(({ x: nx, y: ny, text, shells, alpha }, i) => (
          <text key={i} x={nx} y={ny} dy="0.35em" className="chem-name" opacity={alpha}>
            {text}
            {shells && <tspan className="chem-name-shells" dx="0.35">{shells}</tspan>}
          </text>
        ))}
        {charges.map((c, i) => (
          <g key={i} transform={`translate(${c.x} ${c.y})`} opacity={c.alpha} className={c.sign === "+" ? "chem-ion is-plus" : "chem-ion is-minus"}>
            <circle r={0.42} />
            <text dy="0.35em">{c.sign}</text>
          </g>
        ))}
        {pulls.map(({ from, to, y: py, alpha }, i) => {
          const middle = (from + to) / 2;
          return <path key={i} className="chem-pull" opacity={alpha} d={`M${from} ${py}H${middle - 0.1}m-0.2 -0.2l0.2 0.2l-0.2 0.2M${to} ${py}H${middle + 0.1}m0.2 -0.2l-0.2 0.2l0.2 0.2`} />;
        })}
        {pushes.map(({ from, to, y: py, alpha }, i) => {
          const [a, b] = [Math.min(from, to), Math.max(from, to)];
          const middle = (a + b) / 2;
          return <path key={i} className="chem-pull" opacity={alpha} d={`M${middle - 0.15} ${py}H${a}m0.3 -0.3l-0.3 0.3l0.3 0.3M${middle + 0.15} ${py}H${b}m-0.3 -0.3l0.3 0.3l-0.3 0.3`} />;
        })}
        <path className="chem-rising" opacity={rising.alpha} d={`M${rising.x} ${rising.y + 1.2}V${rising.y - 1.2}m-0.45 0.5l0.45 -0.5l0.45 0.5`} />
      </g>
    </svg>
  );
}
