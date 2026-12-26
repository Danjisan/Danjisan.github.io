import type { DiagnoseStep, MeterId } from "../../../../../../content/garden/chapters/types";
import SceneIcon from "./SceneIcon";
import { METER_SHORT } from "./sceneSteps";

export interface NotebookReading {
  pot: string;
  /** Lipsește cât timp nu l-ai măsurat */
  value?: string;
}

/** Carnetul de detectiv: ce știi din lecții, iar dedesubt ce ai măsurat tu, ca să le compari. */
export default function SceneNotebook({ notes, tool, onTool, readings, onClose }: {
  notes: DiagnoseStep["notebook"];
  tool: MeterId;
  onTool: (tool: MeterId) => void;
  readings: NotebookReading[];
  onClose: () => void;
}) {
  const note = notes.find((n) => n.tool === tool) ?? notes[0];
  return (
    <section className="scene-book" aria-label="Carnetul de detectiv">
      <div className="scene-book-tabs" role="group" aria-label="Ce cauți în carnet">
        {notes.map((n) => (
          <button key={n.tool} type="button" aria-pressed={n === note} onClick={() => onTool(n.tool)}>
            {METER_SHORT[n.tool]}
          </button>
        ))}
      </div>
      <div className="scene-book-page">
        <p>{note.text}</p>
        <dl>
          {readings.map(({ pot, value }) => (
            <div key={pot}>
              <dt>{pot}</dt>
              <dd className={value ? "" : "is-missing"}>{value ?? "nemăsurată"}</dd>
            </div>
          ))}
        </dl>
        <button type="button" className="scene-book-close" aria-label="Închide carnetul" onClick={onClose}>
          <SceneIcon name="close" /> Închide
        </button>
      </div>
    </section>
  );
}
