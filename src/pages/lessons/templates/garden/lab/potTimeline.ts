import { FASOLE_CURVES } from "../engine/fasoleCurves";
import {
  PLACES,
  SOILS,
  START_HOUR_OF_DAY,
  conditionsAt,
  makeEnvironment,
  WARMTH,
  type PlaceId,
  type SoilId,
  type WarmthId,
} from "../engine/environment";
import { runPot, type PotEvent, type PotRun } from "../engine/run";
import { EMERGED_STAGE, POT_WATER_ML, initialPlant } from "../engine/step";
import { initialStructure } from "../engine/structure";
import type { PlantStructure } from "../engine/structure";
import { individualCurves } from "../engine/variation";
import type { Environment, PlantState, Watering, WateringRegime } from "../engine/types";
import type { LeafLight } from "./plantShape";

export interface PotSettings {
  place: PlaceId;
  soil: SoilId;
  watering: Watering;
  /** Lipsă = „normal”, cât e de cald în locul acela */
  warmth?: WarmthId;
}

/** O schimbare făcută de elev la ora `at`; viitorul de după ea se recalculează. */
export interface PotChange extends Partial<PotSettings> {
  at: number;
  water?: true;
  /** Câtă apă, în ml; lipsă = cât dă butonul „Udă” din laborator */
  waterMl?: number;
  /** Golește farfuria de sub ghiveci */
  drain?: true;
}

/** Un ghiveci = setările de la început + schimbările în ordinea orelor. */
export interface PotTimeline {
  id: string;
  /** Sămânța pusă în ghiveci: două semințe diferite cresc puțin altfel */
  seed: number;
  start: PotSettings;
  /** Umiditatea pământului când pui sămânța; lipsă = pământ umed */
  soilMoisture?: number;
  changes: PotChange[];
}

export const WATERING_LABEL: Record<WateringRegime, string> = {
  manual: "Manual (doar „Udă”)",
  low: "Puțină",
  normal: "Normală",
  high: "Multă",
};

const WATERING_HINT: Record<WateringRegime, string> = {
  manual: "Acum nu o udă nimeni.",
  low: "În fiecare dimineață, doar puțină apă: pământul rămâne abia umed.",
  normal: "În fiecare dimineață, cât să fie pământul umed, dar nu plin de apă.",
  high: "În fiecare dimineață, până se umple pământul de apă.",
};

/** Un pahar obișnuit, ca elevul să-și închipuie cantitatea. */
const GLASS_ML = 200;
const GLASSES: [number, string][] = [
  [0.25, "un sfert de pahar"],
  [0.33, "o treime de pahar"],
  [0.5, "o jumătate de pahar"],
  [0.75, "trei sferturi de pahar"],
  [1, "un pahar"],
  [1.5, "un pahar și jumătate"],
  [2, "două pahare"],
];

export function wateringLabel(w: Watering): string {
  return typeof w === "number" ? `${w} ml` : WATERING_LABEL[w];
}

/** Ce înseamnă fiecare udare, sub butoanele din lecții: doar ce faci, nu și dacă îi e bine plantei. */
export function wateringHint(w: Watering): string {
  if (typeof w !== "number") return WATERING_HINT[w];
  if (w === 0) return "Nu o mai uzi deloc.";
  const off = ([glasses]: [number, string]) => Math.abs(glasses - w / GLASS_ML);
  const [, amount] = GLASSES.reduce((best, g) => (off(g) < off(best) ? g : best));
  return `În fiecare dimineață, cam ${amount}.`;
}

export const STATUS_LABEL: Record<PlantState["status"], string> = {
  growing: "Crește",
  stressed: "Stresată",
  mature: "Matură",
  harvested: "Recoltată",
  dead: "Moartă",
};

/** Lumina și temperaturile pentru un loc, cu încălzirea sau răcirea ghiveciului. */
export function placeClimate(s: Pick<PotSettings, "place" | "warmth">) {
  const { light, photoperiodH, lightSide, airTempC, soilTempC, tempSwingC } = makeEnvironment(s.place);
  const w = WARMTH[s.warmth ?? "normal"];
  return { light, photoperiodH, lightSide, airTempC: airTempC + w.airC, soilTempC: soilTempC + w.soilC, tempSwingC };
}

/** `full` = toate setările după schimbare: locul și încălzirea se calculează împreună. */
function envPatch(change: Partial<PotSettings>, full: PotSettings): Partial<Environment> {
  const patch: Partial<Environment> = {};
  if (change.place || change.warmth) Object.assign(patch, placeClimate(full));
  if (change.soil) patch.soilPH = SOILS[change.soil].soilPH;
  if (change.watering !== undefined) patch.watering = change.watering;
  return patch;
}

export function potEvent(pot: PotTimeline, c: PotChange): PotEvent {
  if (c.water) return { at: c.at, kind: "water", amount: c.waterMl === undefined ? undefined : c.waterMl / POT_WATER_ML };
  if (c.drain) return { at: c.at, kind: "drain" };
  return { at: c.at, kind: "env", env: envPatch(c, settingsAt(pot, c.at)) };
}

/** Un ghiveci la o oră anume, cu planta lui nod cu nod. */
export interface PlantRun extends PotRun {
  structure: PlantStructure;
}

/** Ultima oră calculată pentru fiecare ghiveci. Un `PotTimeline` nu se modifică, ci se înlocuiește, deci cheia e sigură. */
const lastRuns = new WeakMap<PotTimeline, { hour: number; run: PlantRun }>();

