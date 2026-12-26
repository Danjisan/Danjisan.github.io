import type { ToolId } from "../../../../../../content/garden/chapters/types";
import ToolIcon from "./ToolIcon";
import { METER_SHORT } from "./sceneSteps";

function leftText(left: number): string {
  if (left === 0) return "Ai folosit toate măsurătorile";
  return left === 1 ? "Mai ai o măsurătoare" : `Mai ai ${left} măsurători`;
}

/** Trusa detectivului: toate instrumentele și câte măsurători mai are. */
export default function SceneTray({ tools, active, left, budget, onPick }: {
  tools: ToolId[];
  active: ToolId | null;
  left: number;
  budget: number;
  onPick: (tool: ToolId) => void;
}) {
  return (
    <div className="scene-tray">
      <p className="scene-tray-left">
        {leftText(left)}
        <span aria-hidden="true">
          {Array.from({ length: budget }, (_, i) => (
            <i key={i} className={i < left ? "is-left" : ""} />
          ))}
        </span>
      </p>
      <div className="scene-tray-tools" role="group" aria-label="Instrumente">
        {tools.map((tool) => (
          <button key={tool} type="button" aria-pressed={active === tool} onClick={() => onPick(tool)}>
            <ToolIcon tool={tool} />
            {tool === "microscope" ? "Microscop" : METER_SHORT[tool]}
          </button>
        ))}
      </div>
    </div>
  );
}
