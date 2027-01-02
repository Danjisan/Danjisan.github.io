import type { Column, Row } from "../bench/measure/table";
import { diceOf } from "../bench/measure/variant";

/** Mișcarea uniformă: același drum în fiecare secundă. Datele pornesc mereu de la răspuns, ca să iasă numere curate. */

export interface Motion {
  /** Unde e când pornește ceasul */
  start: number;
  speed: number;
  /** Unde e linia de sosire */
  goal: number;
  /** Răspunsul: când ajunge acolo */
  arrives: number;
}
export const positionAt = ({ start, speed }: Pick<Motion, "start" | "speed">, time: number) => start + speed * time;

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/* ── Experiența: citești patru poziții, prezici, apoi vezi ── */

export const TRACK_MAX = 80;
/** Cât o lași prima oară, și la câte secunde rămâne un semn */
export const MARK_EVERY = 2;
export const MARK_TIMES = [0, 2, 4, 6];
export const WATCHED = 6;
export const TIME_MAX = 20;

const LESSON_MOTIONS: Motion[] = range(3, 5).flatMap((speed) => range(4, 25).flatMap((start) => range(10, 16)
  .map((arrives) => ({ speed, start, arrives, goal: start + speed * arrives }))
  .filter(({ goal }) => goal % 10 === 0 && goal >= 60 && goal < TRACK_MAX)));

export const lessonOf = (variant: number): Motion => LESSON_MOTIONS[diceOf(variant).between(0, LESSON_MOTIONS.length - 1)];

export const MARK_COLUMNS: Column[] = [
  { key: "position", name: "Poziția", unit: "cm", within: 0.5, help: "Citește din nou în lupă: o liniuță înseamnă 1 cm." },
];
export const markId = (time: number) => `t${time}`;
export const markRows = (motion: Motion): Row[] => MARK_TIMES.map((time) => ({
  id: markId(time),
  tag: `${time} s`,
  name: `la ${time} s`,
  expect: { position: () => positionAt(motion, time) },
}));

/** Cât de aproape trebuie lăsată dreapta ca să se așeze singură prin puncte */
const LINE_WITHIN = 0.1;
export const judgeSlope = (slope: number, { speed }: Motion): "good" | "low" | "high" =>
  Math.abs(slope / speed - 1) <= LINE_WITHIN ? "good" : slope < speed ? "low" : "high";

/** A socotit ca și cum ar fi plecat de la 0 */
export const forgotStart = (time: number, { goal, speed, start }: Motion) => start > 0 && Math.abs(time - goal / speed) <= 0.5;

/* ── Exercițiile: aceeași idee, mereu cu altcineva și alte numere ── */

export type Level = 1 | 2;
export const LEVELS: Level[] = [1, 2];
export const readLevel = (text: string | null): Level | null => LEVELS.find((level) => String(level) === text) ?? null;

export type MoverId = "car" | "ant" | "bike" | "bus" | "snail";
interface Story {
  who: string;
  /** „ajunge la …” */
  goal: string;
  /** Pe semnul de la sosire */
  sign: string;
  unit: string;
  clock: "s" | "min";
  speeds: number[];
  every: number[];
  /** De unde poate pleca, la nivelul 2 */
  starts: number[];
  max: number;
  /** Sosirea e mereu multiplu de atât */
  round: number;
}
export const STORIES: Record<MoverId, Story> = {
  car: { who: "Mașinuța", goal: "linie", sign: "linia", unit: "cm", clock: "s", speeds: range(4, 8), every: [2], starts: [5, 10, 12, 15, 20], max: 100, round: 10 },
  ant: { who: "Furnica", goal: "frunză", sign: "frunza", unit: "cm", clock: "s", speeds: [2, 3], every: [3, 4], starts: [4, 5, 6, 8, 10], max: 60, round: 5 },
  bike: { who: "Biciclistul", goal: "pod", sign: "podul", unit: "m", clock: "s", speeds: range(5, 8), every: [2, 3], starts: [10, 14, 20, 25], max: 150, round: 10 },
  bus: { who: "Autobuzul", goal: "stație", sign: "stația", unit: "m", clock: "s", speeds: range(10, 15), every: [2, 3], starts: [20, 30, 40, 50], max: 250, round: 10 },
  snail: { who: "Melcul", goal: "salată", sign: "salata", unit: "cm", clock: "min", speeds: range(4, 7), every: [2, 3], starts: [5, 8, 10, 15], max: 100, round: 10 },
};
export const MOVER_IDS = Object.keys(STORIES) as MoverId[];

export interface Exercise extends Motion {
  mover: MoverId;
  /** Cele patru momente la care se știe unde e */
  times: number[];
}

const exercisesOf = (mover: MoverId, level: Level): Exercise[] => {
  const { speeds, every, starts, max, round } = STORIES[mover];
  return speeds.flatMap((speed) => every.flatMap((step) => (level === 1 ? [0] : starts).flatMap((start) => range(3 * step + 2, TIME_MAX)
    .map((arrives) => ({ mover, speed, start, arrives, goal: start + speed * arrives, times: [0, 1, 2, 3].map((n) => n * step) }))
    .filter(({ goal }) => goal % round === 0 && goal <= max))));
};

export function exerciseOf(variant: number, level: Level): Exercise {
  const { between } = diceOf(variant);
  const all = exercisesOf(MOVER_IDS[between(0, MOVER_IDS.length - 1)], level);
  return all[between(0, all.length - 1)];
}

export const answerColumns = ({ mover }: Exercise): Column[] => {
  const { unit, clock } = STORIES[mover];
  return [
    { key: "speed", name: "Viteza", unit: `${unit}/${clock}`, within: 0, help: "" },
    { key: "time", name: "Ajunge la", unit: clock, within: 0, help: "" },
  ];
};

export type Mistake = "speed-step" | "speed-inverted" | "speed-start" | "speed" | "time-start" | "time-from-last" | "time-steps" | "time";
const near = (a: number, b: number) => Math.abs(a - b) < 0.06;

/** Ce a încurcat; întâi viteza, fiindcă din ea iese timpul. `null` = totul e corect. */
export function mistakeIn(exercise: Exercise, { speed, time }: { speed: number; time: number }): Mistake | null {
  const { start, goal, arrives, times } = exercise;
  const step = times[1];
  const last = times[3];
  if (!near(speed, exercise.speed)) {
    if (near(speed, exercise.speed * step)) return "speed-step";
    if (near(speed, positionAt(exercise, last) / last)) return "speed-start";
    return near(speed, 1 / exercise.speed) ? "speed-inverted" : "speed";
  }
  if (near(time, arrives)) return null;
  if (start > 0 && Math.abs(time - goal / speed) < 0.51) return "time-start";
  if (near(time, arrives - last)) return "time-from-last";
  return near(time, arrives / step) ? "time-steps" : "time";
}
