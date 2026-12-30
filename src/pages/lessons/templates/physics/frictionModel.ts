import type { Column, Row } from "../bench/measure/table";
import { diceOf } from "../bench/measure/variant";

/** Frecarea la alunecare: depinde de suprafețe și de cât de tare apasă corpul, nu de mărimea feței pe care stă. */

export type SurfaceId = "wood" | "ice" | "rubber";
export const SURFACES: Record<SurfaceId, { name: string; on: string; top: string; side: string }> = {
  ice: { name: "Gheață", on: "gheață", top: "#d9f0fa", side: "#a9d3e6" },
  wood: { name: "Lemn", on: "lemn", top: "#c99a63", side: "#a9774a" },
  rubber: { name: "Cauciuc", on: "cauciuc", top: "#4a4d55", side: "#33353b" },
};
export const SURFACE_IDS = Object.keys(SURFACES) as SurfaceId[];

/** Cum e așezat totul pe masă */
export interface Setup {
  surface: SurfaceId;
  /** Cu încă o greutate, egală cu a corpului, pe el */
  heavy: boolean;
  /** Întors pe fața mică */
  turned: boolean;
}
export const BASE: Setup = { surface: "wood", heavy: false, turned: false };

/** Cele cinci măsurători: cea de pornire și câte una cu un singur lucru schimbat */
export const RUNS = {
  wood: BASE,
  ice: { ...BASE, surface: "ice" },
  rubber: { ...BASE, surface: "rubber" },
  heavy: { ...BASE, heavy: true },
  turned: { ...BASE, turned: true },
} satisfies Record<string, Setup>;
export type RunId = keyof typeof RUNS;
export const RUN_IDS = Object.keys(RUNS) as RunId[];
const same = (a: Setup, b: Setup) => a.surface === b.surface && a.heavy === b.heavy && a.turned === b.turned;
/** Lipsește când s-au schimbat cel puțin două lucruri deodată: nu s-ar ști care a contat */
export const runOf = (setup: Setup) => RUN_IDS.find((id) => same(RUNS[id], setup));

export interface FrictionTask {
  /** Greutatea corpului (N) */
  weight: number;
  /** Ce parte din apăsare devine frecare */
  grip: Record<SurfaceId, number>;
}
/** Greutăți pare și factori din 0,05 în 0,05: fiecare forță cade chiar pe o liniuță de 0,1 N. Orice combinație încape pe scală, iar cauciucul nu dă niciodată cât greutatea dublă. */
export function taskOf(variant: number): FrictionTask {
  const { between } = diceOf(variant);
  return { weight: between(1, 2) * 2, grip: { ice: 0.05, wood: between(5, 8) / 20, rubber: 0.65 } };
}
export const MAX_NEWTONS = 6;
export const pressOf = ({ weight }: FrictionTask, { heavy }: Setup) => weight * (heavy ? 2 : 1);
export const frictionOf = (task: FrictionTask, setup: Setup) => Math.round(pressOf(task, setup) * task.grip[setup.surface] * 100) / 100;

export interface Pulled {
  /** Cât a alunecat corpul de la locul de pornire */
  slide: number;
  /** Cât e întins resortul */
  stretch: number;
  /** De unde a pornit corpul la trasul de acum */
  from: number;
}
/**
 * Inelul ajunge la `ring`: întâi se întinde resortul, apoi, când e întins cât frecarea (`limit`), alunecă și corpul.
 * Înapoi, resortul se strânge, dar corpul rămâne unde e: sfoara nu împinge.
 */
export function pulledTo({ slide, from }: Pulled, ring: number, limit: number, max: number): Pulled {
  const stretch = Math.max(slide, Math.min(max + limit, ring)) - slide;
  if (stretch > limit) return { slide: slide + stretch - limit, stretch: limit, from };
  return { slide, stretch, from: stretch === 0 ? slide : from };
}

/** Ce s-a schimbat față de lemn, când s-au schimbat mai multe deodată: „suprafața și greutatea” */
export const changedIn = ({ surface, heavy, turned }: Setup) => {
  const all = [...(surface !== BASE.surface ? ["suprafața"] : []), ...(heavy ? ["greutatea"] : []), ...(turned ? ["fața"] : [])];
  return all.length < 3 ? all.join(" și ") : "suprafața, greutatea și fața";
};

export const COLUMNS: Column[] = [{ key: "friction", name: "Frecarea", unit: "N", within: 0.05, help: "Citește din nou în lupă: o liniuță înseamnă 0,1 N." }];
export const SHEET_COLUMNS: Column[] = [{ key: "press", name: "Apasă cu", unit: "N", within: 0, help: "" }, COLUMNS[0]];
export const headOf = ({ weight }: FrictionTask, id: RunId) =>
  id === "heavy" ? `+ ${weight} N` : id === "turned" ? "fața mică" : SURFACES[id].on;
export const rowsOf = (task: FrictionTask): Row[] => RUN_IDS.map((id) => ({
  id,
  tag: headOf(task, id),
  name: id === "heavy" ? "pe lemn, cu greutatea pe corp" : id === "turned" ? "pe lemn, pe fața mică" : `pe ${SURFACES[id].on}`,
  expect: { friction: () => frictionOf(task, RUNS[id]) },
}));

/** Ce e de schimbat pe masă ca să ajungi la o măsurătoare: „alege cauciucul”, „ia greutatea” */
export function changesTo(from: Setup, id: RunId): string[] {
  const to = RUNS[id];
  const names: Record<SurfaceId, string> = { ice: "alege gheața", wood: "alege lemnul", rubber: "alege cauciucul" };
  return [
    ...(from.surface !== to.surface ? [names[to.surface]] : []),
    ...(from.heavy !== to.heavy ? [to.heavy ? "pune greutatea" : "ia greutatea"] : []),
    ...(from.turned !== to.turned ? [to.turned ? "pune-l pe fața mică" : "pune-l pe fața mare"] : []),
  ];
}
