import { useEffect, useMemo, useState } from "react";
import BikeStage from "../../lessons/templates/circuit3d/bike/BikeStage";
import { FIXED_WIRES, LAST_WIRE, runLesson } from "../../lessons/templates/circuit3d/lesson/lessonBoard";
import LessonStage from "../../lessons/templates/circuit3d/lesson/LessonStage";
import LimitStage from "../../lessons/templates/circuit3d/limit/LimitStage";
import { useTableView } from "../../lessons/templates/circuit3d/useTableView";
import { START_VIEW } from "../../lessons/templates/circuit3d/view";

/** Scene din capitolul „Primul circuit”. `after` = ce s-a întâmplat, pentru poza de după răspuns. */

const INSETS = { top: 8, bottom: 8 };
/** Puțin mai departe decât în lecție: poza e lată și scundă */
const VIEW = { ...START_VIEW, zoom: 1.12, z: 0.3 };
/** Aproape de LED, dar cu întrerupătorul în cadru */
const CLOSE = { ...START_VIEW, zoom: 0.68, z: -1.9 };
/** LED-ul se arde cu puțin înainte de poză (vezi SETTLE_MS din shots.mjs), ca să se vadă fumul. */
const BURN_AT_MS = 4000;
const nothing = () => {};

/** Fără rezistor: închizi întrerupătorul și LED-ul se arde. */
export function BurnShot({ after }: { after: boolean }) {
  const camera = useTableView(after ? CLOSE : VIEW);
  const [burned, setBurned] = useState(false);
  useEffect(() => {
    if (!after) return;
    const timer = setTimeout(() => setBurned(true), BURN_AT_MS);
    return () => clearTimeout(timer);
  }, [after]);
  return (
    <LimitStage
      camera={camera} insets={INSETS} place="burn" on={after} resistor={false} burned={burned} led={0} amount={0} open={false}
      targets={[]} onTap={nothing} onAmount={nothing} onPress={nothing}
    />
  );
}

/** Cu rezistor, sau cu potențiometrul dat puțin și apoi la maxim */
export function LimitShot({ place, after }: { place: "burn" | "pot"; after: boolean }) {
  const camera = useTableView(VIEW);
  return (
    <LimitStage
      camera={camera} insets={INSETS} place={place} on={after} resistor burned={false} led={0} amount={after ? 1 : 0.12} open={false}
      targets={[]} onTap={nothing} onAmount={nothing} onPress={nothing}
    />
  );
}

/** Lipsește firul dintre LED și baterie; după, e pus. */
export function MissingWireShot({ after }: { after: boolean }) {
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
export function ReversedShot({ after }: { after: boolean }) {
  const camera = useTableView(VIEW);
  return (
    <BikeStage
      camera={camera} insets={INSETS} place="circuit" on reversed={!after} held={false} guide={false}
      onPress={nothing} onHold={nothing} onPlace={nothing} onTurn={nothing}
    />
  );
}
