import { useEffect, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import SceneBubble from "../garden/lessons/scene/SceneBubble";
import SceneIcon from "../garden/lessons/scene/SceneIcon";
import type { Tone } from "./measure/pick";
import { useRoom } from "../mechanics/useRoom";
import { FOOT, STAGE, stageIn, type Point, type Stage } from "./stage";
import "../../../../styles/scene-lesson.css";
import "./bench.css";
import "./measure/measure.css";

/**
 * Masa comună a probelor: ieșirea, bula și o scenă de mărime fixă (STAGE), micșorată sau mărită cât să încapă.
 * Tot ce e în scenă se așază în unitățile ei. Nu salvează și nu trimite nimic.
 */
export default function BenchFrame({ onExit, color, dark = false, tone, head, say, foot, sheet, children }: {
  onExit: () => void;
  /** Fundalul */
  color: string;
  /** Fundal închis, deci scris deschis */
  dark?: boolean;
  tone?: Tone;
  /** Întrebarea și butoanele din dreapta sus */
  head?: ReactNode;
  say: ReactNode;
  /** Rândul de jos (`measure-foot`); scena se face mai mică, ca să rămână loc pentru el. Tastele se ridică peste ea. */
  foot?: ReactNode;
  /** Fișa, peste tot ecranul */
  sheet?: ReactNode;
  children: (stage: Stage) => ReactNode;
}) {
  const { rootRef, topRef, room } = useRoom();
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  const place = room && stageIn(foot ? { ...room, height: room.height - FOOT } : room);
  const under = Boolean(sheet);
  const toStage = ({ x, y }: Point): Point => {
    const box = rootRef.current!.getBoundingClientRect();
    return { x: (x - box.left - place!.left) / place!.scale, y: (y - box.top - place!.top) / place!.scale };
  };
  return createPortal(
    <div className="circuit-editor-frame fullscreen">
      <div ref={rootRef} className={`scene-lesson bench${dark ? " is-dark" : ""}`} data-tone={sheet ? undefined : tone} style={{ "--bench": color } as CSSProperties}>
        {place && !place.cramped && (
          <div className="bench-stage" inert={under} style={{ ...STAGE, transform: `translate(${place.left}px, ${place.top}px) scale(${place.scale})` }}>
            {children({ toStage, scale: place.scale })}
          </div>
        )}
        <div ref={topRef} className="scene-lesson-top" inert={under}>
          <div className="bench-head">
            <button type="button" className="scene-round" aria-label="Închide" onClick={onExit}>
              <SceneIcon name="close" />
            </button>
            {head}
          </div>
          <div className="bench-says">
            <SceneBubble>{place?.cramped ? <>Ține telefonul în picioare, ca să încapă masa.</> : say}</SceneBubble>
          </div>
        </div>
        {/* Sub fișă, tastele nu mai ascultă tastatura */}
        {place && !place.cramped && !under && foot}
        {sheet}
      </div>
    </div>,
    document.body,
  );
}
