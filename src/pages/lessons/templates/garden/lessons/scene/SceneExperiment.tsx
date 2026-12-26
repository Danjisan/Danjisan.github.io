import { useCallback, useEffect, useState } from "react";
import type { ExperimentStep, MeterId } from "../../../../../../content/garden/chapters/types";
import type { TagLine } from "../../lab/LabScene";
import { settingsAt } from "../../lab/potTimeline";
import { slideInputOf, slideLevel, ZONE_LABEL } from "../../microscope/slides";
import { checkConditions, controlChange, controlLabel, dayToHour, failFeedback, isMeter, TOOL_LABEL, readMeter } from "../labSetup";
import { useStepLab } from "../useStepLab";
import SceneBubble from "./SceneBubble";
import SceneDay from "./SceneDay";
import SceneLens, { LensCloser } from "./SceneLens";
import SceneNext from "./SceneNext";
import SceneShell from "./SceneShell";
import SceneStage from "./SceneStage";
import SceneTime from "./SceneTime";
import ToolIcon from "./ToolIcon";
import { isWideScreen } from "./useInsets";
import { heightText, readingLines, type SceneStepOf, type SceneStepProps } from "./sceneSteps";

const CONTROL_LABEL: Record<ExperimentStep["control"]["kind"], string> = {
  place: "Unde stă planta",
  watering: "Cât o uzi",
  soil: "Ce pământ are",
  warmth: "Cât de cald îi e",
};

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
    if (ended) return [{ text: heightText(lab.plants[id].heightCm) }];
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
  const lensViews = lab.pots.map((p) => ({
    potId: p.id,
    label: label(p.id),
    input: slideInputOf(lab.runs[p.id].plant, lab.runs[p.id].structure),
  }));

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
            aria-label={isMeter(tool) ? `Măsoară cu ${TOOL_LABEL[tool]}` : "Vezi frunzele la microscop"}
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
                {ZONE_LABEL[zone]}. <strong>{lensViews.map((v) => `${v.label}: ${slideLevel(zone, v.input)}.`).join(" ")}</strong>
              </>
            ) : ended ? (
              won ? (
                <>
                  <strong>Ai salvat-o!</strong> {scene.explain}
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
            <div className="scene-choices" role="group" aria-label={CONTROL_LABEL[control.kind]}>
              {control.options.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={(settings(control.pot)[control.kind] ?? "normal") === option}
                  onClick={() => lab.change(control.pot, controlChange(control, option))}
                >
                  {controlLabel(control, option)}
                </button>
              ))}
            </div>
            <div className="scene-row">
              <button type="button" className="scene-quiet" onClick={() => setHint((hint + 1) % (scene.hints.length + 1))}>
                {hint === 0 ? "Indiciu" : hint < scene.hints.length ? "Alt indiciu" : "Cerința"}
              </button>
              <button type="button" className="scene-play" onClick={play}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M5 3l16 9-16 9Z" fill="currentColor" />
                </svg>
                Până în ziua {step.run_to_day}
              </button>
            </div>
          </>
        )
      }
    />
  );
}
