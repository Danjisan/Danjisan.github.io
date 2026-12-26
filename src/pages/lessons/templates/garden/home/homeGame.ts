import { BLOOM, countBlooms, podRipeness } from "../engine/blooms";
import { FASOLE_CURVES } from "../engine/fasoleCurves";
import { START_HOUR_OF_DAY, type PlaceId, type SoilId } from "../engine/environment";
import { applyEvent, type PotRun } from "../engine/run";
import { EMERGED_STAGE } from "../engine/step";
import { randomSeed, vary } from "../engine/variation";
import { potEvent, simulatePot, type PlantRun, type PotChange, type PotTimeline } from "../lab/potTimeline";

/**
 * Fasolea crescută în casă: ce face elevul, ce se întâmplă în jurul plantei și când are nevoie de el.
 * Doar funcții pure; salvăm acțiunile, iar planta se recalculează din ele.
 */

export const HOME_PLACES = ["pervaz", "camera", "lampa"] as const satisfies PlaceId[];
export type HomePlace = (typeof HOME_PLACES)[number];

export const HOME_SOILS = ["acid", "neutru", "bazic"] as const satisfies SoilId[];

export type HomeAction =
  | { at: number; kind: "water"; ml: number }
  | { at: number; kind: "move"; place: HomePlace }
  | { at: number; kind: "drain" }
  /** Mutată în alt pământ */
  | { at: number; kind: "soil"; soil: SoilId };

/** `at` = ora la care ai cules */
export interface Harvest {
  at: number;
  pods: number;
  seeds: number;
  /** Păstăi uscate, cu boabe bune de plantat; altfel verzi, de mâncat */
  dry: boolean;
}

export interface HomeGame {
  seed: number;
  /** A câta plantă din neamul ei: 1 = din plic, apoi din boabele tale */
  generation: number;
  place: HomePlace;
  /** Pământul pus în ghiveci la plantat */
  soil: SoilId;
  actions: HomeAction[];
  harvest?: Harvest;
}

/** Mai mult decât în laborator: păstăile trebuie să apuce să se usuce. */
export const LAST_HOUR = 100 * 24;
/** Pământul din sac e abia umed: prima grijă e să-l uzi. */
const FRESH_SOIL = 0.3;
const COLD_DAYS = 5;

export function newGame(place: HomePlace, generation = 1, seed = randomSeed(), soil: SoilId = "neutru"): HomeGame {
  return { seed, generation, place, soil, actions: [] };
}

/** Orele între care afară e ger, iar pervazul e rece. */
export function coldSpell(game: HomeGame): { from: number; to: number } {
  const from = Math.round(19 + 4 * vary(game.seed, "cold")) * 24;
  return { from, to: from + COLD_DAYS * 24 };
}

export function placeAt(game: HomeGame, hour: number): HomePlace {
  return game.actions.reduce<HomePlace>((place, a) => (a.kind === "move" && a.at <= hour ? a.place : place), game.place);
}

export function soilAt(game: HomeGame, hour: number): SoilId {
  return game.actions.reduce<SoilId>((soil, a) => (a.kind === "soil" && a.at <= hour ? a.soil : soil), game.soil);
}

const timelines = new WeakMap<HomeGame, PotTimeline>();

/** Acțiunile elevului și gerul, puse în ordine pentru motorul din laborator. */
export function timelineOf(game: HomeGame): PotTimeline {
  const known = timelines.get(game);
  if (known) return known;
  const { from, to } = coldSpell(game);
  const warmth = (place: HomePlace, at: number) => (place === "pervaz" && at >= from && at < to ? "rece" : "normal");
  const changes: PotChange[] = [from, to].map((at) => ({ at, warmth: warmth(placeAt(game, at), at) }));
  for (const a of game.actions) {
    if (a.kind === "water") changes.push({ at: a.at, water: true, waterMl: a.ml });
    else if (a.kind === "drain") changes.push({ at: a.at, drain: true });
    else if (a.kind === "soil") changes.push({ at: a.at, soil: a.soil });
    else changes.push({ at: a.at, place: a.place, warmth: warmth(a.place, a.at) });
  }
  const timeline: PotTimeline = {
    id: "A",
    seed: game.seed,
    start: { place: game.place, soil: game.soil, watering: "manual" },
    soilMoisture: FRESH_SOIL,
    changes: changes.sort((a, b) => a.at - b.at),
  };
  timelines.set(game, timeline);
  return timeline;
}

/** Planta la ora `hour`, cu tot ce ai făcut chiar acum: altfel apa s-ar vedea abia după o oră. */
export function plantAt(game: HomeGame, hour: number): PlantRun {
  const pot = timelineOf(game);
  const run = simulatePot(pot, hour);
  const now = pot.changes.filter((c) => c.at === hour);
  if (now.length === 0) return run;
  return { ...now.reduce<PotRun>((r, c) => applyEvent(r, potEvent(pot, c)), run), structure: run.structure };
}

