import { useCallback, useEffect, useState } from "react";
import type { PredictStep } from "../../../../../../content/garden/chapters/types";
import { dayToHour } from "../labSetup";
import { useStepLab } from "../useStepLab";
import SceneAnswer from "./SceneAnswer";
import SceneBubble from "./SceneBubble";
import SceneDay from "./SceneDay";
import SceneLens, { LensCloser } from "./SceneLens";
import SceneNext from "./SceneNext";
import SceneShell from "./SceneShell";
import SceneStage from "./SceneStage";
import SceneTime from "./SceneTime";
import { heightText, type SceneStepOf, type SceneStepProps } from "./sceneSteps";

/** Elevul alege ce crede că se întâmplă, apoi timpul trece și vede. */
export default function ScenePredict({ step, nav, onCompleted, onNext }: SceneStepProps<SceneStepOf<PredictStep>>) {
  const { scene } = step;
  const lab = useStepLab(step.lab);
  const { clock } = lab;
  const [chosen, setChosen] = useState<number | null>(null);
  /** Răspunsul care iese în evidență după ce elevul a atins ghiveciul; `tap` repornește animația */
  const [hinted, setHinted] = useState({ index: -1, tap: 0 });
  const [replays, setReplays] = useState(0);
  const [whyOpen, setWhyOpen] = useState(false);
  const closeWhy = useCallback(() => setWhyOpen(false), []);

  const day = Math.floor(clock.hour / 24);
  const done = chosen !== null && !clock.playing && clock.hour >= dayToHour(step.run_to_day);
  const running = chosen !== null && !done;
  const option = chosen === null ? undefined : step.options[chosen];

  useEffect(() => {
    if (done) onCompleted();
  }, [done, onCompleted]);

  const run = () => lab.runTo(step.run_to_day);
  const replay = () => {
    setReplays(replays + 1);
    lab.restart();
    run();
  };

  return (
    <SceneShell
      nav={nav}
      badge={!running && `Ziua ${day}`}
      // La final jos rămâne mai mult loc: camera se apropie de plante.
      phase={whyOpen ? "lens" : done ? "done" : "watch"}
      stage={(insets) => (
        <SceneStage
          lab={lab}
          insets={insets}
          // Când pornește timpul se văd ambele plante, oriunde se uita elevul înainte.
          viewKey={chosen === null ? "ask" : `run${replays}`}
          label={lab.potLabel}
          status={(id) => (done ? [{ text: heightText(lab.plants[id].heightCm) }] : [])}
          spot={done && scene.why ? { zone: scene.why.zone, label: scene.why.label, onPick: () => setWhyOpen(true) } : undefined}
          onTapPot={(id) => {
            if (chosen === null) setHinted({ index: step.options.findIndex((o) => o.pot === id), tap: hinted.tap + 1 });
          }}
        />
      )}
      cover={
        whyOpen &&
        scene.why && (
          <>
            <LensCloser onClose={closeWhy} />
            <SceneLens zone={scene.why.zone} views={lab.lensViews()} onClose={closeWhy} />
          </>
        )
      }
      top={
        running ? (
          <SceneDay day={day} />
        ) : (
          <SceneBubble>
            {whyOpen && scene.why ? (
              <>
                {scene.why.text} <strong>{scene.why.strong}</strong>
              </>
            ) : option ? (
              <>
                <strong>{option.correct ? "Exact!" : "Nu chiar."}</strong> {scene.explain}{" "}
                {scene.why && <strong>{scene.why.invite}</strong>}
              </>
            ) : (
              <>
                {scene.lead} <strong>{scene.ask}</strong>
              </>
            )}
          </SceneBubble>
        )
      }
      bottom={
        <>
          {chosen === null && (
            <div className="scene-replies" role="group" aria-label="Răspunsuri">
              {step.options.map((o, i) => (
                <button
                  key={i === hinted.index ? `${o.text}:${hinted.tap}` : o.text}
                  type="button"
                  className={`scene-reply${i === hinted.index ? " is-hinted" : ""}`}
                  onClick={() => {
                    setChosen(i);
                    run();
                  }}
                >
                  {o.short ?? o.text}
                </button>
              ))}
            </div>
          )}
          {running && <SceneTime lab={lab} from={step.lab.day} to={step.run_to_day} />}
          {whyOpen && <SceneNext onClick={onNext} />}
          {done && !whyOpen && option && (
            <>
              <SceneAnswer text={option.short ?? option.text} correct={option.correct === true} />
              <div className="scene-row">
                <button type="button" className="scene-quiet" onClick={replay}>
                  Vezi din nou
                </button>
                <SceneNext onClick={onNext} />
              </div>
            </>
          )}
        </>
      }
    />
  );
}
