import type { ConceptStep, ExperimentStep, GardenStep, MeasureStep, MicroscopeStep, PredictStep } from "../../../../../../content/garden/chapters/types";
import type { MeterReading } from "../labSetup";
import type { TagLine } from "../../lab/LabScene";
import type { SceneNav } from "./SceneShell";

type AnySceneStep = ConceptStep | PredictStep | MeasureStep | MicroscopeStep | ExperimentStep;
/** Un pas care are textele scurte pentru interfața pe tot ecranul. */
export type SceneStepOf<S extends AnySceneStep> = S & { scene: NonNullable<S["scene"]> };
export type SceneStepData =
  | SceneStepOf<ConceptStep>
  | SceneStepOf<PredictStep>
  | SceneStepOf<MeasureStep>
  | SceneStepOf<MicroscopeStep>
  | SceneStepOf<ExperimentStep>;

export interface SceneStepProps<S> {
  step: S;
  nav: SceneNav;
  onCompleted: () => void;
  onNext: () => void;
}

export function isSceneStep(step: GardenStep): step is SceneStepData {
  return step.kind !== "diagnose" && step.scene !== undefined;
}

export const heightText = (cm: number) => `${cm.toFixed(1).replace(".", ",")} cm`;

/** Pe etichetă încap două rânduri: cifra și verdictul („12 000 lux”, „potrivită”). */
export function readingLines(reading: MeterReading): TagLine[] {
  const [value, verdict] = reading.text.split(" · ");
  // Virgula cu spațiu desparte „12 000 lux, 12 ore/zi”; cea din „pH 6,5” rămâne.
  return [{ text: value.split(", ")[0] }, ...(verdict ? [{ text: verdict, tone: reading.level }] : [])];
}
