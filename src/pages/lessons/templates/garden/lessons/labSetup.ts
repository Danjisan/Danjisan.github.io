import type {
  ControlOption,
  ExperimentControl,
  ExperimentStep,
  GardenCondition,
  LabSetup,
} from "../../../../../content/garden/chapters/types";
import { countBlooms } from "../engine/blooms";
import { PLACES, SOILS, WARMTH, type PlaceId, type SoilId, type WarmthId } from "../engine/environment";
import { FASOLE_CURVES } from "../engine/fasoleCurves";
import type { PlantState, Watering } from "../engine/types";
import { WATERING_LABEL, placeClimate, simulatePot, type PlantRun, type PotSettings, type PotTimeline } from "../lab/potTimeline";
import { shownBloom } from "../microscope/slides";

/** Pașii de lecție pornesc și se opresc la prânz, ca scena să fie luminată (ora 0 = 08:00). */
export function dayToHour(day: number): number {
  return day * 24 + 4;
}

/**
 * Semințele din lecții sunt mereu aceleași, ca toți elevii să vadă aceeași plantă. Alese ca ghivecele să pornească
 * la fel de repede și să ajungă la fel de înalte: diferențele vin din condiții, nu din sămânță.
 */
export const LESSON_SEEDS: Record<string, number> = { A: 225, B: 348 };

/** Pământ uscat, sub pragul de la care pornește sămânța. */
const DRY_SOIL = 0.05;

export function setupToPots(setup: LabSetup): PotTimeline[] {
  return setup.pots.map((p) => ({
    id: p.id,
    seed: LESSON_SEEDS[p.id],
    start: { place: p.place, soil: p.soil ?? "neutru", watering: p.watering ?? "normal", ...(p.warmth ? { warmth: p.warmth } : {}) },
    ...(p.dry_soil ? { soilMoisture: DRY_SOIL } : {}),
    changes: [
      ...(p.low_from_day === undefined ? [] : [{ at: p.low_from_day * 24, watering: "low" as const }]),
      ...(p.dry_from_day === undefined ? [] : [{ at: p.dry_from_day * 24, watering: "manual" as const }]),
    ],
  }));
}

/** Ce verifică lecțiile la o plantă: starea ei, plus florile și păstăile. */
export interface PlantFacts extends PlantState {
  blooms: ReturnType<typeof countBlooms>;
  /** Cât de bine i-a mers florii care se vede la microscop; 0 dacă nu e niciuna deschisă */
  flower: number;
}

export function plantFacts({ plant, structure }: PlantRun): PlantFacts {
  const alive = plant.status !== "dead";
  return {
    ...plant,
    blooms: countBlooms(structure.blooms, alive),
    flower: alive ? (shownBloom(structure.blooms, "flower")?.quality ?? 0) : 0,
  };
}

function holds(c: GardenCondition, plants: Record<string, PlantFacts>): boolean {
  switch (c.is) {
    case "alive":
      return plants[c.pot]?.status !== "dead";
    case "dead":
      return plants[c.pot]?.status === "dead";
    case "min_chlorophyll":
      return (plants[c.pot]?.chlorophyll ?? 0) >= c.value;
    case "max_chlorophyll":
      return (plants[c.pot]?.chlorophyll ?? 1) <= c.value;
    case "min_germination":
      return (plants[c.pot]?.germination ?? 0) >= c.value;
    case "max_germination":
      return (plants[c.pot]?.germination ?? 1) <= c.value;
    case "min_starch":
      return (plants[c.pot]?.starchReserve ?? 0) >= c.value;
    case "max_starch":
      return (plants[c.pot]?.starchReserve ?? 1) <= c.value;
    case "max_health":
      return (plants[c.pot]?.health ?? 1) <= c.value;
    case "min_stomata":
      return (plants[c.pot]?.stomataOpen ?? 0) >= c.value;
    case "max_stomata":
      return (plants[c.pot]?.stomataOpen ?? 1) <= c.value;
    case "min_nodulation":
      return (plants[c.pot]?.nodulation ?? 0) >= c.value;
    case "max_nodulation":
      return (plants[c.pot]?.nodulation ?? 1) <= c.value;
    case "min_flower":
      return (plants[c.pot]?.flower ?? 0) >= c.value;
    case "max_flower":
      return (plants[c.pot]?.flower ?? 1) <= c.value;
    case "min_pods":
      return (plants[c.pot]?.blooms.pods ?? 0) >= c.value;
    case "max_pods":
      return (plants[c.pot]?.blooms.pods ?? Infinity) <= c.value;
    case "min_seeds":
      return (plants[c.pot]?.blooms.seeds ?? 0) >= c.value;
    case "min_height":
      return (plants[c.pot]?.heightCm ?? 0) >= c.value;
    case "taller":
      return (plants[c.a]?.heightCm ?? 0) > (plants[c.b]?.heightCm ?? 0);
  }
}

export function checkConditions(conditions: GardenCondition[], plants: Record<string, PlantFacts>): boolean {
  return conditions.every((c) => holds(c, plants));
}

export function plantsAt(pots: PotTimeline[], hour: number): Record<string, PlantFacts> {
  return Object.fromEntries(pots.map((pot) => [pot.id, plantFacts(simulatePot(pot, hour))]));
}

export function failFeedback(step: ExperimentStep, plants: Record<string, PlantFacts>): string {
  return step.fail_feedback?.find((f) => checkConditions(f.when, plants))?.text ?? step.explain_fail;
}

/** Schimbarea de ghiveci pentru o variantă din `control.options`. */
export function controlChange(control: ExperimentControl, option: ControlOption): Partial<PotSettings> {
  return { [control.kind]: option };
}

export function controlLabel(control: ExperimentControl, option: ControlOption): string {
  if (control.kind === "place") return PLACES[option as PlaceId].short;
  if (control.kind === "soil") return SOILS[option as SoilId].label;
  if (control.kind === "warmth") return WARMTH[option as WarmthId].label;
  return WATERING_LABEL[option as Watering];
}

function count(n: number, one: string, many: string): string {
  if (n === 1) return `1 ${one}`;
  // În română, de la 20 în sus se spune „20 de boabe”.
  const rest = n % 100;
  return `${n} ${n >= 20 && (rest === 0 || rest >= 20) ? "de " : ""}${many}`;
}

/** „4 flori · 3 păstăi · 12 boabe”; gol cât timp planta nu a înflorit. */
export function bloomText({ flowers, pods, seeds, dropped }: PlantFacts["blooms"]): string {
  return [
    flowers > 0 && count(flowers, "floare", "flori"),
    dropped > 0 && (dropped === 1 ? "1 căzută" : `${dropped} căzute`),
    pods > 0 && count(pods, "păstaie", "păstăi"),
    seeds > 0 && count(seeds, "bob", "boabe"),
  ]
    .filter(Boolean)
    .join(" · ");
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

/** Termometrul înfipt în pământ: temperatura medie a solului, pe pragurile de încolțire ale fasolei. */
export function thermometerReading(settings: PotSettings): MeterReading {
  const t = Math.round(placeClimate(settings).soilTempC);
  const g = FASOLE_CURVES.germinationSoilTemp;
  const value = `${t} °C`;
  if (t < g.min) return { level: "bad", icon: "🌡️", text: `${value} · prea rece` };
  if (t < g.optLow - 4) return { level: "low", icon: "🌡️", text: `${value} · răcoros` };
  if (t <= g.optHigh) return { level: "ok", icon: "🌡️", text: `${value} · potrivit` };
  return { level: "bad", icon: "🌡️", text: `${value} · prea cald` };
}
