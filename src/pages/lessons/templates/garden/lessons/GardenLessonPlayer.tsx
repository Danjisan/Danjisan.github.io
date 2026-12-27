import { useCallback, useState } from "react";
import type { GardenMiniLesson, ToolId } from "../../../../../content/garden/chapters/types";
import CircuitEditorFrame from "../../circuit/components/CircuitEditorFrame";
import SceneEnd from "./scene/SceneEnd";
import SceneStep from "./scene/SceneStep";
import ToolAward from "./scene/ToolAward";

interface GardenLessonPlayerProps {
  lesson: GardenMiniLesson;
  alreadyDone: boolean;
  onFinish: () => void;
  onExit: () => void;
  onNext?: () => void;
}

/** O mini-lecție din grădină pe tot ecranul: pașii pe rând, apoi instrumentul câștigat și ecranul de final cu XP. */
export default function GardenLessonPlayer({ lesson, alreadyDone, onFinish, onExit, onNext }: GardenLessonPlayerProps) {
  const [index, setIndex] = useState(0);
  // Starea de la deschidere: după `onFinish` părintele o marchează terminată, dar XP-ul l-am câștigat acum.
  const [doneBefore] = useState(alreadyDone);
  const [solvedSteps, setSolvedSteps] = useState<Set<number>>(() => new Set());
  const [finished, setFinished] = useState(false);
  /** Instrumentele de arătat acum în 3D, pe rând; `fresh` = tocmai câștigate */
  const [gifts, setGifts] = useState<{ tools: ToolId[]; fresh: boolean }>({ tools: [], fresh: false });
  const [awarded, setAwarded] = useState(alreadyDone);
  const step = lesson.steps[index];

  const markCompleted = useCallback(
    () => setSolvedSteps((prev) => (prev.has(index) ? prev : new Set(prev).add(index))),
    [index],
  );

  const next = () => {
    if (index === lesson.steps.length - 1) {
      onFinish();
      setFinished(true);
      if (!awarded) setGifts({ tools: lesson.unlocksTools ?? [], fresh: true });
      setAwarded(true);
      return;
    }
    setIndex(index + 1);
  };

  const nav = {
    stepIndex: finished ? lesson.steps.length : index,
    stepCount: lesson.steps.length,
    canOpen: (i: number) => finished || doneBefore || i === 0 || solvedSteps.has(i) || solvedSteps.has(i - 1),
    onOpenStep: (i: number) => {
      setFinished(false);
      setIndex(i);
    },
    onExit,
  };

  return (
    <CircuitEditorFrame fullscreen onExitFullscreen={onExit}>
      {finished && gifts.tools.length > 0 ? (
        <ToolAward
          key={gifts.tools[0]}
          tool={gifts.tools[0]}
          fresh={gifts.fresh}
          onTake={() => setGifts({ ...gifts, tools: gifts.tools.slice(1) })}
        />
      ) : finished ? (
        <SceneEnd
          lesson={lesson}
          nav={nav}
          alreadyDone={doneBefore}
          onSeeTool={(tool) => setGifts({ tools: [tool], fresh: false })}
          onNext={onNext}
        />
      ) : (
        <SceneStep key={step.id} step={step} nav={nav} onCompleted={markCompleted} onNext={next} />
      )}
    </CircuitEditorFrame>
  );
}
