import type { ExperimentStep, GardenCondition, LabSetup } from "../../../../../content/garden/chapters/types";
import { PLACES, type PlaceId } from "../engine/environment";
import type { PlantState } from "../engine/types";
import { simulatePot, type PotTimeline } from "../lab/potTimeline";

/** Pașii de lecție pornesc și se opresc la prânz, ca scena să fie luminată (ora 0 = 08:00). */
export function dayToHour(day: number): number {
  return day * 24 + 4;
}

export function setupToPots(setup: LabSetup): PotTimeline[] {
  return setup.pots.map((p) => ({
    id: p.id,
    start: { place: p.place, soil: p.soil ?? "neutru", watering: p.watering ?? "normal" },
    changes: [],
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

export interface LuxReading {
  level: "none" | "low" | "ok" | "high";
  label: string;
  hours: number;
}

/** Luxmetrul la Nivelul 1: cât de multă lumină primește locul ziua, nu valoarea de acum (noaptea ar arăta 0). */
export function luxmeterReading(place: PlaceId): LuxReading {
  const { light, photoperiodH } = PLACES[place];
  if (light <= 0 || photoperiodH <= 0) return { level: "none", label: "întuneric", hours: 0 };
  if (light < 0.4) return { level: "low", label: "puțină", hours: photoperiodH };
  if (light < 0.9) return { level: "ok", label: "potrivită", hours: photoperiodH };
  return { level: "high", label: "multă", hours: photoperiodH };
}
