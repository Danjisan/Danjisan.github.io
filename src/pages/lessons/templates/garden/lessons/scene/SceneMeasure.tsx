import { useEffect, useState } from "react";
import type { MeasureStep } from "../../../../../../content/garden/chapters/types";
import { settingsAt } from "../../lab/potTimeline";
import { TOOL_LABEL, readMeter } from "../labSetup";
import { useStepLab } from "../useStepLab";
import SceneBubble from "./SceneBubble";
import SceneNext from "./SceneNext";
import SceneShell from "./SceneShell";
import SceneStage from "./SceneStage";
import ToolIcon from "./ToolIcon";
import { readingLines, type SceneStepOf, type SceneStepProps } from "./sceneSteps";

/** Ai instrumentul în mână: atingi un ghiveci și citirea rămâne pe eticheta lui. */
export default function SceneMeasure({ step, nav, onCompleted, onNext }: SceneStepProps<SceneStepOf<MeasureStep>>) {
  const { scene, tool } = step;
  const lab = useStepLab(step.lab);
  const { hour } = lab.clock;
  const [measured, setMeasured] = useState<string[]>([]);
  const left = lab.pots.map((p) => p.id).filter((id) => !measured.includes(id));
  const done = left.length === 0;
  const settings = (id: string) => settingsAt(lab.pots.find((p) => p.id === id)!, hour);
  const measure = (id: string) => setMeasured((prev) => (prev.includes(id) ? prev : [...prev, id]));

  useEffect(() => {
    if (done) onCompleted();
  }, [done, onCompleted]);

  return (
    <SceneShell
      nav={nav}
      badge={`Ziua ${Math.floor(hour / 24)}`}
      phase="measure"
      stage={(insets) => (
        <SceneStage
          lab={lab}
          insets={insets}
          stakeLines={2}
          label={lab.potLabel}
          status={(id) => (measured.includes(id) ? readingLines(readMeter(tool, settings(id), lab.plants[id])) : [])}
          holdCamera={!done}
          onTapPot={measure}
          target={{ potIds: left, label: `Măsoară cu ${TOOL_LABEL[tool]}`, icon: <ToolIcon tool={tool} size={44} />, onPick: measure }}
        />
      )}
      top={
        <SceneBubble>
          {done ? (
            scene.explain
          ) : (
            <>
              {scene.lead} <strong>{scene.ask}</strong>
            </>
          )}
        </SceneBubble>
      }
      bottom={
        done ? (
          <SceneNext onClick={onNext} />
        ) : (
          <p className="scene-count">
            <ToolIcon tool={tool} />
            {measured.length} din {lab.pots.length} măsurate
          </p>
        )
      }
    />
  );
}
