import { clamp01 } from "./curves";
import { initialPlant, stepHour } from "./step";
import { growStructure, type PlantStructure } from "./structure";
import type { Environment, PlantState, SpeciesCurves } from "./types";

/** Cât ridică umiditatea o udare manuală. */
export const WATER_AMOUNT = 0.3;

/** Cât rămâne în pământ după ce golești farfuria: apa în plus se scurge prin găurile ghiveciului. */
export const DRAINED_MOISTURE = 0.7;

/** Ce face elevul (sau lecția) la ora `at` a experimentului. */
export type PotEvent =
  | { at: number; kind: "water"; amount?: number }
  | { at: number; kind: "drain" }
  | { at: number; kind: "env"; env: Partial<Environment> };

export interface PotRun {
  plant: PlantState;
  env: Environment;
  /** Planta pe noduri; există doar dacă rularea a pornit cu o structură */
  structure?: PlantStructure;
}

export function applyEvent(run: PotRun, event: PotEvent): PotRun {
  if (event.kind === "env") return { ...run, env: { ...run.env, ...event.env } };
  if (run.plant.status === "dead" || run.plant.status === "harvested") return run;
  if (event.kind === "drain") {
    return { ...run, plant: { ...run.plant, soilMoisture: Math.min(run.plant.soilMoisture, DRAINED_MOISTURE) } };
  }
  return {
    ...run,
    plant: {
      ...run.plant,
      soilMoisture: clamp01(run.plant.soilMoisture + (event.amount ?? WATER_AMOUNT)),
    },
  };
}

/**
 * Rulează un ghiveci de la `fromHour` la `toHour` (ore întregi ale experimentului).
 * Același input dă mereu același rezultat, iar o rulare pe bucăți (cu `plant` și `env`
 * luate din bucata anterioară) dă același rezultat ca una dintr-o bucată — așa se poate
 * derula înapoi recalculând, fără să stocăm fiecare oră.
 * Un eveniment se aplică la începutul orei `floor(at)`.
 */
export function runPot(opts: {
  curves: SpeciesCurves;
  env: Environment;
  plant?: PlantState;
  structure?: PlantStructure;
  events?: PotEvent[];
  fromHour?: number;
  toHour: number;
}): PotRun {
  const start = Math.floor(opts.fromHour ?? 0);
  const end = Math.floor(opts.toHour);
  const events = (opts.events ?? [])
    .filter((e) => e.at >= start && e.at < end)
    .sort((a, b) => a.at - b.at);

  let run: PotRun = { plant: opts.plant ?? initialPlant(), env: opts.env, structure: opts.structure };
  let next = 0;
  for (let hour = start; hour < end; hour++) {
    while (next < events.length && Math.floor(events[next].at) === hour) {
      run = applyEvent(run, events[next]);
      next++;
    }
    const plant = stepHour(run.plant, run.env, opts.curves, hour);
    const structure = run.structure && growStructure(run.structure, run.plant, plant, run.env, opts.curves);
    run = { plant, env: run.env, structure };
  }
  return run;
}
