import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { XP_BY_DIFFICULTY } from "../../../../../content/circuits/chapters/types";
import CircuitEditorFrame from "../../circuit/components/CircuitEditorFrame";
import type { MiniLessonPlayerProps } from "../../circuit/components/MiniLessonPlayer";
import SceneAnswer from "../../garden/lessons/scene/SceneAnswer";
import SceneBubble from "../../garden/lessons/scene/SceneBubble";
import SceneIcon from "../../garden/lessons/scene/SceneIcon";
import SceneNext from "../../garden/lessons/scene/SceneNext";
import SceneShell from "../../garden/lessons/scene/SceneShell";
import { STEPS_3D } from "../lessonSteps";
import { useTableView } from "../useTableView";
import { START_VIEW } from "../view";
import BikeStage, { type BikePlace } from "./BikeStage";

/**
 * Lecția „LED-ul are sens”: iei LED-ul în mână, îl pui invers ca să vezi ce face, apoi repari farul lui Mihai.
 */

type Phase = "meet" | "ask" | "try" | "night" | "fix" | "ride" | "camp";

/** Pasul lecției și locul, pentru fiecare moment */
const AT: Record<Phase, { step: number; place: BikePlace }> = {
  meet: { step: 0, place: "circuit" },
  ask: { step: 1, place: "circuit" },
  try: { step: 1, place: "circuit" },
  night: { step: 2, place: "road" },
  fix: { step: 2, place: "circuit" },
  ride: { step: 2, place: "road" },
  camp: { step: 3, place: "camp" },
};
const STEPS = STEPS_3D["c1-led-sens"];
const FIRST: Phase[] = ["meet", "ask", "night", "camp"];
/** Cât ține trecerea prin întuneric dintr-un loc în altul */
const CURTAIN_MS = 500;
const OPTIONS = [
  { text: "Luminează la fel.", correct: false },
  { text: "Nu se aprinde.", correct: true },
  { text: "Luminează mai slab.", correct: false },
];

