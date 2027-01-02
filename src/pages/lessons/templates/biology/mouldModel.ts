/** Mucegaiul pe pâine, pe zile. E un model: arată tendința, nu ce se întâmplă pe orice felie. */

export const LAST_DAY = 14;
export type SliceId = "control" | "cold" | "dry" | "warm";
/**
 * `pace` = cât de repede merge față de martor. Penicillium crește cel mai bine pe la 22–25 °C, iar la 5 °C cam de patru ori
 * mai încet decât la 20 °C; Rhizopus, pe la 25–30 °C. De aceea „mai cald” schimbă puțin, iar peste 30 °C unele se opresc.
 * Pe pâinea uscată (activitatea apei sub 0,8) nu crește.
 */
export const SLICES: Record<SliceId, { name: string; how: string; pace: number }> = {
  control: { name: "Martor", how: "umedă, 20 °C", pace: 1 },
  warm: { name: "Mai cald", how: "umedă, 25 °C", pace: 1.15 },
  cold: { name: "La frigider", how: "umedă, 5 °C", pace: 0.25 },
  dry: { name: "Uscată", how: "uscată, 20 °C", pace: 0 },
};
export const SLICE_IDS = Object.keys(SLICES) as SliceId[];

/** Felia, în unitățile ei: 120 × 100 */
export const SLICE = { width: 120, height: 100 };

/** Petele: loc și ziua în care apar la martor; aceleași pe toate feliile, ca să se poată compara */
export const SPOTS = [
  [38, 40, 3], [82, 62, 3.6], [58, 74, 4.2], [88, 34, 4.8], [26, 66, 5.3], [60, 28, 5.8], [100, 78, 6.4],
  [44, 56, 6.8], [72, 46, 7.2], [22, 32, 7.8], [78, 84, 8.4], [104, 50, 9], [38, 84, 9.6], [66, 60, 10],
].map(([x, y, from]) => ({ x, y, from }));

export interface Patch {
  x: number;
  y: number;
  r: number;
  /** De la 0 (alb, pufos) la 1 (verde, cu spori) */
  ripe: number;
}

export function patchesOn(id: SliceId, day: number): Patch[] {
  const lived = day * SLICES[id].pace;
  return SPOTS.filter(({ from }) => lived > from).map(({ x, y, from }) => ({ x, y, r: Math.min(24, 2.5 + 3.2 * (lived - from)), ripe: Math.min(1, Math.max(0, (lived - from - 1) / 2.5)) }));
}

/** Cât din felie e acoperit, de la 0 la 1 */
export function coverage(id: SliceId, day: number): number {
  const patches = patchesOn(id, day);
  let covered = 0;
  let total = 0;
  for (let x = 2; x < SLICE.width; x += 4) {
    for (let y = 2; y < SLICE.height; y += 4) {
      total++;
      if (patches.some((p) => Math.hypot(p.x - x, p.y - y) < p.r)) covered++;
    }
  }
  return covered / total;
}
