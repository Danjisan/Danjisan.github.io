import type { CauseId } from "../../../../../../content/garden/chapters/types";
import { CAUSES } from "../labSetup";
import SceneIcon from "./SceneIcon";

/** Ordinea cauzelor e aceeași la fiecare caz. */
const CAUSE_IDS = Object.keys(CAUSES) as CauseId[];

/** Toate cauzele posibile; cele încercate rămân tăiate sau bifate. */
export default function SceneCauses({ causes, guesses, onGuess, onBack }: {
  causes: CauseId[];
  guesses: CauseId[];
  onGuess: (id: CauseId) => void;
  onBack: () => void;
}) {
  return (
    <div className="scene-causes" role="group" aria-label="Cauze">
      <p className="scene-replies-label" aria-hidden="true">Răspunsul tău:</p>
      {CAUSE_IDS.map((id) => {
        const tried = guesses.includes(id);
        const right = causes.includes(id);
        return (
          <button
            key={id}
            type="button"
            className={`scene-reply${tried && !right ? " is-wrong" : ""}`}
            disabled={tried}
            onClick={() => onGuess(id)}
          >
            {CAUSES[id].label}
            {tried && <SceneIcon name={right ? "check" : "close"} />}
          </button>
        );
      })}
      <button type="button" className="scene-reply is-back" onClick={onBack}>
        Mai cercetez
      </button>
    </div>
  );
}
