import type { Point } from "../../bench/stage";
import { SHELL_COUNT, seatAngle } from "./shellModel";

/** Unde stă atomul în scena comună, în unitățile ei. Mărimile sunt ale desenului, nu cele reale. */
export interface Layout {
  center: Point;
  /** Razele straturilor, de la nucleu spre exterior */
  radii: number[];
  nucleus: number;
  /** Raza unui electron desenat */
  electron: number;
}

/** Cât de departe în afara ultimului strat se mai prinde electronul */
const OUTER_CATCH = 22;

/** `outer` = raza ultimului strat */
export function atomLayout(center: Point, outer: number): Layout {
  const first = outer * 0.34;
  return {
    center,
    radii: Array.from({ length: SHELL_COUNT }, (_, i) => first + ((outer - first) * i) / (SHELL_COUNT - 1)),
    nucleus: outer * 0.17,
    electron: Math.max(4, outer * 0.073),
  };
}

/** Atomul mare; sub el, de la `TABLE_TOP`, e tabelul periodic */
export const ATOM = atomLayout({ x: 170, y: 146 }, 130);
export const TABLE_TOP = 299;
/** Unde așteaptă electronul pe care îl pune elevul */
export const WAITING: Point = { x: 306, y: 266 };

export function seatPlace({ center, radii }: Layout, shell: number, seat: number): Point {
  const angle = seatAngle(shell, seat);
  return { x: center.x + radii[shell] * Math.cos(angle), y: center.y + radii[shell] * Math.sin(angle) };
}

/** Peste ce e un punct: stratul cel mai apropiat, nucleul sau afară din atom */
export type Spot = { on: "shell"; shell: number } | { on: "nucleus" } | { on: "outside" };

export function spotAt({ center, radii }: Layout, { x, y }: Point): Spot {
  const r = Math.hypot(x - center.x, y - center.y);
  const gap = radii[1] - radii[0];
  if (r > radii[SHELL_COUNT - 1] + OUTER_CATCH) return { on: "outside" };
  if (r < radii[0] - gap / 2) return { on: "nucleus" };
  return { on: "shell", shell: Math.min(SHELL_COUNT - 1, Math.max(0, Math.round((r - radii[0]) / gap))) };
}
