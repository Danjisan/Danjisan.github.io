import type { StepLab } from "../useStepLab";
import { dayToHour } from "../labSetup";

/** Cât trece timpul: riglă cu zilele, pauză și salt la final. */
export default function SceneTime({ lab, from, to }: { lab: StepLab; from: number; to: number }) {
  const { clock } = lab;
  const day = Math.floor(clock.hour / 24);
  const skip = () => {
    clock.setPlaying(false);
    clock.seek(dayToHour(to));
  };
  return (
    <>
      <div className="scene-ruler" aria-hidden="true">
        {Array.from({ length: to - from + 1 }, (_, i) => (
          <span key={i} className={from + i <= day ? "is-past" : ""} />
        ))}
      </div>
      <div className="scene-row">
        <button type="button" className="scene-quiet" onClick={() => clock.setPlaying(!clock.playing)}>
          {clock.playing ? "Pauză" : "Continuă"}
        </button>
        <button type="button" className="scene-quiet" onClick={skip}>
          Sari la ziua {to}
        </button>
      </div>
    </>
  );
}
