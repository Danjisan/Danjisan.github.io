import type { Column, Row } from "../bench/measure/table";
import { diceOf } from "../bench/measure/variant";
import type { Point } from "../bench/stage";

/**
 * Picătura de baltă. Lungimile (µm) și vitezele (µm/s) sunt valori medii publicate: parameciul 170–330 și cam 1000,
 * euglena 31–70 și cam 100, amiba 220–760 și 1–4.
 */

/** Cele care înoată sunt încetinite la fel, altfel parameciul ar ieși imediat din imagine; amiba rămâne la viteza ei */
export const SLOWED = 5;

export type Kind = "paramecium" | "euglena" | "amoeba";
export const KINDS: Record<Kind, { name: string; at: string; length: number; speed: number; moves: string; color: string }> = {
  paramecium: { name: "Parameciul", at: "la parameci", length: 240, speed: 1000 / SLOWED, moves: "cu cili", color: "fără verde" },
  euglena: { name: "Euglena", at: "la euglenă", length: 50, speed: 100 / SLOWED, moves: "cu flagel", color: "verde" },
  amoeba: { name: "Amiba", at: "la amibă", length: 400, speed: 3, moves: "cu prelungiri", color: "fără verde" },
};
export const KIND_IDS = Object.keys(KINDS) as Kind[];

export interface Swimmer extends Point {
  id: number;
  kind: Kind;
  /** Încotro merge, în radiani */
  heading: number;
  /** Cât se rotește, în radiani pe secundă */
  turn: number;
}

/** Raza picăturii în care trăiesc (µm) */
export const DROP = 1100;
/** Cât se vede la fiecare mărire: diametrul câmpului (µm) */
export const FIELDS = { 100: 1800, 400: 450 };
export type Power = keyof typeof FIELDS;

export const START: Swimmer[] = [
  { id: 0, kind: "paramecium", x: -350, y: -200, heading: 0.4, turn: 0.1 },
  { id: 1, kind: "paramecium", x: 500, y: 420, heading: 3.6, turn: -0.12 },
  { id: 2, kind: "amoeba", x: 230, y: -330, heading: 2.4, turn: 0.004 },
  { id: 3, kind: "euglena", x: -120, y: 260, heading: 5.2, turn: 0.3 },
  { id: 4, kind: "euglena", x: 60, y: 60, heading: 1.2, turn: -0.25 },
  { id: 5, kind: "euglena", x: -520, y: 330, heading: 0.2, turn: 0.2 },
];

/** Picătura unei variante: aceleași viețuitoare, rotite în jurul mijlocului, și alt loc în care imaginea e clară */
export function dropOf(variant: number): { start: Swimmer[]; sharp: number } {
  const { between } = diceOf(variant);
  const by = (between(0, 359) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(by), Math.sin(by)];
  return {
    start: START.map((s) => ({ ...s, x: s.x * cos - s.y * sin, y: s.x * sin + s.y * cos, heading: s.heading + by })),
    sharp: between(...SHARP),
  };
}

/** Înaintează în direcția corpului; la marginea picăturii se întoarce spre mijloc. */
export function swim(s: Swimmer, dt: number): Swimmer {
  const { speed } = KINDS[s.kind];
  let { heading } = s;
  if (Math.hypot(s.x, s.y) > DROP * 0.8) {
    const home = Math.atan2(-s.y, -s.x);
    const off = Math.atan2(Math.sin(home - heading), Math.cos(home - heading));
    heading += Math.sign(off) * Math.min(Math.abs(off), 1.6 * dt);
  } else heading += s.turn * dt;
  return { ...s, heading, x: s.x + Math.cos(heading) * speed * dt, y: s.y + Math.sin(heading) * speed * dt };
}

/** Între ce valori poate fi locul clar, pe bara de la 0 la 100; bara pornește de la `FOCUS_START`, unde nu e clar niciodată */
export const SHARP = [45, 85] as const;
export const FOCUS_START = 15;
/** Cât de neclar se vede (px); la mărire mare, claritatea se prinde mai greu */
export const blurAt = (focus: number, sharp: number, power: Power) => {
  const off = Math.max(0, Math.abs(focus - sharp) - (power === 400 ? 2 : 5));
  return Math.min(14, off * (power === 400 ? 0.45 : 0.22));
};

/** Ce ai atins: cel mai apropiat, dacă degetul e pe el sau foarte aproape. `reach` = jumătate din zona de atins, în µm. */
export function hitAt(all: Swimmer[], at: Point, reach: number): Swimmer | null {
  const near = all.map((s) => ({ s, d: Math.hypot(s.x - at.x, s.y - at.y), r: Math.max(reach, KINDS[s.kind].length / 2) })).filter(({ d, r }) => d < r);
  return near.sort((a, b) => a.d / a.r - b.d / b.r)[0]?.s ?? null;
}

/** Conturul amibei: prelungiri care cresc și se retrag încet. `t` în secunde. */
export function amoebaPath(t: number): string {
  const points = Array.from({ length: 40 }, (_, i) => {
    const a = (i * Math.PI) / 20;
    const r = 135 + 34 * Math.sin(3 * a + t * 0.11) + 22 * Math.sin(5 * a - t * 0.17) + 10 * Math.sin(8 * a + t * 0.07);
    return `${(r * 1.15 * Math.cos(a)).toFixed(1)} ${(r * 0.8 * Math.sin(a)).toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
}

export const COLUMNS: Column[] = [
  { key: "moves", name: "Se mișcă", title: "Cum se mișcă", unit: "", choices: KIND_IDS.map((kind) => KINDS[kind].moves), within: 0, help: "Atinge-o, treci la ×400, fă imaginea clară și uită-te la marginea corpului." },
  { key: "color", name: "Culoarea", unit: "", choices: ["verde", "fără verde"], within: 0, help: "Fă imaginea clară și mai uită-te o dată." },
];

export const ROWS: Row[] = KIND_IDS.map((id) => ({
  id,
  tag: KINDS[id].name,
  name: KINDS[id].at,
  expect: { moves: () => KINDS[id].moves, color: () => KINDS[id].color },
}));
