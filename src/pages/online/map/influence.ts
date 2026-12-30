import { COUNTIES, type County } from "../../../content/romania/counties";

/** XP strâns în fiecare județ: codul județului → XP. */
export type XpByCounty = Record<string, number>;

/** XP-ul de la care începe fiecare nivel. Un meci câștigat dă cam 50: primele vin repede, ultimul după cam 100 de meciuri. */
export const LEVELS = [1, 150, 400, 1000, 2500, 5000];

/** Nivelul dintr-un județ (0 = nejucat) și cât XP mai trebuie până la următorul; `null` = e la ultimul. */
export function levelOf(xp: number): { level: number; missing: number | null } {
  const level = LEVELS.filter((from) => xp >= from).length;
  return { level, missing: level < LEVELS.length ? LEVELS[level] - xp : null };
}

/** Nivelul, cu partea făcută din următorul: 2,5 = la jumătatea drumului dintre 2 și 3. După el crește lumina. */
export function influence(xp: number): number {
  const { level } = levelOf(xp);
  if (level === 0 || level === LEVELS.length) return level;
  return level + (xp - LEVELS[level - 1]) / (LEVELS[level] - LEVELS[level - 1]);
}

/** „1 quiz”, „2 quizuri”, „20 de quizuri” */
export function quizzesText(count: number): string {
  if (count === 1) return "1 quiz";
  const rest = count % 100;
  return `${count} ${rest === 0 || rest >= 20 ? "de " : ""}quizuri`;
}

/** Influența din fiecare județ, mereu în ordinea din `COUNTIES`. */
export const influences = (xp: XpByCounty): number[] => COUNTIES.map(({ code }) => influence(xp[code] ?? 0));

function inRing(x: number, y: number, ring: number[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [ring[i], ring[i + 1], ring[j], ring[j + 1]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

export const inCounty = (x: number, y: number, { outline, holes }: County) =>
  inRing(x, y, outline) && !holes.some((hole) => inRing(x, y, hole));
