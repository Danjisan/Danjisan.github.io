import { Suspense, useCallback, useRef, useState } from "react";
import SceneCanvas from "../../../../../components/media/SceneCanvas";
import CircuitEditorFrame from "../../circuit/components/CircuitEditorFrame";
import SceneBubble from "../lessons/scene/SceneBubble";
import SceneShell from "../lessons/scene/SceneShell";
import IntroScene, { type IntroClock } from "./IntroScene";
import { INTRO_END, INTRO_FRAMES } from "./introTimeline";

/** Primele momente pregătesc placa grafică, cu imaginea pe loc */
const WARMUP_S = 0.6;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Intro-ul capitolului: un bob devine grădină, în 25 de secunde.
 * La final, sau după „Sari peste”, alegi mereu: plantezi, înveți sau hotărăști mai târziu.
 * Cine a cerut mai puțină mișcare vede direct ultimul cadru, iar animația pornește doar dacă o cere.
 */
export default function FasoleIntro({ onStart, onPlant, onExit, planted = false, learning = false, still }: {
  /** Deschide lecția la care a ajuns */
  onStart: () => void;
  /** Deschide „Grădina mea”: planta de acasă sau, fără ea, plantatul */
  onPlant: () => void;
  /** Închide intro-ul: din ✕ sau „Aleg mai târziu” */
  onExit: () => void;
  /** Are deja o plantă acasă */
  planted?: boolean;
  /** A terminat deja măcar o lecție */
  learning?: boolean;
  /** Oprește animația la o secundă anume, pentru potrivit cadrele */
  still?: number;
}) {
  const clock = useRef<IntroClock>({ time: still ?? (calm() ? INTRO_END : -WARMUP_S) });
  const badge = useRef<HTMLSpanElement>(null);
  const day = useRef(1);
  const [frame, setFrame] = useState(0);
  const [ended, setEnded] = useState(false);
  /** A sărit peste: întrebarea apare imediat, chiar dacă grădina încă se încarcă */
  const [skipped, setSkipped] = useState(false);
  const asking = ended || skipped;
  const question = planted || learning ? "Ce vrei să faci acum?" : "Cum vrei să începi?";

  // Scris direct în pagină, ca numărătoarea zilelor să nu redeseneze toată scena
  const showDay = useCallback((d: number) => {
    day.current = d;
    if (badge.current) badge.current.textContent = `Ziua ${d}`;
  }, []);
  const mountBadge = useCallback((el: HTMLSpanElement | null) => {
    badge.current = el;
    if (el) el.textContent = `Ziua ${day.current}`;
  }, []);
  const seek = (time: number) => {
    clock.current.time = time;
    setSkipped(false);
  };
  const skip = () => {
    seek(INTRO_END);
    setSkipped(true);
  };

  return (
    <CircuitEditorFrame fullscreen onExitFullscreen={onExit}>
      <SceneShell
        nav={{
          stepIndex: frame,
          stepCount: INTRO_FRAMES.length,
          canOpen: () => true,
          onOpenStep: (i) => seek(INTRO_FRAMES[i].start),
          onExit,
        }}
        badge={frame < 2 && <span ref={mountBadge} />}
        phase="intro"
        stage={() => (
          <Suspense fallback={<p className="scene-lesson-loading">Se pregătește grădina…</p>}>
            <SceneCanvas shadows="percentage" camera={{ fov: 46, near: 0.03, far: 60 }}>
              <Suspense fallback={null}>
                <IntroScene clock={clock} free={ended} running={still === undefined} onFrame={setFrame} onDay={showDay} onEnd={setEnded} />
              </Suspense>
            </SceneCanvas>
          </Suspense>
        )}
        top={
          asking ? (
            <SceneBubble key="question" question>
              <strong>{question}</strong>
            </SceneBubble>
          ) : (
            <SceneBubble key="story">
              {INTRO_FRAMES[frame].text.map((line) => (
                <span key={line} style={{ display: "block", textWrap: "balance" }}>
                  {line}
                </span>
              ))}
            </SceneBubble>
          )
        }
        bottom={
          asking ? (
            <div className="scene-replies is-compact" role="group" aria-label={question}>
              <button type="button" className="scene-reply" onClick={onPlant}>
                {planted ? "Merg la fasolea mea" : "Plantez o fasole acum"}
              </button>
              <button type="button" className="scene-reply" onClick={onStart}>
                {learning ? "Continui lecțiile" : "Învăț întâi despre ea"}
              </button>
              <div className="scene-row">
                <button type="button" className="scene-quiet" onClick={() => seek(0)}>
                  Vezi din nou
                </button>
                <button type="button" className="scene-quiet" onClick={onExit}>
                  Aleg mai târziu
                </button>
              </div>
            </div>
          ) : (
            <div className="scene-row">
              <button type="button" className="scene-quiet" style={{ marginLeft: "auto" }} onClick={skip}>
                Sari peste
              </button>
            </div>
          )
        }
      />
    </CircuitEditorFrame>
  );
}
