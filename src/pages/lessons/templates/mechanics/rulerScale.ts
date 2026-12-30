/** Liniuțele riglei, pe masă și în lupă. Nu știe nimic despre desen. */

export const RULER_CM = 15;
/** Marginea de lemn dinainte de zero și de după ultimul centimetru (px) */
export const RULER_PAD = 9;
export const RULER_WIDTH = 44;

/** Mereu la fel, oricât de mic e ecranul (px) */
export const LENS_PX_PER_MM = 7.6;
export const LENS_RADIUS = 62;
/** O cifră mai departe de atât ar ieși tăiată de marginea lupei; cel mai apropiat centimetru e mereu mai aproape */
const LABEL_REACH = 46;

export type MarkKind = "cm" | "half" | "mm";
const kindOf = (mm: number): MarkKind => (mm % 10 === 0 ? "cm" : mm % 5 === 0 ? "half" : "mm");

export interface Mark {
  mm: number;
  kind: MarkKind;
}

export const RULER_MARKS: Mark[] = Array.from({ length: RULER_CM * 10 + 1 }, (_, mm) => ({ mm, kind: kindOf(mm) }));

/** Ce se vede în lupă când acul e la `lengthCm`: `y` = cât de departe de ac, în px. */
export function lensMarks(lengthCm: number): (Mark & { y: number; label: string | null })[] {
  return RULER_MARKS
    .map((mark) => ({ ...mark, y: (mark.mm - lengthCm * 10) * LENS_PX_PER_MM }))
    .filter(({ y }) => Math.abs(y) < LENS_RADIUS + 2)
    .map((mark) => ({ ...mark, label: mark.kind === "cm" && Math.abs(mark.y) <= LABEL_REACH ? String(mark.mm / 10) : null }));
}
