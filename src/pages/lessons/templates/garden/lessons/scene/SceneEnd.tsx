import { XP_BY_DIFFICULTY } from "../../../../../../content/circuits/chapters/types";
import type { GardenMiniLesson } from "../../../../../../content/garden/chapters/types";
import { TOOL_LABEL } from "../labSetup";
import { useStepLab } from "../useStepLab";
import SceneBubble from "./SceneBubble";
import SceneNext from "./SceneNext";
import SceneShell, { type SceneNav } from "./SceneShell";
import SceneStage from "./SceneStage";
import ToolIcon from "./ToolIcon";

/** Sfârșitul lecției: plantele crescute, ce ai învățat și cu ce rămâi. */
export default function SceneEnd({ lesson, end, nav, alreadyDone, onNext }: {
  lesson: GardenMiniLesson;
  end: NonNullable<GardenMiniLesson["scene_end"]>;
  nav: SceneNav;
  alreadyDone: boolean;
  /** Lipsește la ultima lecție */
  onNext?: () => void;
}) {
  const lab = useStepLab(end.lab);
  const experiment = lesson.steps.find((s) => s.kind === "experiment");
  return (
    <SceneShell
      nav={nav}
      badge={`Ziua ${end.lab.day}`}
      phase="end"
      stage={(insets) => (
        <SceneStage
          lab={lab}
          insets={insets}
          label={(id) => (id === experiment?.control.pot ? "Planta ta" : lab.potLabel(id))}
        />
      )}
      top={
        <SceneBubble>
          <strong>Ai terminat „{lesson.title}”!</strong> {end.text}
        </SceneBubble>
      }
      bottom={
        <>
          <div className="scene-award">
            <strong>{alreadyDone ? "XP primit deja" : `+${XP_BY_DIFFICULTY[lesson.difficulty]} XP`}</strong>
            {lesson.unlocksTools?.map((tool) => (
              <span key={tool}>
                <ToolIcon tool={tool} /> Rămâi cu {TOOL_LABEL[tool]}
              </span>
            ))}
          </div>
          <div className="scene-row">
            {onNext && (
              <button type="button" className="scene-quiet" onClick={nav.onExit}>
                Înapoi
              </button>
            )}
            <SceneNext label={onNext ? "Lecția următoare" : "Înapoi la capitol"} onClick={onNext ?? nav.onExit} />
          </div>
        </>
      }
    />
  );
}
