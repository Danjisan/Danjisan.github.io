import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CHAPTER_FASOLE } from "../../../../../content/garden/chapters";
import type { ToolId } from "../../../../../content/garden/chapters/types";
import CircuitEditorFrame from "../../circuit/components/CircuitEditorFrame";
import GardenChapterView from "./GardenChapterView";
import { TOOL_INTRO } from "./labSetup";
import ToolAward from "./scene/ToolAward";

/** Instrumentele câștigate, pe rând, și capitolul fără baza de date. Doar la `npm run dev`, la /proba/instrumente. */
export default function ToolsProbaPage() {
  const navigate = useNavigate();
  const [tool, setTool] = useState<ToolId | null>(null);
  return (
    <section className="page">
      <h1>Instrumente</h1>
      {(Object.keys(TOOL_INTRO) as ToolId[]).map((id) => (
        <button key={id} type="button" className="bean-lab-chip" onClick={() => setTool(id)}>
          {TOOL_INTRO[id].name}
        </button>
      ))}
      <GardenChapterView chapter={CHAPTER_FASOLE} lessonId="proba-fasole" userId={null} onPlant={() => {}} />
      {tool && (
        <CircuitEditorFrame fullscreen onExitFullscreen={() => navigate("/")}>
          <ToolAward tool={tool} fresh onTake={() => setTool(null)} />
        </CircuitEditorFrame>
      )}
    </section>
  );
}
