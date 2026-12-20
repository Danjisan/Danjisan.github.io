import { FASOLE_CURVES } from "../engine/fasoleCurves";
import {
  PLACES,
  SOILS,
  START_HOUR_OF_DAY,
  conditionsAt,
  makeEnvironment,
  type PlaceId,
  type SoilId,
} from "../engine/environment";
import { runPot, type PotEvent, type PotRun } from "../engine/run";
import { EMERGED_STAGE } from "../engine/step";
import type { Environment, PlantState, Watering } from "../engine/types";

export interface PotSettings {
  place: PlaceId;
  soil: SoilId;
  watering: Watering;
}

/** O schimbare făcută de elev la ora `at`; viitorul de după ea se recalculează. */
export interface PotChange extends Partial<PotSettings> {
  at: number;
  water?: true;
}

/** Un ghiveci = setările de la început + schimbările în ordinea orelor. */
export interface PotTimeline {
  id: string;
  start: PotSettings;
  changes: PotChange[];
}

export const WATERING_LABEL: Record<Watering, string> = {
  manual: "Manual (doar „Udă”)",
  low: "Puțină",
  normal: "Normală",
  high: "Multă",
};

export const STATUS_LABEL: Record<PlantState["status"], string> = {
  growing: "Crește",
  stressed: "Stresată",
  mature: "Matură",
  harvested: "Recoltată",
  dead: "Moartă",
};

function envPatch(change: Partial<PotSettings>): Partial<Environment> {
  const patch: Partial<Environment> = {};
  if (change.place) {
    const { light, photoperiodH, airTempC, soilTempC, tempSwingC } = makeEnvironment(change.place);
    Object.assign(patch, { light, photoperiodH, airTempC, soilTempC, tempSwingC });
  }
  if (change.soil) patch.soilPH = SOILS[change.soil].soilPH;
  if (change.watering) patch.watering = change.watering;
  return patch;
}

export function simulatePot(pot: PotTimeline, hour: number): PotRun {
  const env = makeEnvironment(pot.start.place, envPatch(pot.start));
  const events: PotEvent[] = pot.changes.map((c) =>
    c.water ? { at: c.at, kind: "water" } : { at: c.at, kind: "env", env: envPatch(c) },
  );
  return runPot({ curves: FASOLE_CURVES, env, events, toHour: hour });
}

export function settingsAt(pot: PotTimeline, hour: number): PotSettings {
  const s = { ...pot.start };
  for (const c of pot.changes) {
    if (c.at > hour) break;
    if (c.place) s.place = c.place;
    if (c.soil) s.soil = c.soil;
    if (c.watering) s.watering = c.watering;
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

export function leafTone(p: PlantState): string {
  if (p.stage < EMERGED_STAGE) return "—";
  if (p.status === "dead") return "uscate";
  if (p.chlorophyll < 0.4 && p.etiolation > 0.4) return "palide, albicioase";
  if (p.chlorophyll < 0.75) return "gălbui";
  return "verzi";
}
