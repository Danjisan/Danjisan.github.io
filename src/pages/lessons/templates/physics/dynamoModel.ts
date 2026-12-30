import type { Column, Row } from "../bench/measure/table";
import { diceOf } from "../bench/measure/variant";

/** Dinamometrul făcut de elev: un resort fără numere, pe care el pune semnele 0, 1, 2 și 3 N, apoi cântărește cu el. */

/** Câte unități de desen are un centimetru */
export const PER_CM = 18;
/** Unde stă acul când nu e agățat nimic */
export const ZERO_Y = 60;
export const MAX_NEWTONS = 5;
export const MARK_IDS = [0, 1, 2, 3] as const;
export type MarkId = (typeof MARK_IDS)[number];
/** Înălțimea la care a pus elevul fiecare semn, exact unde l-a lăsat */
export type Marks = Partial<Record<MarkId, number>>;

export interface DynamoTask {
  /** Cât se întinde resortul la 1 N (cm) */
  cmPerN: number;
  /** Greutatea corpului necunoscut (N), niciodată chiar pe un semn */
  weight: number;
}
export function taskOf(variant: number): DynamoTask {
  const { between } = diceOf(variant);
  const cmPerN = [1.7, 1.8, 2][between(0, 2)];
  const tenths = between(1, 3) * 10 + [2, 3, 4, 6, 7, 8][between(0, 5)];
  return { cmPerN, weight: tenths / 10 };
}

export const needleAt = ({ cmPerN }: DynamoTask, newtons: number) => ZERO_Y + newtons * cmPerN * PER_CM;

/** Ce abatere a unui semn mai trece drept „la ac” (N); mai mică decât atât rămâne, și se vede la cântărire */
export const MARK_WITHIN = 0.3;
export const offBy = (task: DynamoTask, id: MarkId, y: number) => (y - needleAt(task, id)) / (task.cmPerN * PER_CM);
export const missing = (marks: Marks) => MARK_IDS.find((id) => marks[id] === undefined);

/** Scala întreagă, din semnele elevului: peste 3 N, cu pasul lui mediu */
export function scaleOf(marks: Required<Marks>): number[] {
  const step = (marks[3] - marks[0]) / 3;
  return [marks[0], marks[1], marks[2], marks[3], ...Array.from({ length: MAX_NEWTONS - 3 }, (_, i) => marks[3] + step * (i + 1))];
}
/** Liniuțele de 0,1 N împart egal fiecare interval, chiar dacă semnele sunt strâmbe */
export function ticksOf(scale: number[]): { value: number; y: number }[] {
  return scale.flatMap((y, n) => (n === scale.length - 1 ? [{ value: n, y }]
    : Array.from({ length: 10 }, (_, i) => ({ value: n + i / 10, y: y + ((scale[n + 1] - y) * i) / 10 }))));
}
/** Ce arată instrumentul lui când acul e la `y` */
export function readingAt(scale: number[], y: number): number {
  const after = scale.findIndex((mark) => mark >= y);
  const n = after === -1 ? scale.length - 2 : Math.max(0, after - 1);
  return n + (y - scale[n]) / (scale[n + 1] - scale[n]);
}
/** Semnul pus cel mai departe de ac */
export const worstOf = (task: DynamoTask, marks: Required<Marks>): MarkId =>
  [...MARK_IDS].sort((a, b) => Math.abs(offBy(task, b, marks[b])) - Math.abs(offBy(task, a, marks[a])))[0];

/** Singura măsurătoare scrisă: corpul, citit pe scala elevului */
export const COLUMNS: Column[] = [{ key: "force", name: "Greutatea corpului", unit: "N", within: 0.06, help: "Citește din nou în lupă: o liniuță înseamnă 0,1 N." }];
export const rowsOf = (reading: number): Row[] => [{ id: "body", tag: "corp", name: "la corp", expect: { force: () => reading } }];

export const SHEET_COLUMNS: Column[] = [
  { key: "mass", name: "Masa agățată", unit: "g", within: 0, help: "" },
  { ...COLUMNS[0], name: "Trage cu" },
  { key: "far", name: "De la semnul 0", unit: "cm", within: 0, help: "" },
];
