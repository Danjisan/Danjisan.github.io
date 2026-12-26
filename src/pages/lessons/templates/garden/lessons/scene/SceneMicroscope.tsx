import { useEffect, useState } from "react";
import type { MicroscopeStep } from "../../../../../../content/garden/chapters/types";
import { useStepLab } from "../useStepLab";
import SceneAnswer from "./SceneAnswer";
import SceneBubble from "./SceneBubble";
import SceneLens from "./SceneLens";
import SceneNext from "./SceneNext";
import SceneShell from "./SceneShell";
import SceneStage from "./SceneStage";
import type { SceneStepOf, SceneStepProps } from "./sceneSteps";

/** Atingi o frunză și vezi celulele ambelor plante, una lângă alta; apoi răspunzi. */
export default function SceneMicroscope({ step, nav, onCompleted, onNext }: SceneStepProps<SceneStepOf<MicroscopeStep>>) {
  const { scene } = step;
  const lab = useStepLab(step.lab);
  const { hour } = lab.clock;
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const option = chosen === null ? undefined : step.options[chosen];

  useEffect(() => {
    if (chosen !== null) onCompleted();
  }, [chosen, onCompleted]);

  return (
    <SceneShell
      nav={nav}
      badge={`Ziua ${Math.floor(hour / 24)}`}
      phase={option ? "done" : open ? "lens" : "look"}
      stage={(insets) => (
        <SceneStage
          lab={lab}
          insets={insets}
          label={lab.potLabel}
          spot={open ? undefined : { zone: step.zone, label: "Vezi la microscop", onPick: () => setOpen(true) }}
        />
      )}
      cover={
        open && (
          <SceneLens
            zone={step.zone}
            views={lab.lensViews(step.look_at)}
            zoom
          />
        )
      }
      top={
        <SceneBubble>
          {option ? (
            <>
              <strong>{option.correct ? "Exact!" : "Nu chiar."}</strong> {scene.explain}
            </>
          ) : open ? (
            <>
              {scene.lead} <strong>{scene.ask}</strong>
            </>
          ) : (
            scene.look
          )}
        </SceneBubble>
      }
      bottom={
        option ? (
          <>
            <SceneAnswer text={option.short ?? option.text} correct={option.correct === true} />
            <div className="scene-row">
              <SceneNext onClick={onNext} />
            </div>
          </>
        ) : (
          open && (
            <div className="scene-replies" role="group" aria-label="Răspunsuri">
              {step.options.map((o, i) => (
                <button key={o.text} type="button" className="scene-reply" onClick={() => setChosen(i)}>
                  {o.short ?? o.text}
                </button>
              ))}
            </div>
          )
        )
      }
    />
  );
}
