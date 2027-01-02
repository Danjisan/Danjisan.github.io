import { createPortal } from "react-dom";
import CircuitEditorFrame from "../../circuit/components/CircuitEditorFrame";
import SceneIcon from "../../garden/lessons/scene/SceneIcon";
import SceneShell from "../../garden/lessons/scene/SceneShell";
import { BuildBottom, BuildTop, useMission } from "../own/BuildTable";
import { useTableView } from "../useTableView";
import FreeStage from "./FreeStage";
import { FREE_VIEW } from "./freeTable";
import { useFreeTable } from "./useFreeTable";

/** „Circuitul tău”: masa liberă din ultima lecție, fără poveste și fără pași. */
export default function FreeCircuit({ onExit }: { onExit: () => void }) {
  const board = useFreeTable();
  const mission = useMission(board, { free: true });
  const camera = useTableView(FREE_VIEW);
  return createPortal(
    <CircuitEditorFrame fullscreen onExitFullscreen={onExit}>
      <SceneShell
        nav={{ stepIndex: 0, stepCount: 0, canOpen: () => false, onOpenStep: () => {}, onExit }}
        phase="build"
        stage={(insets) => <FreeStage camera={camera} insets={insets} board={board} mark={mission.mark} />}
        tools={
          camera.turned && (
            <button type="button" className="scene-tool" aria-label="Îndreaptă vederea" onClick={camera.straighten}>
              <SceneIcon name="all" />
            </button>
          )
        }
        top={<BuildTop mission={mission} />}
        bottom={<BuildBottom board={board} mission={mission} onHome={camera.straighten} />}
      />
    </CircuitEditorFrame>,
    document.body,
  );
}
