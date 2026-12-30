import { diceOf } from "../bench/measure/variant";
import { numbersOf, toCheck, type Column, type Entries, type Row } from "../bench/measure/table";
import { ro } from "../bench/stage";

/** Densitatea: masa pe cântar, volumul din urcarea apei. 1 mL de apă urcată = 1 cm³ de corp. */

export type BodyId = "A" | "B" | "C";
export const BODY_IDS: BodyId[] = ["A", "B", "C"];

/** Densități rotunjite (g/cm³; în tabele 2,70, 7,87 și 11,34), alese destul de departe ca o citire cu 1 mL greșită să nu ducă la alt metal */
export const METALS = { aluminiu: 2.7, fier: 7.8, plumb: 11.3 };
export type Metal = keyof typeof METALS;
export const METAL_COLOR: Record<Metal, string> = { aluminiu: "#c9d1d8", fier: "#7d8794", plumb: "#59606e" };
export interface Body {
  metal: Metal;
  volume: number;
}
export interface DensityTask {
  bodies: Record<BodyId, Body>;
  /** Apa din cilindru, fără niciun corp (mL) */
  startMl: number;
}

export const CYLINDER_ML = 80;
export const VOLUMES = [8, 20] as const;
const START = [30, 50] as const;

/** Datele unei variante: ce metal e fiecare corp, cât de mare e și câtă apă e în cilindru */
export function taskOf(variant: number): DensityTask {
  const { between, shuffled } = diceOf(variant);
  const metals = shuffled(Object.keys(METALS) as Metal[]);
  // Volume diferite, ca urcarea apei să nu fie aceeași la două corpuri
  const volumes = shuffled(Array.from({ length: VOLUMES[1] - VOLUMES[0] + 1 }, (_, i) => VOLUMES[0] + i));
  const bodies = Object.fromEntries(BODY_IDS.map((id, i) => [id, { metal: metals[i], volume: volumes[i] }])) as Record<BodyId, Body>;
  return { bodies, startMl: between(...START) };
}

export const massOf = ({ metal, volume }: Body) => METALS[metal] * volume;
export const levelWith = ({ bodies, startMl }: DensityTask, id: BodyId | null) => startMl + (id ? bodies[id].volume : 0);

/** Metalul cu densitatea cea mai apropiată de cea calculată */
export const closestMetal = (density: number) =>
  (Object.keys(METALS) as Metal[]).reduce((best, metal) => (Math.abs(METALS[metal] - density) < Math.abs(METALS[best] - density) ? metal : best));

export const START_COLUMNS: Column[] = [{ key: "level", name: "Apa, fără corp", unit: "mL", within: 0.5, help: "Citește din nou în lupă, la linia de jos a apei." }];
export const startRows = ({ startMl }: DensityTask): Row[] => [{ id: "start", tag: "apă", name: "la început", expect: { level: () => startMl } }];

export const COLUMNS: Column[] = [
  { key: "mass", name: "Masa", unit: "g", within: 0.05, help: "Citește din nou cântarul, cu tot cu virgulă." },
  { key: "level", name: "Apa ajunge la", title: "Nivelul apei", unit: "mL", within: 1, help: "Citește din nou în lupă, la linia de jos a apei." },
  { key: "volume", name: "Volumul", unit: "cm³", within: 0.01, help: "E doar cât a urcat apa: scade nivelul de la început." },
  { key: "density", name: "Densitatea", unit: "g/cm³", within: 0.06, help: "Împarte masa la volum și scrie cel puțin o zecimală." },
];

/** `start` = nivelul fără corp, cum l-a citit elevul: volumul se verifică față de el */
export const rowsOf = ({ bodies, startMl }: DensityTask, start = startMl): Row[] => BODY_IDS.map((id) => ({
  id,
  tag: id,
  name: `la corpul ${id}`,
  expect: {
    mass: () => massOf(bodies[id]),
    level: () => startMl + bodies[id].volume,
    volume: ({ level = NaN }) => level - start,
    density: ({ mass = NaN, volume = NaN }) => mass / volume,
  },
}));

/** Prima densitate o socotește elevul; după una corectă, pe celelalte le împarte lecția. */
export function withDensities(entries: Entries, rows: Row[], open: boolean): Entries {
  const checked = (id: string) => {
    const row = rows.filter((r) => r.id === id);
    return entries[id]?.mass && entries[id]?.volume && toCheck(COLUMNS, row, entries).length === 0;
  };
  if (!BODY_IDS.some((id) => entries[id]?.density && checked(id))) return entries;
  return Object.fromEntries(Object.entries(entries).map(([id, written]) => {
    if (open || written.density || !checked(id)) return [id, written];
    const { mass, volume } = numbersOf(written);
    return [id, { ...written, density: ro(mass / volume, 1) }];
  }));
}
