import { toCheck, type Column, type Entries, type Row } from "../bench/measure/table";
import { diceOf } from "../bench/measure/variant";

/** Masă sau greutate: balanța cu brațe compară mase, dinamometrul măsoară greutatea. */

export type PlaceId = "earth" | "moon" | "mars";
/** Pe Pământ, 10 N/kg, ca în manual; pe Lună 1,62 și pe Marte 3,73 (NASA), rotunjite */
export const PLACES: Record<PlaceId, { name: string; pull: number; sky: string }> = {
  earth: { name: "Pământ", pull: 10, sky: "#cfe4ee" },
  moon: { name: "Lună", pull: 1.6, sky: "#c3c6d0" },
  mars: { name: "Marte", pull: 3.7, sky: "#ecc9ae" },
};
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];

/** Mai mult decât trage cel mai greu corp (5 N), ca dinamometrul să nu ajungă la capăt */
export const MAX_NEWTONS = 6;
/** Cu ele se face orice masă de la 50 la 500 g, din 50 în 50 */
export const WEIGHTS = { w50: 50, w100: 100, w200a: 200, w200b: 200 };
export type WeightId = keyof typeof WEIGHTS;
export const WEIGHT_IDS = Object.keys(WEIGHTS) as WeightId[];

export const weightOf = (grams: number, place: PlaceId) => (grams / 1000) * PLACES[place].pull;

/** Corpul unei variante (g): destul de greu ca pe Lună să se citească, dar cel mult cât încape pe dinamometru */
export const bodyOf = (variant: number) => 50 * diceOf(variant).between(3, 10);

/** Cât se înclină brațele, de la −1 (coboară stânga) la 1; ambele părți sunt trase la fel, deci locul nu contează */
export const tiltOf = (left: number, right: number) => Math.max(-1, Math.min(1, (right - left) / 200));

export const COLUMNS: Column[] = [
  { key: "mass", name: "Masa", unit: "g", within: 0, help: "Adună masele de pe celălalt taler, când balanța stă dreaptă." },
  { key: "weight", name: "Greutatea", unit: "N", within: 0.06, help: "Citește din nou în lupă: o liniuță înseamnă 0,1 N." },
];

export const rowsOf = (grams: number): Row[] => PLACE_IDS.map((id) => ({
  id,
  tag: PLACES[id].name,
  name: `pe ${PLACES[id].name}`,
  expect: { mass: () => grams, weight: () => weightOf(grams, id) },
}));

/** Masa scrisă corect undeva; restul locurilor o pot lua de aici */
export const knownMass = (entries: Entries, rows: Row[]): string | undefined =>
  PLACE_IDS.map((id) => ({ id, text: entries[id]?.mass })).find(({ id, text }) =>
    text && toCheck(COLUMNS, rows.filter((row) => row.id === id), entries).every(({ column }) => column.key !== "mass"))?.text;

/** Elevul scrie masa o dată; unde a văzut apoi balanța tot dreaptă, o trece lecția. */
export function withMasses(entries: Entries, rows: Row[], seen: PlaceId[]): Entries {
  const mass = knownMass(entries, rows);
  if (!mass) return entries;
  return { ...entries, ...Object.fromEntries(seen.filter((id) => !entries[id]?.mass).map((id) => [id, { ...entries[id], mass }])) };
}

/** Pe Marte prezice din trei: sub Lună, la mijloc sau peste Pământ (N) */
export const marsGuesses = (grams: number) => ({ less: weightOf(grams, "moon") / 2, between: weightOf(grams, "mars"), more: weightOf(grams, "earth") * 1.4 });