export default function BikeLesson({ lesson, alreadyDone, onFinish, onExit, onNext }: MiniLessonPlayerProps) {
  // Starea de la deschidere: după `onFinish` lecția apare ca terminată, dar XP-ul l-a câștigat acum.
  const [doneBefore] = useState(alreadyDone);
  const [phase, setPhase] = useState<Phase>("meet");
  const [solved, setSolved] = useState(alreadyDone ? STEPS : 0);
  const [curtain, setCurtain] = useState(false);
  const [held, setHeld] = useState(false);
  const [reversed, setReversed] = useState(false);
  /** L-a întors cel puțin o dată în mână */
  const [turned, setTurned] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  /** A văzut ce face LED-ul pus invers */
  const [seen, setSeen] = useState(false);
  /** Butonul farului */
  const [on, setOn] = useState(false);
  const [tried, setTried] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const table = useTableView();
  const { step, place } = AT[phase];

  /* ── Trecerile ── */
  const enter = (next: Phase) => {
    setPhase(next);
    setTried(false);
    setOn(false);
    setHeld(next === "ask" || next === "try");
    if (AT[next].place !== place) table.goTo(START_VIEW, 1);
    if (next === "meet") {
      setReversed(false);
      setTurned(false);
    }
    if (next === "ask") {
      setReversed(true);
      setChosen(null);
      setSeen(false);
    }
    if (next === "night") setReversed(true);
  };
  /** Dintr-un loc în altul se trece prin întuneric. */
  const travel = (next: Phase) => {
    clearTimeout(timer.current);
    if (AT[next].place === place) {
      setCurtain(false);
      enter(next);
      return;
    }
    setCurtain(true);
    timer.current = window.setTimeout(() => {
      enter(next);
      setCurtain(false);
    }, CURTAIN_MS);
  };
  const open = (next: number) => {
    setSolved((prev) => Math.max(prev, next));
    if (next === STEPS) onFinish();
    travel(FIRST[next]);
  };

  /* ── Ce atinge elevul ── */
  const put = () => {
    // Cât nu a ales un răspuns, LED-ul rămâne în mână.
    if (phase === "ask") return;
    setHeld(false);
    if (phase === "try" && reversed) setSeen(true);
  };
  const turn = (next: boolean) => {
    if (next !== reversed) setTurned(true);
    setReversed(next);
  };
  const press = () => {
    setOn(!on);
    setTried(true);
  };

  const TEXT: Record<Phase, ReactNode> = {
    meet: held
      ? turned
        ? <>Piciorul lung e +, cel scurt e −. <strong>Așa știi mereu cum să-l pui.</strong></>
        : <>Are două picioare: cel lung e +, cel scurt e −. <strong>Întoarce-l cu degetul.</strong></>
      : reversed
        ? <>Așa nu mai luminează. <strong>Vedem imediat de ce.</strong></>
        : <>LED-ul luminează. <strong>Atinge-l, ca să-l iei în mână.</strong></>,
    ask: <>Acum + al LED-ului ajunge spre − al bateriei. <strong>Dacă îl pui așa, ce face?</strong></>,
    try: held
      ? reversed
        ? <>Hai să vedem. <strong>Trage LED-ul în sus, la locul lui.</strong></>
        : <>Acum + e spre +. <strong>Întoarce-l, ca să-l pui invers.</strong></>
      : reversed
        ? <>Electronii stau pe loc, în tot circuitul. <strong>LED-ul lasă curentul să treacă într-un singur sens.</strong></>
        : <>Pus bine, luminează. <strong>{seen ? "Întoarce-l de câte ori vrei." : "Ia-l iar în mână și pune-l invers."}</strong></>,
    night: tried
      ? <>Ai apăsat, dar farul nu se aprinde, deși bateria e nouă. <strong>Hai să vedem circuitul lui.</strong></>
      : <>Mihai vine spre tabără pe întuneric. <strong>Aprinde-i farul: apasă butonul de pe el.</strong></>,
    fix: held
      ? reversed
        ? <>Piciorul lung trebuie să ajungă spre + al bateriei. <strong>Întoarce LED-ul.</strong></>
        : <>Acum + e spre +. <strong>Trage LED-ul în sus, la locul lui.</strong></>
      : reversed
        ? <>Toate firele sunt legate. <strong>Uită-te la + și −. Ce e pus invers? Atinge-l.</strong></>
        : <>Curentul trece și LED-ul luminează. <strong>Ai reparat farul!</strong></>,
    ride: on
      ? <>Acum se vede drumul. <strong>Era un arici în față!</strong></>
      : <>Farul e la loc, pe bicicletă. <strong>Apasă butonul.</strong></>,
    camp: <><strong>Ai terminat „{lesson.title}”!</strong> Piciorul lung merge spre + al bateriei. Mihai a ajuns, iar acum toate corturile sunt luminate.</>,
  };

  return createPortal(
    <CircuitEditorFrame fullscreen onExitFullscreen={onExit}>
      <SceneShell
        nav={{ stepIndex: step, stepCount: STEPS, canOpen: (i) => i <= solved, onOpenStep: open, onExit }}
        phase={phase}
        stage={(insets) => (
          <>
            <BikeStage
              camera={table}
              insets={insets}
              place={place}
              on={place === "circuit" || on}
              reversed={reversed}
              held={held}
              guide={place === "road" ? !on || phase === "night" : phase === "meet" || (phase === "try" && !seen)}
              onPress={press}
              onHold={() => setHeld(true)}
              onPlace={put}
              onTurn={turn}
            />
            <div className="c3d-curtain" data-down={curtain} />
          </>
        )}
        tools={
          table.turned && place === "circuit" && !held && (
            <button type="button" className="scene-tool" aria-label="Îndreaptă vederea" onClick={table.straighten}>
              <SceneIcon name="all" />
            </button>
          )
        }
        top={<SceneBubble>{TEXT[phase]}</SceneBubble>}
        bottom={
          <>
            {phase === "ask" && (
              <div className="scene-replies" role="group" aria-label="Răspunsuri">
                {OPTIONS.map((o, i) => (
                  <button
                    key={o.text}
                    type="button"
                    className="scene-reply"
                    onClick={() => {
                      setChosen(i);
                      setPhase("try");
                    }}
                  >
                    {o.text}
                  </button>
                ))}
              </div>
            )}
            {held && (phase === "try" || phase === "fix") && (
              <div className="scene-row">
                <button type="button" className="scene-quiet" onClick={put}>Pune-l la loc</button>
              </div>
            )}
            {phase === "meet" && turned && <SceneNext onClick={() => open(1)} />}
            {phase === "try" && !held && seen && reversed && chosen !== null && <SceneAnswer text={OPTIONS[chosen].text} correct={OPTIONS[chosen].correct} />}
            {phase === "try" && !held && seen && <SceneNext onClick={() => open(2)} />}
            {phase === "night" && tried && <SceneNext label="Vezi circuitul" onClick={() => travel("fix")} />}
            {phase === "fix" && !held && !reversed && <SceneNext label="Înapoi la bicicletă" onClick={() => travel("ride")} />}
            {phase === "ride" && tried && <SceneNext onClick={() => open(STEPS)} />}
            {phase === "camp" && (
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