/** Când timpul merge înainte, continuă de la ultima oră calculată; altfel ar relua toată viața plantei la fiecare cadru. */
export function simulatePot(pot: PotTimeline, hour: number): PlantRun {
  const toHour = Math.max(0, Math.floor(hour));
  const last = lastRuns.get(pot);
  if (last?.hour === toHour) return last.run;
  const from = last && last.hour < toHour ? last : undefined;
  const env = from?.run.env ?? makeEnvironment(pot.start.place, envPatch({ ...pot.start, warmth: pot.start.warmth ?? "normal" }, pot.start));
  const events = pot.changes.map((c) => potEvent(pot, c));
  const structure = from?.run.structure ?? initialStructure(pot.seed);
  const result = runPot({
    curves: individualCurves(FASOLE_CURVES, pot.seed),
    env,
    plant: from?.run.plant ?? initialPlant(pot.soilMoisture),
    events,
    structure,
    fromHour: from?.hour,
    toHour,
  });
  const run = { ...result, structure: result.structure ?? structure };
  lastRuns.set(pot, { hour: toHour, run });
  return run;
}

export function settingsAt(pot: PotTimeline, hour: number): PotSettings {
  const s = { ...pot.start };
  for (const c of pot.changes) {
    if (c.at > hour) break;
    if (c.place) s.place = c.place;
    if (c.soil) s.soil = c.soil;
    if (c.watering !== undefined) s.watering = c.watering;
    if (c.warmth) s.warmth = c.warmth;
  }
  return s;
}

/** Schimbarea făcută acum șterge tot ce fusese decis după ora `hour`. */
export function withChange(pot: PotTimeline, change: Omit<PotChange, "at">, hour: number): PotTimeline {
  return { ...pot, changes: [...pot.changes.filter((c) => c.at <= hour), { ...change, at: hour }] };
}

export function placeLabel(pot: PotTimeline, hour: number): string {
  return PLACES[settingsAt(pot, hour).place].label;
}

/** Lumina care ajunge acum la ghiveci (depinde doar de loc și de ora din zi). */
export function lightNow(pot: PotTimeline, hour: number): number {
  return conditionsAt(makeEnvironment(settingsAt(pot, hour).place), hour).light;
}

/** Cât de luminoasă e scena (fundal, lumini), independent de ghivece. */
export function daylightAt(hour: number): number {
  const hod = (START_HOUR_OF_DAY + hour) % 24;
  return hod <= 6 || hod >= 20 ? 0 : Math.sin((Math.PI * (hod - 6)) / 14);
}

/** Ce îi trebuie scenei ca să deseneze planta. */
export interface PotGrowth {
  structure: PlantStructure;
  light: LeafLight;
  /** Câtă lumină cade acum pe frunze, 0..1: cât strălucesc văzute pe dos */
  brightness: number;
}

/** Frunzele urmează soarele cu o mică întârziere (ore). */
const LEAF_LAG_H = 1;

/**
 * De unde vine lumina la ora `hour`: soarele trece de la stânga la dreapta (prin fereastra din spate
 * sau pe cer), iar noaptea frunzele se întorc încet spre răsărit. Lampa stă pe loc.
 * `motion` 0 = lumina medie a zilei, fără mișcare (pentru timpul foarte accelerat).
 */
export function leafLightAt(env: Environment, hour: number, motion = 1): LeafLight {
  const day = env.photoperiodH;
  if (day <= 0) return { dir: [0, 1, 0], night: 0, noon: [0, 1, 0] };
  const sinceSunrise = (((START_HOUR_OF_DAY + hour - LEAF_LAG_H - (12 - day / 2)) % 24) + 24) % 24;
  const isDay = sinceSunrise < day;
  // -1 la răsărit, 0 la amiază, 1 la apus; peste noapte înapoi la -1
  const sun = motion * (isDay ? (2 * sinceSunrise) / day - 1 : 1 - (2 * (sinceSunrise - day)) / (24 - day));
  const sway = env.lightSide > 0 ? 0.8 * Math.sin(1.1 * sun) : 0;
  const up = (1 - 0.5 * env.lightSide) * Math.cos(0.9 * sun);
  const length = Math.hypot(sway, up, env.lightSide);
  const noonUp = 1 - 0.5 * env.lightSide;
  const noonLength = Math.hypot(noonUp, env.lightSide);
  return {
    dir: [sway / length, up / length, -env.lightSide / length],
    noon: [0, noonUp / noonLength, -env.lightSide / noonLength],
    // Frunzele se lasă și se ridică încet, toată noaptea.
    night: isDay ? 0 : motion * Math.sin((Math.PI * (sinceSunrise - day)) / (24 - day)) ** 2,
  };
}

/** Până la etapa asta frunzele abia s-au deschis: sunt deschise la culoare și la o plantă sănătoasă. */
const YOUNG_LEAVES = 0.25;

/** `motion`: cât urmează frunzele soarele (vezi `leafLightAt`). */
export function growthAt(run: PlantRun, hour: number, motion: number): PotGrowth {
  return { structure: run.structure, light: leafLightAt(run.env, hour, motion), brightness: conditionsAt(run.env, hour).light };
}

export function leafTone(p: PlantState, dry: number): string {
  if (p.stage < EMERGED_STAGE) return "—";
  if (p.status === "dead") return dry < 0.7 ? "se usucă" : "uscate";
  return p.turgor < 0.4 ? `${leafHue(p)}, ofilite` : leafHue(p);
}

function leafHue(p: PlantState): string {
  if (p.chlorophyll < 0.4 && p.etiolation > 0.4) return "palide, albicioase";
  if (p.chlorophyll < 0.75) return p.status === "growing" && p.stage < YOUNG_LEAVES ? "verde-deschis" : "gălbui";
  return "verzi";
}