/** O acțiune făcută în trecut șterge tot ce a urmat. */
export function act(game: HomeGame, action: HomeAction): HomeGame {
  return { ...game, actions: [...game.actions.filter((a) => a.at <= action.at), action] };
}

/** Ce se vede la plantă sau în jurul ei; în ordinea importanței. */
export const SIGNS = ["dead", "weak", "puddle", "wilt", "dry", "pale", "yellow", "cold", "ripe", "green", "pod", "flower", "sprout", "root", "thaw"] as const;
export type Sign = (typeof SIGNS)[number];

/** Semnele de acum. Se spune ce se vede, nu și cauza: pe aceea o află elevul. */
export function signsOf(game: HomeGame, hour: number, run: PlantRun = plantAt(game, hour)): Sign[] {
  const { plant, structure } = run;
  if (plant.status === "dead") return ["dead"];
  const emerged = plant.stage >= EMERGED_STAGE;
  const cold = coldSpell(game);
  const pods = structure.blooms.filter((b) => b.fate === "set");
  const is: Record<Sign, boolean> = {
    dead: false,
    weak: plant.health < 0.5,
    puddle: plant.soilMoisture > FASOLE_CURVES.moisture.optHigh,
    wilt: emerged && plant.turgor < 0.7,
    dry: !emerged && plant.soilMoisture < 0.36,
    pale: plant.stage > 0.25 && (plant.chlorophyll < 0.5 || plant.etiolation > 0.35),
    // Lumină are, dar frunzele rămân gălbui: în pământ nepotrivit bacteriile din nodozități îi dau prea puțin azot.
    yellow: plant.stage > 0.35 && plant.chlorophyll < 0.66 && plant.etiolation < 0.2,
    cold: hour >= cold.from && hour < cold.to && placeAt(game, hour) === "pervaz",
    ripe: pods.length > 0 && podRipeness(structure.blooms) > 0.85,
    green: pods.some((b) => b.length > 0.85),
    pod: pods.some((b) => b.length > 0.3),
    flower: structure.blooms.some((b) => b.age >= BLOOM.opens),
    sprout: emerged,
    root: plant.germination >= 1,
    thaw: hour >= cold.to && placeAt(game, hour) !== "pervaz",
  };
  return SIGNS.filter((s) => is[s]);
}

export interface Alert {
  hour: number;
  sign: Sign;
}

/** Un semn care dispare și revine în mai puțin de o zi nu oprește timpul din nou. */
const QUIET_HOURS = 24;

/** Primul moment de după `from` în care apare ceva nou la plantă: acolo se oprește timpul. */
export function nextAlert(game: HomeGame, from: number): Alert | null {
  // Căutarea merge mult înainte; pe o copie, ca planta de pe ecran să nu se recalculeze de la început.
  const scout = { ...game };
  const seen = new Map<Sign, number>(signsOf(scout, from).map((s) => [s, from]));
  for (let hour = from + 1; hour <= LAST_HOUR; hour++) {
    const signs = signsOf(scout, hour);
    const fresh = signs.find((s) => hour - (seen.get(s) ?? -Infinity) > QUIET_HOURS);
    if (fresh) return { hour, sign: fresh };
    for (const s of signs) seen.set(s, hour);
  }
  return null;
}

/** Ce ai putea culege acum; `null` cât timp nu e nimic bun de cules. */
export function harvestAt(game: HomeGame, hour: number): Harvest | null {
  const { plant, structure } = plantAt(game, hour);
  const signs = signsOf(game, hour);
  const dry = signs.includes("ripe");
  if (plant.status === "dead" || !(dry || signs.includes("green"))) return null;
  const { pods, seeds } = countBlooms(structure.blooms);
  return { at: hour, pods, seeds, dry };
}

/** Boabele din fiecare păstaie culeasă, numărate la fel ca la cules. */
export function podsOf(game: HomeGame): number[] {
  if (!game.harvest) return [];
  return plantAt(game, game.harvest.at)
    .structure.blooms.filter((b) => b.fate === "set" && b.fill > 0.25 && b.seeds > 0)
    .map((b) => b.seeds);
}

export type DeathCause = "wet" | "dry" | "other";

export function deathCause(game: HomeGame, hour: number): DeathCause {
  let last = hour;
  while (last > 0 && plantAt(game, last - 1).plant.status === "dead") last--;
  const { soilMoisture } = plantAt(game, last).plant;
  if (soilMoisture > FASOLE_CURVES.moisture.optHigh - 0.05) return "wet";
  return soilMoisture < FASOLE_CURVES.moisture.optLow - 0.1 ? "dry" : "other";
}

/** Prima zi e ziua 1, iar ziua se schimbă la miezul nopții. */
export const dayOf = (hour: number) => Math.floor((hour + START_HOUR_OF_DAY) / 24) + 1;
export const timeOfDay = (hour: number) => `${String((START_HOUR_OF_DAY + hour) % 24).padStart(2, "0")}:00`;
