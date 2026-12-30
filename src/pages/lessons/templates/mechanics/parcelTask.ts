import type { Column, Entries, Row } from "../bench/measure/table";
import { MASSES, SPRING_IDS, lengthOf, type LoadId, type Spring, type SpringId } from "./springModel";

/** „Cât cântărește pachetul?”: tabelul, dreapta, masa pachetului și ce răspunsuri sunt bune. Fără desen. */

/** Variantele alăturate au resorturi diferite: 1 = A, 2 = B, 3 = C, 4 = A… */
export const springIdOf = (variant: number): SpringId => SPRING_IDS[(variant - 1) % SPRING_IDS.length];

/* ── Tabelul ── */

const LENS_HELP = "Citește din nou în lupă: între două numere sunt 10 liniuțe.";
const lengthColumn: Column = { key: "length", name: "Lungimea", title: "Lungimea întreagă", unit: "cm", within: 0.1, help: LENS_HELP };
const stretchColumn: Column = { key: "stretch", name: "Alungirea", title: "Alungirea (cât s-a întins)", unit: "cm", within: 0.01, help: "Scade lungimea resortului gol din lungimea de acum." };

export const COLUMNS = [lengthColumn, stretchColumn];
export const EMPTY = "gol";
const LOADS_OF: Record<string, LoadId[]> = { [EMPTY]: [], "100": ["m100"], "200": ["m200a"], "300": ["m100", "m200a"] };
export const ROW_IDS = [EMPTY, "100", "200", "300"];
export const loadOf = (rowId: string) => LOADS_OF[rowId];
/** Rândul potrivit cu ce e pe cârlig */
export function rowFor(hung: readonly LoadId[]): string | null {
  if (hung.includes("parcel")) return null;
  const grams = hung.reduce((sum, id) => sum + (id === "parcel" ? 0 : MASSES[id].grams), 0);
  return grams === 0 ? EMPTY : ROW_IDS.find((id) => id === String(grams)) ?? null;
}

/** `empty` = lungimea resortului gol, cum a citit-o elevul: alungirile se verifică față de ea */
export const rowsOf = (spring: Spring, empty = NaN): Row[] => ROW_IDS.map((id) => ({
  id,
  tag: id === EMPTY ? id : `${id} g`,
  name: id === EMPTY ? "la resortul gol" : `la ${id} g`,
  expect: (id === EMPTY
    ? { length: () => spring.rest }
    : { length: () => lengthOf(spring, Number(id)), stretch: ({ length = NaN }) => length - empty }) as Row["expect"],
}));

/** Resortul gol are alungirea 0; nu o mai scrie elevul */
export const withZero = (entries: Entries): Entries =>
  (entries[EMPTY]?.length ? { ...entries, [EMPTY]: { ...entries[EMPTY], stretch: "0" } } : entries);

/* ── Prezicerea și pachetul ── */

export const GUESS_COLUMNS: Column[] = [{ key: "guess", name: "Prezic", unit: "cm", once: true, within: 0, help: "" }, lengthColumn];
export const guessRows = (spring: Spring): Row[] => [
  { id: "400", tag: "400 g", name: "la 400 g", expect: { length: () => lengthOf(spring, 400) } },
];

/** Ce află cine agață pachetul înainte de vreme: între ce mase măsurate deja se află, fără cifra lui */
export function compareParcel(spring: Spring, measured: number[]): { over?: number; under?: number } {
  return { over: measured.filter((g) => g < spring.parcel).at(-1), under: measured.find((g) => g > spring.parcel) };
}

export type GuessVerdict = "right" | "doubled" | "stretchOnly" | "other";
/** Ce spune prezicerea despre cum a gândit */
export function judgeGuess(guess: number, { empty, at200, at400 }: { empty: number; at200: number; at400: number }): GuessVerdict {
  const near = (value: number, within: number) => Math.abs(guess - value) <= within + 1e-9;
  if (near(at400, 0.3)) return "right";
  if (near(2 * at200, 0.3)) return "doubled";
  return near(at400 - empty, 0.3) ? "stretchOnly" : "other";
}

export const PARCEL_COLUMNS: Column[] = [lengthColumn, stretchColumn, { key: "mass", name: "Masa", unit: "g", within: 0, help: "" }];
export const parcelRows = (spring: Spring, empty = NaN): Row[] => [
  { id: "parcel", tag: "?", name: "la pachet", expect: { length: () => lengthOf(spring, spring.parcel), stretch: ({ length = NaN }) => length - empty } },
];

/** Cu cât poate greși citirea de pe grafic (g) */
const MASS_WITHIN = 5;
/** Peste atât, abaterea vine din citiri cu 1 mm greșite, nu din pachetul dintre două liniuțe (g) */
const OWN_FROM = 3;
/** `own` = masa care iese din citirile și din dreapta elevului: o citire cu 1 mm greșită nu îi strică și răspunsul */
export const isMassGood = (answer: number, real: number, own: number) =>
  Math.abs(answer - real) <= MASS_WITHIN || (Math.abs(own - real) > OWN_FROM && Math.abs(answer - own) <= MASS_WITHIN);

/* ── Dreapta (alungirea în cm la un gram) ── */

export interface Reading {
  grams: number;
  stretch: number;
}
/** Dreapta prin origine cea mai apropiată de toate punctele */
export const bestSlope = (points: Reading[]) =>
  points.reduce((sum, { grams, stretch }) => sum + grams * stretch, 0) / points.reduce((sum, { grams }) => sum + grams * grams, 0);

/** Abaterea acceptată la capătul dreptei, la 400 g (cm) */
const LINE_WITHIN = 0.35;
export function judgeLine(slope: number, best: number): "good" | "above" | "below" {
  const off = (slope - best) * 400;
  if (Math.abs(off) <= LINE_WITHIN) return "good";
  return off > 0 ? "above" : "below";
}

/* ── Constanta elastică (N/cm) ── */

/** 100 g trag cu 1 N */
export const constantOf = (slope: number) => 1 / (slope * 100);
export function judgeConstant(answer: number, slope: number): "good" | "inverse" | "other" {
  if (Math.abs(answer - constantOf(slope)) <= 0.03) return "good";
  return Math.abs(answer - slope * 100) <= 0.1 ? "inverse" : "other";
}
