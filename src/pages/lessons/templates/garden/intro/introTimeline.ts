import { Vector3 } from "three";
import { clamp01 } from "../engine/curves";

/** Când se întâmplă fiecare lucru din intro (secunde), fără React. */

export interface IntroFrame {
  start: number;
  text: string[];
}

export const INTRO_FRAMES: IntroFrame[] = [
  { start: 0, text: ["Totul începe cu un bob."] },
  { start: 4, text: ["În vreo două luni, din el iese o plantă cu păstăi."] },
  { start: 12.3, text: ["Dintr-un bob ai acum mai multe."] },
  { start: 16, text: ["Pe unele boabe le gătești.", "Pe altele le usuci și le plantezi iar."] },
  { start: 21.2, text: ["Azi, o fasole.", "Mâine, grădina ta."] },
];
export const INTRO_END = 25;
/** De aici camera pleacă din dreptul fasolei spre masă */
export const LEAVES_FIELD = INTRO_FRAMES[3].start;

/** De la 0 la 1 între două momente */
export const span = (time: number, from: number, to: number) => clamp01((time - from) / (to - from));
/** La fel, dar pornește și se oprește lin */
export const ease = (time: number, from: number, to: number) => {
  const t = span(time, from, to);
  return t * t * (3 - 2 * t);
};

export function frameAt(time: number): number {
  let i = INTRO_FRAMES.length - 1;
  while (i > 0 && time < INTRO_FRAMES[i].start) i--;
  return i;
}

export const beanDrop = (time: number) => span(time, 0.4, 1.7);
export const beanCover = (time: number) => span(time, 1.9, 3.7);
export const fieldGrowth = (time: number) => ease(time, 3.8, 11.4);
/** Păstaia crește odată cu planta, apoi se usucă și se desface */
export const podSize = (time: number) => ease(time, 8.6, 11.4);
export const podDry = (time: number) => ease(time, 11.8, 13.4);
export const podOpen = (time: number) => span(time, 13.3, 15);
/** Secunde de la începutul mesei, respectiv al legumelor */
export const benchTime = (time: number) => time - 17;
export const vegetableTime = (time: number) => time - 21.6;

export interface CameraKey {
  time: number;
  position: Vector3;
  gaze: Vector3;
  /** Aici camera aproape se oprește */
  rest?: boolean;
}

/** Trece lin prin toate punctele, cu viteză continuă, chiar dacă nu sunt la timpi egali. */
export function along(keys: CameraKey[], time: number, what: "position" | "gaze", out: Vector3): Vector3 {
  const last = keys.length - 1;
  if (time <= keys[0].time) return out.copy(keys[0][what]);
  if (time >= keys[last].time) return out.copy(keys[last][what]);
  let i = 0;
  while (time >= keys[i + 1].time) i++;
  const [a, b] = [keys[i], keys[i + 1]];
  const length = b.time - a.time;
  const t = (time - a.time) / length;
  const speed = (k: number, axis: "x" | "y" | "z") =>
    k === 0 || k === last || keys[k].rest ? 0 : (keys[k + 1][what][axis] - keys[k - 1][what][axis]) / (keys[k + 1].time - keys[k - 1].time);
  for (const axis of ["x", "y", "z"] as const) {
    out[axis] =
      (2 * t ** 3 - 3 * t ** 2 + 1) * a[what][axis] +
      (t ** 3 - 2 * t ** 2 + t) * length * speed(i, axis) +
      (3 * t ** 2 - 2 * t ** 3) * b[what][axis] +
      (t ** 3 - t ** 2) * length * speed(i + 1, axis);
  }
  return out;
}
