import type { KeyboardEvent, PointerEvent } from "react";

const BOX = { width: 340, height: 258 };
const PLOT = { left: 40, top: 26, width: 284, height: 186 };

interface Axis {
  name: string;
  /** Numerele scrise; ultimul e capătul axei */
  ticks: number[];
}

/** Un cerc galben care se trage cu degetul sau cu săgețile */
function Grip({ x, y, vertical, label, value, max, onMove, onDone, onStep }: {
  x: number;
  y: number;
  vertical?: boolean;
  label: string;
  value: number;
  max: number;
  /** Unde e degetul, în unitățile graficului */
  onMove: (at: { x: number; y: number }) => void;
  onDone?: () => void;
  onStep: (by: 1 | -1) => void;
}) {
  const pointOf = (e: PointerEvent<SVGGElement>) => {
    const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * BOX.width, y: ((e.clientY - box.top) / box.height) * BOX.height };
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const by = e.key === "ArrowUp" || e.key === "ArrowRight" ? 1 : e.key === "ArrowDown" || e.key === "ArrowLeft" ? -1 : null;
    if (!by) return;
    e.preventDefault();
    onStep(by);
  };
  return (
    <g
      className="measure-grip"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Number(value.toFixed(1))}
      transform={`translate(${x} ${y})`}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && onMove(pointOf(e))}
      onPointerUp={onDone}
      onKeyDown={onKeyDown}
    >
      <circle r="25" fill="transparent" />
      <circle r="12" className="measure-grip-ring" />
      <path d="M-4 -3L0 -7L4 -3M-4 3L0 7L4 3" transform={vertical ? undefined : "rotate(90)"} className="measure-grip-arrows" />
    </g>
  );
}

