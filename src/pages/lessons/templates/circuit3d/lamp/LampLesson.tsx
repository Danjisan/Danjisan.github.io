import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { XP_BY_DIFFICULTY } from "../../../../../content/circuits/chapters/types";
import CircuitEditorFrame from "../../circuit/components/CircuitEditorFrame";
import type { MiniLessonPlayerProps } from "../../circuit/components/MiniLessonPlayer";
import SceneBubble from "../../garden/lessons/scene/SceneBubble";
import SceneIcon from "../../garden/lessons/scene/SceneIcon";
import SceneNext from "../../garden/lessons/scene/SceneNext";
import SceneShell from "../../garden/lessons/scene/SceneShell";
import { terminalAt } from "../layout";
import { STEPS_3D } from "../lessonSteps";
import { useTableView } from "../useTableView";
import { START_VIEW } from "../view";
import LampStage, { type LampPlace, type PulledWire } from "./LampStage";
import { BYPASS, GAP_OBJECTS, conducts, runLamp, type GapObject } from "./lampCircuit";

/**
 * Lecția „Întrerupătorul”: faci unul din ce ai pe masă, apoi repari lampa Anei, care nu se mai stinge.
 */

type Phase = "gap" | "night" | "search" | "fixed" | "stars" | "knob" | "camp";

/** Pasul lecției și locul, pentru fiecare moment */
const AT: Record<Phase, { step: number; place: LampPlace }> = {
  gap: { step: 0, place: "gap" },
  night: { step: 1, place: "tent" },
  search: { step: 1, place: "circuit" },
  fixed: { step: 1, place: "circuit" },
  stars: { step: 2, place: "tent" },
  knob: { step: 2, place: "tent" },
  camp: { step: 3, place: "camp" },
};
const STEPS = STEPS_3D["c1-intrerupator"];
const FIRST: Phase[] = ["gap", "night", "stars", "camp"];
/** Cât ține trecerea prin întuneric dintr-un loc în altul */
const CURTAIN_MS = 500;
/** Sub atât, lumina e destul de mică încât să se vadă stelele */
const DIM = 0.5;

type Note = "ask" | "good" | "hint" | "found";
const NOTES: Record<Note, ReactNode> = {
  ask: <>Întrerupătorul e deschis, dar electronii tot trec. <strong>Pe unde? Atinge firul vinovat.</strong></>,
  good: <>Firul ăsta e la locul lui. <strong>Caută unul care ocolește întrerupătorul.</strong></>,
  hint: <>Pornește de la + al bateriei. <strong>Ce fir ajunge la LED fără să treacă prin întrerupător?</strong></>,
  found: <>Ăsta e! Ocolește întrerupătorul. <strong>Trage-i un clește de la locul lui.</strong></>,
};

/** Unde ajunge cleștele, dacă firul e scos cu o atingere */
const beside = (): PulledWire => ({ end: "to", at: terminalAt(BYPASS.to).position.clone().set(0.1, 0.12, -0.9) });

