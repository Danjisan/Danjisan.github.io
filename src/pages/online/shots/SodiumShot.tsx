import { useCallback, useRef } from "react";
import { invalidate } from "@react-three/fiber";
import { VIEWS } from "../../lessons/templates/chemistry/labLayout";
import LabScene from "../../lessons/templates/chemistry/LabScene";
import { SHOW, SHOW_CUT } from "../../lessons/templates/chemistry/labSteps";

const INSETS = { top: 0, bottom: 0 };
const nothing = () => {};

/** Reacția de la începutul lecției „Sodiu și apă”, oprită la o secundă anume. */
export default function SodiumShot({ at }: { at: number }) {
  const time = useRef(at);
  const orbit = useRef({ azimuth: 0, elevation: 0 });
  const onReady = useCallback(() => invalidate(), []);
  return (
    <LabScene
      view={VIEWS.react} orbit={orbit} setup={SHOW} cut={SHOW_CUT} time={time} playing={false} reacting insets={INSETS}
      onReady={onReady} onTick={nothing}
    />
  );
}