/** Graficul mișcării: unde e, în funcție de timp. Linia de sosire e chiar pe el, iar un punct merge odată cu mobilul. */
export default function MotionGraph({ time, position, clock, points, line, goal, guess, arrives, now, label }: {
  time: Axis;
  position: Axis;
  clock: string;
  points: { time: number; at: number }[];
  /** Dreapta: pleacă de la `start` și urcă cu `speed`. Cu `onSpeed`, se trage de capătul ei. */
  line?: { start: number; speed: number; onSpeed?: (speed: number) => void; onDone?: () => void };
  goal: { at: number; name: string };
  /** Prezicerea, pe axa timpului; cu `onGuess` se poate muta */
  guess?: { time: number | null; onGuess?: (time: number) => void };
  /** Când a ajuns de fapt */
  arrives?: number;
  now?: { time: number; at: number };
  /** Ce arată, pentru cititorul de ecran */
  label: string;
}) {
  const maxTime = time.ticks[time.ticks.length - 1];
  const maxAt = position.ticks[position.ticks.length - 1];
  const px = (value: number) => PLOT.left + (value / maxTime) * PLOT.width;
  const py = (value: number) => PLOT.top + PLOT.height * (1 - value / maxAt);
  const bottom = PLOT.top + PLOT.height;
  /** Unde iese dreapta din grafic: în dreapta sau sus */
  const end = line && (line.start + line.speed * maxTime <= maxAt
    ? { time: maxTime, at: line.start + line.speed * maxTime }
    : { time: (maxAt - line.start) / line.speed, at: maxAt });
  /** Eticheta prezicerii */
  const wide = guess?.onGuess ? 52 : 92;
  const clampGuess = (value: number) => Math.max(1, Math.min(maxTime, Math.round(value)));
  return (
    <svg className="measure-graph" viewBox={`0 0 ${BOX.width} ${BOX.height}`} role={line?.onSpeed || guess?.onGuess ? "group" : "img"} aria-label={label}>
      {time.ticks.map((value) => (
        <g key={value}>
          <path d={`M${px(value)} ${PLOT.top}v${PLOT.height}`} className="measure-grid" />
          <text x={px(value)} y={bottom + 17} textAnchor="middle">{value}</text>
        </g>
      ))}
      {position.ticks.map((value) => (
        <g key={value}>
          <path d={`M${PLOT.left} ${py(value)}h${PLOT.width}`} className="measure-grid" />
          <text x={PLOT.left - 7} y={py(value)} dy="0.35em" textAnchor="end">{value}</text>
        </g>
      ))}
      <path d={`M${PLOT.left} ${PLOT.top}v${PLOT.height}h${PLOT.width}`} className="measure-axis" />
      {Array.from({ length: maxTime + 1 }, (_, i) => <path key={i} d={`M${px(i)} ${bottom}v${time.ticks.includes(i) ? 6 : 3.5}`} className="measure-axis" />)}
      <text x="4" y="13" className="is-name">{position.name}</text>
      <text x={PLOT.left + PLOT.width} y="252" textAnchor="end" className="is-name">{time.name}</text>
      <path d={`M${PLOT.left} ${py(goal.at)}h${PLOT.width}`} className="motion-goal" />
      <text x={PLOT.left + 6} y={py(goal.at) - 5} className="motion-goal-name">{goal.name}</text>
      {line && end && <path d={`M${px(0)} ${py(line.start)}L${px(end.time)} ${py(end.at)}`} className="measure-line is-own" />}
      {arrives !== undefined && (
        <>
          <path d={`M${px(arrives)} ${py(goal.at)}V${bottom}`} className="measure-guide" />
          <circle cx={px(arrives)} cy={py(goal.at)} r="6" className="motion-arrived" />
          <text x={px(arrives) + 6} y={bottom - 9} className="is-point">{arrives} {clock}</text>
        </>
      )}
      {points.map((point) => <circle key={point.time} cx={px(point.time)} cy={py(point.at)} r="5.5" className="measure-point" />)}
      {now && <circle cx={px(now.time)} cy={py(now.at)} r="6.5" className="motion-now" />}
      {line?.onSpeed && end && (
        <Grip
          vertical
          x={px(end.time)}
          y={py(end.at)}
          label="Capătul dreptei"
          value={line.start + line.speed * maxTime}
          max={maxAt}
          onMove={({ x, y }) => {
            const along = ((x - PLOT.left) / PLOT.width) * maxTime;
            const up = (1 - (y - PLOT.top) / PLOT.height) * maxAt - line.start;
            line.onSpeed!(Math.max(0, up / Math.max(along, maxTime / 10)));
          }}
          onDone={line.onDone}
          onStep={(by) => line.onSpeed!(Math.max(0, line.speed + (by * maxAt) / maxTime / 20))}
        />
      )}
      {guess && guess.time !== null && (
        <>
          <path d={`M${px(guess.time)} ${py(goal.at)}V${bottom}`} className="motion-guess" />
          {/* Scris sus, ca să nu-l acopere degetul */}
          <g transform={`translate(${Math.min(px(guess.time), 340 - wide / 2)} ${Math.max(11, py(goal.at) - 15)})`}>
            <rect x={-wide / 2} y="-11" width={wide} height="22" rx="11" className="motion-guess-pill" />
            <text dy="0.35em" textAnchor="middle" className="motion-guess-text">{guess.onGuess ? "" : "prezis: "}{guess.time} {clock}</text>
          </g>
        </>
      )}
      {guess?.onGuess && guess.time === null && <text x={px(0) + 18} y={bottom - 7} className="is-name">când ajunge?</text>}
      {guess?.onGuess && (
        <Grip
          x={px(guess.time ?? 0)}
          y={bottom}
          label="Prezicerea, pe axa timpului"
          value={guess.time ?? 0}
          max={maxTime}
          onMove={({ x }) => guess.onGuess!(clampGuess(((x - PLOT.left) / PLOT.width) * maxTime))}
          onStep={(by) => guess.onGuess!(clampGuess((guess.time ?? 0) + by))}
        />
      )}
    </svg>
  );
}