export default function LampLesson({ lesson, alreadyDone, onFinish, onExit, onNext }: MiniLessonPlayerProps) {
  // Starea de la deschidere: după `onFinish` lecția apare ca terminată, dar XP-ul l-a câștigat acum.
  const [doneBefore] = useState(alreadyDone);
  const [phase, setPhase] = useState<Phase>("gap");
  const [solved, setSolved] = useState(alreadyDone ? STEPS : 0);
  const [curtain, setCurtain] = useState(false);
  const [object, setObject] = useState<GapObject | null>(null);
  /** A pus ceva din metal, apoi l-a ridicat: a închis și a deschis circuitul */
  const [made, setMade] = useState(false);
  const [on, setOn] = useState(true);
  /** A încercat întrerupătorul în momentul ăsta */
  const [tried, setTried] = useState(false);
  const [note, setNote] = useState<Note>("ask");
  const [pulled, setPulled] = useState<PulledWire | null>(null);
  const [amount, setAmount] = useState(1);
  const [dimmed, setDimmed] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const table = useTableView();

  const { step, place } = AT[phase];
  const broken = step === 1 && !pulled;
  const lit = runLamp(on, broken).ledCurrent > 0;

  /* ── Trecerile ── */
  const enter = (next: Phase) => {
    setPhase(next);
    setTried(false);
    if (AT[next].place !== place) table.goTo(START_VIEW, 1);
    if (next === "gap") {
      setObject(null);
      setMade(false);
    }
    if (next === "night" || next === "search") {
      setPulled(null);
      setNote("ask");
    }
    if (next === "night" || next === "stars") setAmount(1);
    if (next === "knob") setDimmed(false);
    if (next !== "fixed") setOn(next !== "search");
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
  const put = (id: GapObject) => {
    const next = object === id ? null : id;
    if (conducts(object) && !conducts(next)) setMade(true);
    setObject(next);
  };
  const flip = () => {
    setOn(!on);
    setTried(true);
  };
  const pull = (wire: PulledWire) => {
    setPulled(wire);
    setTried(false);
    setPhase("fixed");
  };
  const tapWire = (id: string) => {
    if (id !== BYPASS.id) {
      if (note !== "found") setNote("good");
    } else if (note === "found") pull(beside());
    else setNote("found");
  };
  const turn = (next: number) => {
    setAmount(next);
    if (on && next < DIM) setDimmed(true);
  };

  const gapText = (): ReactNode => {
    if (!object) {
      return made
        ? <>Ai făcut un întrerupător! <strong>Cu metalul pus, circuitul e închis. Ridicat, e deschis.</strong></>
        : <>Între pioneze e un gol, deci drumul e întrerupt. <strong>Atinge un obiect, ca să-l pui peste gol.</strong></>;
    }
    const { name } = GAP_OBJECTS[object];
    if (made && !conducts(object)) {
      return <>{name} nu lasă curentul să treacă: circuitul e deschis. <strong>Cu metal, e închis. Ai făcut un întrerupător!</strong></>;
    }
    return conducts(object)
      ? <>{name} e din metal: curentul trece prin ea. <strong>Atinge-o iar, ca să o ridici.</strong></>
      : <>{name} e din cauciuc, iar prin cauciuc curentul nu trece. <strong>Încearcă altceva.</strong></>;
  };
  const knobText = (): ReactNode => {
    if (!on) return <>Ai stins lampa. <strong>Aprinde-o, apoi rotește butonul rotund.</strong></>;
    return dimmed
      ? <>Puțină lumină, și stelele tot se văd! <strong>Cum face butonul asta? Aflăm la lanterna lui Andrei, peste două lecții.</strong></>
      : <>Lampa are și un buton rotund. <strong>Rotește&#8209;l încet spre stânga.</strong></>;
  };
  const TEXT: Record<Phase, ReactNode> = {
    gap: gapText(),
    night: tried
      ? <>Ai apăsat, dar lampa tot luminează. <strong>Hai să vedem circuitul ei.</strong></>
      : <>Ana vrea să vadă stelele, dar lampa ei luminează prea tare. <strong>Stinge-o din întrerupător.</strong></>,
    search: note === "ask" && on ? <>Acum e închis, dar LED-ul lumina și înainte. <strong>Pe unde ocolesc electronii? Atinge firul.</strong></> : NOTES[note],
    fixed: tried
      ? <>Merge! Închis, lampa se aprinde. Deschis, se stinge. <strong>Tot curentul trece acum prin întrerupător.</strong></>
      : <>Firul nu mai ocolește nimic. <strong>Încearcă acum întrerupătorul.</strong></>,
    stars: on
      ? <>Lampa e la loc, în cort. <strong>Stinge-o și uită-te afară.</strong></>
      : <>Uite stelele! <strong>Ana le vede acum din cort.</strong></>,
    knob: knobText(),
    camp: <><strong>Ai terminat „{lesson.title}”!</strong> Întrerupătorul deschide și închide drumul, dacă nu-l ocolește nimic. Acum e lumină și în cortul Anei.</>,
  };

  return createPortal(
    <CircuitEditorFrame fullscreen onExitFullscreen={onExit}>
      <SceneShell
        nav={{ stepIndex: step, stepCount: STEPS, canOpen: (i) => i <= solved, onOpenStep: open, onExit }}
        phase={phase}
        stage={(insets) => (
          <>
            <LampStage
              camera={table}
              insets={insets}
              place={place}
              object={object}
              on={on}
              lit={lit}
              amount={amount}
              pulled={pulled}
              marked={note === "found"}
              guide={phase === "knob" ? (on ? "knob" : "switch") : phase === "search" ? null : "switch"}
              onObject={put}
              onSwitch={flip}
              onKnob={phase === "knob" ? turn : undefined}
              onPull={pull}
              onTapWire={tapWire}
            />
            <div className="c3d-curtain" data-down={curtain} />
          </>
        )}
        tools={
          table.turned && (place === "gap" || place === "circuit") && (
            <button type="button" className="scene-tool" aria-label="Îndreaptă vederea" onClick={table.straighten}>
              <SceneIcon name="all" />
            </button>
          )
        }
        top={<SceneBubble>{TEXT[phase]}</SceneBubble>}
        bottom={
          <>
            {phase === "gap" && made && <SceneNext onClick={() => open(1)} />}
            {phase === "night" && tried && <SceneNext label="Vezi circuitul" onClick={() => travel("search")} />}
            {phase === "search" && note !== "found" && (
              <div className="scene-row">
                <button type="button" className="scene-quiet" onClick={() => setNote(note === "hint" ? "found" : "hint")}>Dă-mi un indiciu</button>
              </div>
            )}
            {phase === "fixed" && tried && <SceneNext label="Pune lampa la loc" onClick={() => open(2)} />}
            {phase === "stars" && !on && <SceneNext onClick={() => enter("knob")} />}
            {phase === "knob" && dimmed && <SceneNext onClick={() => open(STEPS)} />}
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
