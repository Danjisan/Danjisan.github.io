import type { ReactNode } from "react";
import "../../../../../../styles/scene-lesson.css";
import "../../../../../../styles/lesson-notes.css";
import NotesButton from "../../../../notes/NotesButton";
import type { ScreenInsets } from "../../lab/labCamera";
import SceneIcon from "./SceneIcon";
import { useInsets } from "./useInsets";

/** Unde ești în lecție și cum te miști prin ea; la fel la fiecare pas. */
export interface SceneNav {
  /** Egal cu `stepCount` pe ecranul de final; `stepCount` 0 = fără pași */
  stepIndex: number;
  stepCount: number;
  canOpen: (index: number) => boolean;
  onOpenStep: (index: number) => void;
  onExit: () => void;
}

/**
 * Cadrul lecțiilor cu scena pe tot ecranul: ieșirea, progresul și bula sus, butoanele jos, scena dedesubt.
 * Scena primește cât acoperă interfața, ca plantele să încapă în ce rămâne liber.
 */
export default function SceneShell({ nav, badge, phase, stage, cover, tools, top, bottom }: {
  nav: SceneNav;
  /** În dreapta sus: ziua sau XP-ul */
  badge?: ReactNode;
  /** Când se schimbă, spațiul liber se măsoară din nou */
  phase: string;
  stage: (insets: ScreenInsets) => ReactNode;
  /** Ce acoperă scena (lentila microscopului) */
  cover?: ReactNode;
  /** Instrumentele, lângă plantă */
  tools?: ReactNode;
  top: ReactNode;
  bottom: ReactNode;
}) {
  const { topRef, bottomRef, insets } = useInsets(phase);
  const { stepIndex, stepCount } = nav;
  return (
    <div className="scene-lesson">
      <div className="scene-lesson-stage">{stage(insets)}</div>
      {cover && (
        <div className="scene-cover" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
          {cover}
        </div>
      )}
      {tools && (
        <div className="scene-tools" style={{ top: insets.top + 54 }}>
          {tools}
        </div>
      )}
      <div ref={topRef} className="scene-lesson-top">
        <div className="scene-lesson-head">
          <div className="scene-lesson-exit">
            <button type="button" className="scene-round" aria-label={stepCount === 0 ? "Închide" : "Ieși din lecție"} onClick={nav.onExit}>
              <SceneIcon name="close" />
            </button>
            <NotesButton className="scene-round" stepIndex={stepIndex} stepCount={stepCount} moment={phase} hints />
          </div>
          {/* Fără pași (planta de acasă), mijlocul rămâne gol */}
          {stepCount === 0 ? <span /> : <ol
            className="scene-progress"
            aria-label={stepIndex < stepCount ? `Pasul ${stepIndex + 1} din ${stepCount}` : "Lecție terminată"}
          >
            {Array.from({ length: stepCount }, (_, i) => (
              <li key={i}>
                <button
                  type="button"
                  className={i <= stepIndex ? "is-reached" : ""}
                  aria-label={`Pasul ${i + 1}`}
                  aria-current={i === stepIndex ? "step" : undefined}
                  disabled={i === stepIndex || !nav.canOpen(i)}
                  onClick={() => nav.onOpenStep(i)}
                />
              </li>
            ))}
          </ol>}
          {badge && <span className="scene-day">{badge}</span>}
        </div>
        {top}
      </div>
      <div ref={bottomRef} className="scene-lesson-bottom">
        {bottom}
      </div>
    </div>
  );
}
