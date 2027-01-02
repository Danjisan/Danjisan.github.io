import Pill from "../bench/Pill";
import { ro } from "../bench/stage";
import type { MoverId } from "./arriveModel";
import MoverDrawing from "./MoverDrawing";

/** Unde stă pista, în unitățile scenei */
export const TRACK = { left: 36, width: 290, y: 112, height: 24 };
export const trackX = (position: number, max: number) => TRACK.left + (position / max) * TRACK.width;
const WATCH = { x: 160, y: 38, r: 27 };

/**
 * Pista: o linie gradată, cine merge pe ea, sosirea, cronometrul și semnele lăsate la momente egale.
 * `ticks` sunt numerele scrise pe ea; ultimul e capătul.
 */
export default function Track({ ticks, unit, clock, mover, at, time, marks, step, goal, sign }: {
  ticks: number[];
  unit: string;
  clock: string;
  mover: MoverId;
  at: number;
  time: number;
  marks: { time: number; at: number }[];
  /** Drumul dintre două semne, scris între ele */
  step?: number;
  goal: number;
  sign: string;
}) {
  const max = ticks[ticks.length - 1];
  const x = (position: number) => trackX(position, max);
  const { y, height } = TRACK;
  const minors = (ticks.length - 1) * 5;
  const text = `${sign}: ${goal} ${unit}`;
  const wide = text.length * 7 + 16;
  const turn = (time / 60) * 2 * Math.PI;
  return (
    <>
      {/* Cronometrul */}
      <g transform={`translate(${WATCH.x} ${WATCH.y})`}>
        <path d={`M-5 ${-WATCH.r - 6}h10v7h-10Z`} fill="#3b4654" />
        <circle r={WATCH.r} fill="#fff" stroke="#3b4654" strokeWidth="3.5" />
        <circle r="2.5" cx={Math.sin(turn) * (WATCH.r - 6)} cy={-Math.cos(turn) * (WATCH.r - 6)} fill="#b3321f" />
        <text y="-4" dy="0.35em" className="bench-text motion-watch">{ro(time, clock === "s" && !Number.isInteger(time) ? 1 : 0)}</text>
        <text y="15" className="bench-text is-small">{clock}</text>
      </g>
      {/* Sosirea */}
      <path d={`M${x(goal)} ${y}V${y - 44}`} stroke="#2c8a3a" strokeWidth="3" />
      <Pill x={Math.min(x(goal), 340 - wide / 2)} y={y - 54} width={wide} text={text} />
      {/* Linia gradată */}
      <rect x={x(0) - 4} y={y} width={TRACK.width + 8} height={height} rx="4" fill="#fff" stroke="#3b4654" strokeWidth="1.5" />
      {Array.from({ length: minors + 1 }, (_, i) => (
        <path key={i} d={`M${x((i * max) / minors)} ${y}v${i % 5 === 0 ? 8 : 5}`} className={`bench-tick${i % 5 === 0 ? " is-main" : ""}`} />
      ))}
      {ticks.map((value) => (
        <text key={value} x={x(value)} y={y + 20} className="bench-text motion-number">{value}</text>
      ))}
      {/* Semnele: unde era la fiecare citire a ceasului */}
      {marks.map(({ time: when, at: where }, i) => (
        <g key={when}>
          <path d={`M${x(where)} ${y - 3}v11M${x(where)} ${y + height - 1}v5`} className="bench-needle" />
          <text x={x(where)} y={y + height + 15} className="bench-text is-small motion-when">{when}{i === marks.length - 1 && ` ${clock}`}</text>
          {step !== undefined && i > 0 && (
            <>
              <path d={`M${x(marks[i - 1].at) + 2} ${y + height + 19}q${(x(where) - x(marks[i - 1].at)) / 2 - 2} 9 ${x(where) - x(marks[i - 1].at) - 4} 0`} className="motion-step" />
              <text x={(x(where) + x(marks[i - 1].at)) / 2} y={y + height + 34} className="bench-text is-small">+{step}</text>
            </>
          )}
        </g>
      ))}
      <g transform={`translate(${x(at)} ${y})`}><MoverDrawing mover={mover} /></g>
    </>
  );
}
