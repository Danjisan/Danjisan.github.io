import { useCallback, useEffect, useRef, useState } from "react";
import { invalidate } from "@react-three/fiber";
import { VIEWS } from "../../lessons/templates/chemistry/labLayout";
import LabScene from "../../lessons/templates/chemistry/LabScene";
import { SHOW, SHOW_CUT } from "../../lessons/templates/chemistry/labSteps";
import type { SceneProps } from "./QuizScene";
import { numberOf } from "./sceneUrl";

const INSETS = { top: 0, bottom: 0 };

/** Reacția de la începutul lecției „Sodiu și apă”: oprită la secunda `la`, iar după răspuns merge până la `pana`. */
export function SodiumScene({ params, after }: SceneProps) {
  const from = numberOf(params, "la", 0);
  const to = numberOf(params, "pana", from);
  const time = useRef(from);
  const orbit = useRef({ azimuth: 0, elevation: 0 });
  const [playing, setPlaying] = useState(false);
  useEffect(() => setPlaying(after && time.current < to), [after, to]);
  const onReady = useCallback(() => invalidate(), []);
  const onTick = useCallback((dt: number) => {
    time.current = Math.min(to, time.current + dt);
    if (time.current >= to) setPlaying(false);
  }, [to]);
  return <LabScene view={VIEWS.react} orbit={orbit} setup={SHOW} cut={SHOW_CUT} time={time} playing={playing} reacting insets={INSETS} onReady={onReady} onTick={onTick} />;
}
