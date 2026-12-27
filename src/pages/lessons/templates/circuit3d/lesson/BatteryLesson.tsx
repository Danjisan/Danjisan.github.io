import { useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { XP_BY_DIFFICULTY } from "../../../../../content/circuits/chapters/types";
import CircuitEditorFrame from "../../circuit/components/CircuitEditorFrame";
import type { MiniLessonPlayerProps } from "../../circuit/components/MiniLessonPlayer";
import type { CircuitEdge, CircuitTerminalRef } from "../../circuit/types";
import SceneAnswer from "../../garden/lessons/scene/SceneAnswer";
import SceneBubble from "../../garden/lessons/scene/SceneBubble";
import SceneIcon from "../../garden/lessons/scene/SceneIcon";
import SceneNext from "../../garden/lessons/scene/SceneNext";
import SceneReplies from "../../garden/lessons/scene/SceneReplies";
import SceneShell from "../../garden/lessons/scene/SceneShell";
import { STEPS_3D } from "../lessonSteps";
import { useTableView } from "../useTableView";
import { START_VIEW } from "../view";
import LessonStage from "./LessonStage";
import { BATTERY_VIEW, FIXED_WIRES, LAST_WIRE, runLesson } from "./lessonBoard";

/**
 * Lecția „Ce face bateria” în 3D, în cadrul lecțiilor de la fasole. O deschide LessonPlayer, în locul celei 2D.
 */

const STEPS = STEPS_3D["c1-bateria"];
const FULL = [...FIXED_WIRES, LAST_WIRE];
const FREE_ENDS = [LAST_WIRE.from, LAST_WIRE.to];
const NO_ENDS: CircuitTerminalRef[] = [];
const OPTIONS = [
  { text: "Da, restul firelor sunt legate.", correct: false },
  { text: "Nu, drumul nu e complet.", correct: true },
];
const MY_WIRE = "w3";
const EVENING_VIEW = { ...START_VIEW, elevation: START_VIEW.elevation * 0.8 };

/** Primul pas: bateria singură, în mână, apoi în circuit */
type Meet = "table" | "hand" | "circuit";

export default function BatteryLesson({ lesson, alreadyDone, onFinish, onExit, onNext }: MiniLessonPlayerProps) {
  // Starea de la deschidere: după `onFinish` lecția apare ca terminată, dar XP-ul l-a câștigat acum.
  const [doneBefore] = useState(alreadyDone);
  const [step, setStep] = useState(0);
  const [solved, setSolved] = useState(alreadyDone ? STEPS : 0);
  const [meet, setMeet] = useState<Meet>("table");
  const [aside, setAside] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const [mine, setMine] = useState<CircuitEdge | null>(null);
  const [pending, setPending] = useState<CircuitTerminalRef | null>(null);
  /** A legat firul în loc să răspundă la întrebare */
  const [ahead, setAhead] = useState(false);
  const table = useTableView(BATTERY_VIEW);
  const { goTo } = table;

  const alone = step === 0 && meet !== "circuit";
  const held = step === 0 && meet === "hand";
  const ended = step === STEPS;
  const edges = useMemo(
    () => (step === 0 || ended ? FULL : step === 2 && mine ? [...FIXED_WIRES, mine] : FIXED_WIRES),
    [step, ended, mine],
  );
  const run = useMemo(() => runLesson(edges), [edges]);
  const works = step === 2 && run.lit;
  const asking = step === 1 && chosen === null;

  const open = (next: number) => {
    if (next === STEPS) onFinish();
    setSolved((prev) => Math.max(prev, next));
    setStep(next);
    setMeet("table");
    setAside(false);
    setChosen(null);
    setMine(null);
    setPending(null);
    setAhead(false);
    goTo(next === 0 ? BATTERY_VIEW : next === STEPS ? EVENING_VIEW : START_VIEW, 700);
  };
  const place = () => {
    setMeet("circuit");
    goTo(START_VIEW, 700);
  };
  const connect = (from: CircuitTerminalRef, to: CircuitTerminalRef) => {
    // Un singur fir de pus: cel nou îl înlocuiește pe cel care n-a mers.
    setMine({ id: MY_WIRE, from: { nodeId: from.nodeId, terminal: from.terminal }, to: { nodeId: to.nodeId, terminal: to.terminal } });
    setPending(null);
    if (step === 1) {
      // N-a așteptat pasul următor: firul lui îl duce direct acolo.
      setAhead(asking);
      setSolved((prev) => Math.max(prev, 2));
      setStep(2);
    }
  };
  const take = () => {
    if (meet !== "table") return;
    goTo(BATTERY_VIEW, 450);
    setMeet("hand");
  };

  const MEET: Record<Meet, ReactNode> = {
    table: <>Asta e o baterie de 9 V. <strong>Atinge bateria ca să o iei în mână.</strong></>,
    hand: <>Are două borne, + și −. Prin fereastra făcută de noi vezi 6 celule de 1,5 V: împreună dau 9 V. <strong>Rotește-o cu degetul.</strong></>,
    circuit: <>Bateria împinge electronii prin fire: pleacă din borna − și se întorc în borna +. <strong>Curg doar dacă drumul e complet.</strong></>,
  };
  const text = (): ReactNode => {
    if (ended) return <><strong>Ai terminat „{lesson.title}”!</strong> Electronii curg doar pe un drum complet, de la − la +. Ăsta e un circuit închis.</>;
    if (step === 0) {
      return aside
        ? <>La școală, sensul curentului e de la + la −. Regula s-a stabilit înainte să se știe de electroni. <strong>Ei merg, de fapt, invers.</strong></>
        : MEET[meet];
    }
    if (step === 1) {
      return chosen === null
        ? <>Lipsește firul dintre LED și baterie. <strong>Se aprinde LED-ul?</strong></>
        : <><strong>{OPTIONS[chosen].correct ? "Exact!" : "Nu chiar."}</strong> Electronii nu au pe unde să ajungă de la − la LED, așa că nu pornesc deloc. <strong>Nici prin firele legate nu curge nimic.</strong></>;
    }
    if (works && ahead) return <><strong>Așa e, circuitul nu era închis!</strong> Curentul nu avea pe unde să treacă. Acum l-ai închis tu, iar <strong>LED-ul luminează.</strong></>;
    if (works) return <>LED-ul luminează: drumul e complet. <strong>Electronii curg în același timp prin toate firele.</strong></>;
    if (run.short) return <>Scurtcircuit: firul tău leagă + direct la −, pe lângă rezistor și LED. <strong>O baterie adevărată s-ar încinge. Scoate firul.</strong></>;
    if (mine) return <>LED-ul tot nu se aprinde: curentul nu are drum prin el. <strong>Ce capăt a rămas fără fir?</strong></>;
    if (pending) return <>Bine. <strong>Acum atinge capătul celălalt.</strong></>;
    return <>Acum repară tu. <strong>Trage un fir între cele două capete rămase libere.</strong></>;
  };

  return createPortal(
    <CircuitEditorFrame fullscreen onExitFullscreen={onExit}>
      <SceneShell
        nav={{ stepIndex: step, stepCount: STEPS, canOpen: (i) => i <= solved, onOpenStep: open, onExit }}
        phase={`${step}${step === 0 ? meet : ""}`}
        stage={(insets) => (
          <LessonStage
            camera={table}
            insets={insets}
            alone={alone}
            held={held}
            evening={ended}
            edges={edges}
            run={run}
            wiring={step === 1 || (step === 2 && !works)}
            marked={step === 1 && chosen !== null ? FREE_ENDS : NO_ENDS}
            pending={pending}
            onPending={setPending}
            onConnect={connect}
            onRemove={() => setMine(null)}
            onTapBattery={take}
          />
        )}
        tools={
          table.turned && !held && !ended && (
            <button type="button" className="scene-tool" aria-label="Îndreaptă vederea" onClick={table.straighten}>
              <SceneIcon name="all" />
            </button>
          )
        }
        top={<SceneBubble question={asking}>{text()}</SceneBubble>}
        bottom={
          <>
            {step === 0 && meet === "table" && <SceneNext label="Ia-o în mână" onClick={take} />}
            {held && <SceneNext label="Pune-o în circuit" onClick={place} />}
            {step === 0 && meet === "circuit" && (
              <div className="scene-row">
                <button type="button" className="scene-quiet" aria-pressed={aside} onClick={() => setAside(!aside)}>
                  {aside ? "Înapoi la baterie" : "Știai că?"}
                </button>
                <SceneNext onClick={() => open(1)} />
              </div>
            )}
            {asking && <SceneReplies options={OPTIONS} onChoose={setChosen} />}
            {step === 1 && chosen !== null && (
              <>
                <SceneAnswer text={OPTIONS[chosen].text} correct={OPTIONS[chosen].correct} />
                <SceneNext label="Repară" onClick={() => open(2)} />
              </>
            )}
            {step === 2 && mine && !works && (
              <div className="scene-row">
                <button type="button" className="scene-quiet" onClick={() => setMine(null)}>Scoate firul</button>
              </div>
            )}
            {works && <SceneNext onClick={() => open(STEPS)} />}
            {ended && (
              <>
                <div className="scene-award">
                  {doneBefore ? <span>Ai primit deja XP-ul pentru asta.</span> : <strong>+{XP_BY_DIFFICULTY[lesson.difficulty]} XP</strong>}
                </div>
                <div className="scene-row">
                  <button type="button" className="scene-quiet" onClick={onExit}>Înapoi la capitol</button>
                  {onNext && <SceneNext label="Următoarea" onClick={onNext} />}
                </div>
              </>
            )}
          </>
        }
      />
    </CircuitEditorFrame>,
    document.body,
  );
}
