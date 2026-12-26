import type { SoilId } from "../engine/environment";
import { HOME_SOILS } from "./homeGame";
import { SOIL_TEXT } from "./homeText";

/** Cei trei saci cu pământ. */
export default function SoilChoices({ value, onChoose }: { value: SoilId; onChoose: (soil: SoilId) => void }) {
  return (
    <div className="scene-control">
      <div className="scene-choices scene-zones" role="group" aria-label="Ce pământ pui">
        {HOME_SOILS.map((soil) => (
          <button key={soil} type="button" aria-pressed={soil === value} onClick={() => onChoose(soil)}>
            {SOIL_TEXT[soil].label}
          </button>
        ))}
      </div>
      <p className="scene-choices-hint">{SOIL_TEXT[value].hint}</p>
    </div>
  );
}
