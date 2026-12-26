import { useCallback, useEffect, useState } from "react";
import type { ExperimentStep, MeterId } from "../../../../../../content/garden/chapters/types";
import type { TagLine } from "../../lab/LabScene";
import { settingsAt } from "../../lab/potTimeline";
import { ZONE_LABEL } from "../../microscope/slides";
import { checkConditions, controlChange, dayToHour, failFeedback, isMeter, TOOL_LABEL, readMeter } from "../labSetup";
import { useStepLab } from "../useStepLab";
import SceneBubble from "./SceneBubble";
import SceneChoices, { ScenePlay } from "./SceneChoices";
import SceneDay from "./SceneDay";
import SceneLens, { LensCloser } from "./SceneLens";
import SceneNext from "./SceneNext";
import SceneShell from "./SceneShell";
import SceneStage from "./SceneStage";
import SceneTime from "./SceneTime";
import ToolIcon from "./ToolIcon";
import { isWideScreen } from "./useInsets";
import { growthLines, lensText, readingLines, type SceneStepOf, type SceneStepProps } from "./sceneSteps";

/** Schimbi un singur lucru la planta ta, pornești timpul și vezi dacă ai avut dreptate. */
export default function SceneExperiment({ step, nav, onCompleted, onNext }: SceneStepProps<SceneStepOf<ExperimentStep>>) {
  const { scene, control } = step;
  const lab = useStepLab(step.lab);
  const { clock } = lab;
  const [meter, setMeter] = useState<MeterId | null>(null);
  const [lensOpen, setLensOpen] = useState(false);
  /** 0 = cerința; apoi indiciile, pe rând */
  const [hint, setHint] = useState(0);
  const [runs, setRuns] = useState(0);

  const day = Math.floor(clock.hour / 24);
  const running = clock.playing;
  const ended = !running && clock.hour >= dayToHour(step.run_to_day);
  const won = ended && checkConditions(step.win, lab.plants);
  const idle = !running && !ended;
  const settings = (id: string) => settingsAt(lab.pots.find((p) => p.id === id)!, clock.hour);
  const label = (id: string) => (id === control.pot ? "Planta ta" : lab.potLabel(id));
  const status = (id: string): TagLine[] => {
    if (ended) return growthLines(lab.plants[id], lab.countBlooms);
    return idle && meter ? readingLines(readMeter(meter, settings(id), lab.plants[id])) : [];
  };

  useEffect(() => {
    if (won) onCompleted();
  }, [won, onCompleted]);

  const closeLens = useCallback(() => setLensOpen(false), []);
  const restart = () => {
    setRuns(runs + 1);
    lab.restart();
  };
  const play = () => {
    setHint(0);
    lab.runTo(step.run_to_day);
  };

  const zone = step.micro_zones?.[0] ?? "leaf";
  const lensViews = lab.lensViews().map((v) => ({ ...v, label: label(v.potId) }));

  return (
    <SceneShell
      nav={nav}
      badge={!running && `Ziua ${day}`}
      phase={lensOpen ? "lens" : ended ? "done" : running ? "run" : "treat"}
      stage={(insets) => (
        <SceneStage
          lab={lab}
          insets={insets}
          // Pe telefon planta ta ocupă tot locul; la final o compari cu cealaltă. Pe lat încap mereu amândouă.
          home={ended || isWideScreen() ? "all" : control.pot}
          viewKey={`${runs}:${running}`}
          stakeLines={2}
          label={label}
          status={status}
        />
      )}
      cover={
        lensOpen && (
          <>
            <LensCloser onClose={closeLens} />
            <SceneLens zone={zone} views={lensViews} onClose={closeLens} />
          </>
        )
      }
      tools={
        idle &&
        !lensOpen &&
        step.tools?.map((tool) => (
          <button
            key={tool}
            type="button"
            className="scene-tool"
            aria-label={isMeter(tool) ? `Măsoară cu ${TOOL_LABEL[tool]}` : `Vezi la microscop: ${ZONE_LABEL[zone].toLowerCase()}`}
            aria-pressed={isMeter(tool) ? meter === tool : undefined}
            onClick={() => (isMeter(tool) ? setMeter(meter === tool ? null : tool) : setLensOpen(true))}
          >
            <ToolIcon tool={tool} />
          </button>
        ))
      }
      top={
        running ? (
          <SceneDay day={day} />
        ) : (
          <SceneBubble>
            {lensOpen ? (
              <>
                {ZONE_LABEL[zone]}. <strong>{lensText(zone, lensViews)}</strong>
              </>
            ) : ended ? (
              won ? (
                <>
                  <strong>{scene.won ?? "Ai salvat-o!"}</strong> {scene.explain}
                </>
              ) : (
                failFeedback(step, lab.plants)
              )
            ) : hint > 0 ? (
              scene.hints[hint - 1]
            ) : (
              <>
                {scene.lead} <strong>{scene.ask}</strong>
              </>
            )}
          </SceneBubble>
        )
      }
      bottom={
        lensOpen ? null : running ? (
          <SceneTime lab={lab} from={step.lab.day} to={step.run_to_day} />
        ) : ended ? (
          <div className="scene-row">
            {won ? (
              <>
                <button type="button" className="scene-quiet" onClick={restart}>
                  Încearcă altfel
                </button>
                <SceneNext onClick={onNext} />
              </>
            ) : (
              <SceneNext label="Încearcă din nou" onClick={restart} />
            )}
          </div>
        ) : (
          <>
            <SceneChoices
              control={control}
              value={settings(control.pot)[control.kind] ?? "normal"}
              onChoose={(option) => lab.change(control.pot, controlChange(control, option))}
            />
            <div className="scene-row">
              <button type="button" className="scene-quiet" onClick={() => setHint((hint + 1) % (scene.hints.length + 1))}>
                {hint === 0 ? "Indiciu" : hint < scene.hints.length ? "Alt indiciu" : "Cerința"}
              </button>
              <ScenePlay day={step.run_to_day} onClick={play} />
            </div>
          </>
        )
      }
    />
  );
}
