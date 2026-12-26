import type { GardenStep } from "../../../../../../content/garden/chapters/types";
import SceneConcept from "./SceneConcept";
import SceneDiagnose from "./SceneDiagnose";
import SceneExperiment from "./SceneExperiment";
import SceneMeasure from "./SceneMeasure";
import SceneMicroscope from "./SceneMicroscope";
import ScenePredict from "./ScenePredict";
import type { SceneStepProps } from "./sceneSteps";

/** Un pas de lecție cu scena pe tot ecranul. */
export default function SceneStep({ step, ...rest }: SceneStepProps<GardenStep>) {
  switch (step.kind) {
    case "concept":
      return <SceneConcept step={step} {...rest} />;
    case "predict":
      return <ScenePredict step={step} {...rest} />;
    case "measure":
      return <SceneMeasure step={step} {...rest} />;
    case "microscope":
      return <SceneMicroscope step={step} {...rest} />;
    case "experiment":
      return <SceneExperiment step={step} {...rest} />;
    case "diagnose":
      return <SceneDiagnose step={step} {...rest} />;
  }
}
