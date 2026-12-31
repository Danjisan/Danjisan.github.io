import { useEffect, useMemo, useState } from "react";
import BikeStage from "../../lessons/templates/circuit3d/bike/BikeStage";
import { FIXED_WIRES, LAST_WIRE, runLesson } from "../../lessons/templates/circuit3d/lesson/lessonBoard";
import LessonStage from "../../lessons/templates/circuit3d/lesson/LessonStage";
import LimitStage from "../../lessons/templates/circuit3d/limit/LimitStage";
import { prefersReducedMotion } from "../../lessons/templates/circuit3d/calm";
import { useTableView } from "../../lessons/templates/circuit3d/useTableView";
import { START_VIEW } from "../../lessons/templates/circuit3d/view";
import type { SceneProps } from "./QuizScene";
import "../../../styles/scene-lesson.css";

/** Scene din capitolul „Primul circuit”. `after` = ce se întâmplă după răspuns. */

const INSETS = { top: 8, bottom: 8 };
/** Puțin mai departe decât în lecție: scena e lată și scundă */
const VIEW = { ...START_VIEW, zoom: 1.12, z: 0.3 };
/** Aproape de LED, dar cu întrerupătorul în cadru */
const CLOSE = { ...START_VIEW, zoom: 0.68, z: -1.9 };
/** Cât luminează prea tare înainte să se ardă */
const BURN_AT_MS = 900;
const nothing = () => {};

/** Fără rezistor: închizi întrerupătorul și LED-ul se arde. */
export function BurnScene({ after }: SceneProps) {
  const camera = useTableView(VIEW);
  const { goTo } = camera;
  const [burned, setBurned] = useState(false);
  useEffect(() => {
    if (!after) return;
    goTo(CLOSE, prefersReducedMotion() ? 1 : 700);
    const timer = setTimeout(() => setBurned(true), BURN_AT_MS);
    return () => clearTimeout(timer);
  }, [after, goTo]);
  return (
    <LimitStage
      camera={camera} insets={INSETS} place="burn" on={after} resistor={false} burned={burned} led={0} amount={0} open={false}
      targets={[]} onTap={nothing} onAmount={nothing} onPress={nothing}
    />
  );
}

function Limit({ place, after }: { place: "burn" | "pot"; after: boolean }) {
  const camera = useTableView(VIEW);
  return (
    <LimitStage
      camera={camera} insets={INSETS} place={place} on={after} resistor burned={false} led={0} amount={after ? 1 : 0.12} open={false}
      targets={[]} onTap={nothing} onAmount={nothing} onPress={nothing}
    />
  );
}

/** Potențiometrul dat puțin; după, la maxim. */
export const PotScene = ({ after }: SceneProps) => <Limit place="pot" after={after} />;
/** Cu rezistor, întrerupătorul deschis; după, închis. */
export const ResistorScene = ({ after }: SceneProps) => <Limit place="burn" after={after} />;

/** Lipsește firul dintre LED și baterie; după, e pus. */
export function MissingWireScene({ after }: SceneProps) {
  const camera = useTableView(VIEW);
  const edges = useMemo(() => (after ? [...FIXED_WIRES, LAST_WIRE] : FIXED_WIRES), [after]);
  const run = useMemo(() => runLesson(edges), [edges]);
  return (
    <LessonStage
      camera={camera} insets={INSETS} alone={false} held={false} evening={false} edges={edges} run={run} wiring={false} marked={[]}
      pending={null} onPending={nothing} onConnect={nothing} onRemove={nothing} onTapBattery={nothing}
    />
  );
}

/** LED-ul legat invers; după, întors cum trebuie. */
export function ReversedScene({ after }: SceneProps) {
  const camera = useTableView(VIEW);
  return (
    <BikeStage
      camera={camera} insets={INSETS} place="circuit" on reversed={!after} held={false} guide={false}
      onPress={nothing} onHold={nothing} onPlace={nothing} onTurn={nothing}
    />
  );
}
