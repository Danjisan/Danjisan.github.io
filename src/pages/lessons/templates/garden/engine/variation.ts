import type { SpeciesCurves } from "./types";

/**
 * Diferențele dintre două plante din aceeași specie. Totul iese din numărul `seed` al plantei:
 * aceeași sămânță dă mereu aceeași plantă, deci timpul se poate derula înapoi și înainte.
 */

/** Un număr între -1 și 1, mereu același pentru aceeași sămânță, trăsătură și index. */
export function vary(seed: number, trait: string, index = 0): number {
  let h = 2166136261 ^ Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b);
  for (let i = 0; i < trait.length; i++) h = Math.imul(h ^ trait.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967295) * 2 - 1;
}

/** Ritmul propriu al plantei: unele răsar mai repede, unele ajung puțin mai înalte. Abaterile sunt mult mai mici decât efectul condițiilor. */
export function individualCurves(curves: SpeciesCurves, seed: number): SpeciesCurves {
  return {
    ...curves,
    germinationHours: curves.germinationHours * (1 + 0.1 * vary(seed, "germination")),
    daysToMature: curves.daysToMature * (1 + 0.05 * vary(seed, "pace")),
    maxHeightCm: curves.maxHeightCm * (1 + 0.09 * vary(seed, "height")),
  };
}

/** O sămânță nouă, aleasă la întâmplare când plantezi. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 1e9) + 1;
}
