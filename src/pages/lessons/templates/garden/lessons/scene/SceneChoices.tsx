import type { ControlOption, ExperimentControl } from "../../../../../../content/garden/chapters/types";
import type { Watering } from "../../engine/types";
import { wateringHint } from "../../lab/potTimeline";
import { controlLabel } from "../labSetup";

const TITLE: Record<ExperimentControl["kind"], string> = {
  place: "Unde stă planta",
  watering: "Cât o uzi",
  soil: "Ce pământ are",
  warmth: "Cât de cald îi e",
};

/** „Sol încălzit” → „Încălzit”: trei variante încap pe un rând de telefon. */
function shortLabel(control: ExperimentControl, option: ControlOption): string {
  const label = controlLabel(control, option);
  if (control.kind !== "warmth") return label;
  const word = label.replace("Sol ", "");
  return word[0].toUpperCase() + word.slice(1);
}

/** Cu variante în ml, udarea de dinainte nu e printre butoane: spunem că așa a fost până acum. */
function hintFor(control: ExperimentControl, value: Watering): string {
  const hint = wateringHint(value);
  const before = typeof control.options[0] === "number" && typeof value !== "number";
  return before ? `Până acum: ${hint[0].toLowerCase()}${hint.slice(1)}` : hint;
}

/** Lucrul pe care îl schimbi la planta ta. */
export default function SceneChoices({ control, value, onChoose }: {
  control: ExperimentControl;
  value: ControlOption;
  onChoose: (option: ControlOption) => void;
}) {
  return (
    <div className="scene-control">
      <div className="scene-choices" role="group" aria-label={TITLE[control.kind]}>
        {control.options.map((option) => (
          <button key={option} type="button" aria-pressed={value === option} onClick={() => onChoose(option)}>
            {shortLabel(control, option)}
          </button>
        ))}
      </div>
      {control.kind === "watering" && (
        <p className="scene-choices-hint" aria-live="polite">
          {hintFor(control, value as Watering)}
        </p>
      )}
    </div>
  );
}

export function ScenePlay({ day, onClick }: { day: number; onClick: () => void }) {
  return (
    <button type="button" className="scene-play" onClick={onClick}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M5 3l16 9-16 9Z" fill="currentColor" />
      </svg>
      Până în ziua {day}
    </button>
  );
}
