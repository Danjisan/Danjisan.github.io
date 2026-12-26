import { HOME_PLACES, type HomePlace } from "./homeGame";
import { PLACE_TEXT } from "./homeText";

/** Unde stă ghiveciul, cu ce câștigi și ce pierzi în fiecare loc. */
export default function HomePlaces({ value, onChoose }: { value: HomePlace; onChoose: (place: HomePlace) => void }) {
  return (
    <div className="scene-control">
      <div className="scene-choices" role="group" aria-label="Unde pui ghiveciul">
        {HOME_PLACES.map((place) => (
          <button key={place} type="button" aria-pressed={place === value} onClick={() => onChoose(place)}>
            {PLACE_TEXT[place].label}
          </button>
        ))}
      </div>
      <p className="scene-choices-hint">{PLACE_TEXT[value].hint}</p>
    </div>
  );
}
