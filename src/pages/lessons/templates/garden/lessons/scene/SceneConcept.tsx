import { useCallback, useEffect, useState } from "react";
import type { ConceptStep } from "../../../../../../content/garden/chapters/types";
import { useStepLab } from "../useStepLab";
import SceneBubble from "./SceneBubble";
import SceneLens, { LensCloser } from "./SceneLens";
import SceneNext from "./SceneNext";
import SceneShell from "./SceneShell";
import SceneStage from "./SceneStage";
import { heightText, type SceneStepOf, type SceneStepProps } from "./sceneSteps";

/** Citești o idee și te uiți la plantă; punctul de pe ea spune ceva în plus. */
export default function SceneConcept({ step, nav, onCompleted, onNext }: SceneStepProps<SceneStepOf<ConceptStep>>) {
  const { lead, ask, spot } = step.scene;
  const lab = useStepLab(step.lab);
  const [more, setMore] = useState(false);
  const [seen, setSeen] = useState(!spot?.lens);
  const lensOpen = more && spot?.lens === true;
  const closeLens = useCallback(() => setMore(false), []);

  useEffect(() => {
    if (seen) onCompleted();
  }, [seen, onCompleted]);

  const touchSpot = () => {
    setMore(!more);
    setSeen(true);
  };

  return (
    <SceneShell
      nav={nav}
      badge={`Ziua ${Math.floor(lab.clock.hour / 24)}`}
      phase={lensOpen ? "lens" : "read"}
      stage={(insets) => (
        <SceneStage
          lab={lab}
          insets={insets}
          label={lab.potLabel}
          status={(id) => [{ text: heightText(lab.plants[id].heightCm) }]}
          spot={spot && { zone: spot.zone, label: spot.label, onPick: touchSpot }}
        />
      )}
      cover={
        lensOpen && (
          <>
            <LensCloser onClose={closeLens} />
            <SceneLens zone={spot.zone} views={lab.lensViews()} onClose={closeLens} />
          </>
        )
      }
      top={
        <SceneBubble>
          {more && spot ? (
            <>
              {spot.text} <strong>{spot.strong}</strong>
            </>
          ) : (
            <>
              {lead} <strong>{ask}</strong>
            </>
          )}
        </SceneBubble>
      }
      bottom={seen && <SceneNext onClick={onNext} />}
    />
  );
}
