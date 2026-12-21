import type {
  ControlOption,
  ExperimentControl,
  ExperimentStep,
  GardenCondition,
  LabSetup,
} from "../../../../../content/garden/chapters/types";
import { PLACES, SOILS, type PlaceId, type SoilId } from "../engine/environment";
import { FASOLE_CURVES } from "../engine/fasoleCurves";
import type { PlantState, Watering } from "../engine/types";
import { WATERING_LABEL, simulatePot, type PotSettings, type PotTimeline } from "../lab/potTimeline";

/** Pașii de lecție pornesc și se opresc la prânz, ca scena să fie luminată (ora 0 = 08:00). */
export function dayToHour(day: number): number {
  return day * 24 + 4;
}

/**
 * Semințele din lecții sunt mereu aceleași, ca toți elevii să vadă aceeași plantă. Alese ca ghivecele să pornească
 * la fel de repede și să ajungă la fel de înalte: diferențele vin din condiții, nu din sămânță.
 */
export const LESSON_SEEDS: Record<string, number> = { A: 225, B: 348 };

export function setupToPots(setup: LabSetup): PotTimeline[] {
  return setup.pots.map((p) => ({
    id: p.id,
    seed: LESSON_SEEDS[p.id],
    start: { place: p.place, soil: p.soil ?? "neutru", watering: p.watering ?? "normal" },
    changes: p.dry_from_day === undefined ? [] : [{ at: p.dry_from_day * 24, watering: "manual" }],
  }));
}

function holds(c: GardenCondition, plants: Record<string, PlantState>): boolean {
  switch (c.is) {
    case "alive":
      return plants[c.pot]?.status !== "dead";
    case "dead":
      return plants[c.pot]?.status === "dead";
    case "min_chlorophyll":
      return (plants[c.pot]?.chlorophyll ?? 0) >= c.value;
    case "max_chlorophyll":
      return (plants[c.pot]?.chlorophyll ?? 1) <= c.value;
    case "min_stomata":
      return (plants[c.pot]?.stomataOpen ?? 0) >= c.value;
    case "max_stomata":
      return (plants[c.pot]?.stomataOpen ?? 1) <= c.value;
    case "min_nodulation":
      return (plants[c.pot]?.nodulation ?? 0) >= c.value;
    case "max_nodulation":
      return (plants[c.pot]?.nodulation ?? 1) <= c.value;
    case "min_height":
      return (plants[c.pot]?.heightCm ?? 0) >= c.value;
    case "taller":
      return (plants[c.a]?.heightCm ?? 0) > (plants[c.b]?.heightCm ?? 0);
  }
}

export function checkConditions(conditions: GardenCondition[], plants: Record<string, PlantState>): boolean {
  return conditions.every((c) => holds(c, plants));
}

export function plantsAt(pots: PotTimeline[], hour: number): Record<string, PlantState> {
  return Object.fromEntries(pots.map((pot) => [pot.id, simulatePot(pot, hour).plant]));
}

export function failFeedback(step: ExperimentStep, plants: Record<string, PlantState>): string {
  return step.fail_feedback?.find((f) => checkConditions(f.when, plants))?.text ?? step.explain_fail;
}

/** Schimbarea de ghiveci pentru o variantă din `control.options`. */
export function controlChange(control: ExperimentControl, option: ControlOption): Partial<PotSettings> {
  return { [control.kind]: option };
}

export function controlLabel(control: ExperimentControl, option: ControlOption): string {
  if (control.kind === "place") return PLACES[option as PlaceId].short;
  if (control.kind === "soil") return SOILS[option as SoilId].label;
  return WATERING_LABEL[option as Watering];
}

export interface MeterReading {
  /** Culoarea cipului: `bad` = problemă, `low` = la limită, `ok` = bine */
  level: "bad" | "low" | "ok";
  icon: string;
  text: string;
}

/** Luxmetrul la Nivelul 1: cât de multă lumină primește locul ziua, nu valoarea de acum (noaptea ar arăta 0). */
export function luxmeterReading(place: PlaceId): MeterReading {
  const { light, photoperiodH } = PLACES[place];
  const hours = ` · ${photoperiodH} ore/zi`;
  if (light <= 0 || photoperiodH <= 0) return { level: "bad", icon: "💡", text: "întuneric" };
  if (light < 0.4) return { level: "low", icon: "💡", text: `puțină${hours}` };
  if (light < 0.9) return { level: "ok", icon: "💡", text: `potrivită${hours}` };
  return { level: "ok", icon: "💡", text: `multă${hours}` };
}

/** Umidometrul la Nivelul 1: umiditatea solului acum, pe pragurile fasolei. */
export function moistureReading(soilMoisture: number): MeterReading {
  const m = FASOLE_CURVES.moisture;
  if (soilMoisture < m.min) return { level: "bad", icon: "💧", text: "uscat" };
  if (soilMoisture < m.optLow) return { level: "low", icon: "💧", text: "puțin umed" };
  if (soilMoisture <= m.optHigh) return { level: "ok", icon: "💧", text: "umed, potrivit" };
  return { level: "bad", icon: "💧", text: "îmbibat cu apă" };
}

/** pH-metrul: cât de acid e solul, pe pragurile fasolei. */
export function phReading(soil: SoilId): MeterReading {
  const { label, soilPH } = SOILS[soil];
  const { optLow, optHigh } = FASOLE_CURVES.soilPH;
  const good = soilPH >= optLow && soilPH <= optHigh;
  const value = `pH ${String(soilPH).replace(".", ",")} · ${label.toLowerCase()}`;
  return { level: good ? "ok" : "bad", icon: "🧪", text: good ? `${value}, potrivit` : value };
}
