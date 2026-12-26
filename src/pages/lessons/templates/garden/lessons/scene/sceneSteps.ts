import type { MeterId } from "../../../../../../content/garden/chapters/types";
import { bloomText, type MeterReading, type PlantFacts } from "../labSetup";
import type { TagLine } from "../../lab/LabScene";
import { slideLevel, whoHasMore, type MicroZone, type SlideInput } from "../../microscope/slides";
import type { SceneNav } from "./SceneShell";

export interface SceneStepProps<S> {
  step: S;
  nav: SceneNav;
  onCompleted: () => void;
  onNext: () => void;
}

/** Ce măsoară fiecare instrument, pe scurt */
export const METER_SHORT: Record<MeterId, string> = { luxmeter: "Lumină", moisture: "Apă", ph: "pH", thermometer: "Căldură" };

const heightText = (cm: number) => `${cm.toFixed(1).replace(".", ",")} cm`;

/** Cât a crescut planta: sămânță, înălțimea sau, în lecția despre flori, ce a rodit (cel mult două rânduri). */
export function growthLines(plant: PlantFacts, countBlooms: boolean): TagLine[] {
  if (plant.germination < 1) return [{ text: "sămânță" }];
  if (plant.heightCm < 0.05) return [{ text: "a încolțit" }];
  const blooms = countBlooms ? bloomText(plant.blooms) : "";
  if (blooms) return blooms.split(" · ").slice(-2).map((text) => ({ text }));
  return [{ text: heightText(plant.heightCm) }];
}

/** Ce se vede la fiecare plantă; dacă descrierea e aceeași, dar desenele diferă, spune care are mai mult. */
export function lensText(zone: MicroZone, views: { label: string; input: SlideInput }[]): string {
  const more = views.length === 2 ? whoHasMore(zone, views[0].input, views[1].input) : null;
  return views.map((v, i) => `${v.label}: ${more?.index === i ? more.what : slideLevel(zone, v.input)}.`).join(" ");
}

/** Pe etichetă încap două rânduri: cifra și verdictul („12 000 lux”, „potrivită”). */
export function readingLines(reading: MeterReading): TagLine[] {
  const [value, verdict] = reading.text.split(" · ");
  // Virgula cu spațiu desparte „12 000 lux, 12 ore/zi”; cea din „pH 6,5” rămâne.
  return [{ text: value.split(", ")[0] }, ...(verdict ? [{ text: verdict, tone: reading.level }] : [])];
}
