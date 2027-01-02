/** Cristalul de sare, văzut în plan: fiecare ion stă lângă ioni cu sarcina opusă. */

export type Ion = "na" | "cl";
export const SIDE = 4;
export const CELLS = SIDE * SIDE;
export type Crystal = (Ion | null)[];
export const emptyCrystal = (): Crystal => Array(CELLS).fill(null);

/** Vecinii de sus, jos, stânga și dreapta */
export function neighbours(cell: number): number[] {
  const [row, col] = [Math.floor(cell / SIDE), cell % SIDE];
  return [[row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]].filter(([r, c]) => r >= 0 && r < SIDE && c >= 0 && c < SIDE).map(([r, c]) => r * SIDE + c);
}

/** `taken` = loc ocupat; `repelled` = lângă un ion cu aceeași sarcină; `alone` = nu-l atrage nimic acolo */
export type Rejection = "taken" | "repelled" | "alone";

export function rejectionAt(crystal: Crystal, cell: number, ion: Ion): Rejection | null {
  if (crystal[cell]) return "taken";
  const around = neighbours(cell).map((n) => crystal[n]);
  if (around.includes(ion)) return "repelled";
  return crystal.every((c) => c === null) || around.some(Boolean) ? null : "alone";
}

export const place = (crystal: Crystal, cell: number, ion: Ion): Crystal => crystal.map((c, i) => (i === cell ? ion : c));

/** Primul loc bun, pentru atins și tastatură */
export const firstFit = (crystal: Crystal, ion: Ion): number => crystal.findIndex((_, cell) => rejectionAt(crystal, cell, ion) === null);

export const countOf = (crystal: Crystal, ion: Ion) => crystal.filter((c) => c === ion).length;
