import { lazy, Suspense, useState } from "react";
import type { ImmersiveScene, TagLine } from "../../lab/LabScene";
import { sceneDaylight } from "../../lab/calmLight";
import { useScenePots, type StepLab } from "../useStepLab";
import { isWideScreen } from "./useInsets";

const LabScene = lazy(() => import("../../lab/LabScene"));

/** Ghivecele unui pas, cu etichete de grădină. La un `viewKey` nou privirea revine la `home`. */
export default function SceneStage({ lab, label, status, home = "all", viewKey = "", ...immersive }: Omit<ImmersiveScene, "viewKey" | "bubbleAside"> & {
  lab: StepLab;
  label: (potId: string) => string;
  /** Rândurile de sub nume */
  status?: (potId: string) => TagLine[];
  /** Ce se vede la început: un ghiveci sau „all” */
  home?: string;
  viewKey?: string;
}) {
  const { clock } = lab;
  const pots = useScenePots(lab);
  const view = `${home}:${viewKey}`;
  const [looking, setLooking] = useState({ view, focus: home });
  return (
    <Suspense fallback={<p className="scene-lesson-loading">Se încarcă scena…</p>}>
      <LabScene
        pots={pots.map((pot) => ({ ...pot, label: label(pot.id), status: status?.(pot.id) }))}
        focus={looking.view === view ? looking.focus : home}
        onFocus={(focus) => setLooking({ view, focus })}
        daylight={sceneDaylight(clock.hour, clock.playing)}
        immersive={{ ...immersive, viewKey: view, bubbleAside: isWideScreen() }}
      />
    </Suspense>
  );
}
