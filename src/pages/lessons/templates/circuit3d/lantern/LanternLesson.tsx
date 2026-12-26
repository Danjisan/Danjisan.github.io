import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MathUtils, type Vector3 } from "three";
import { XP_BY_DIFFICULTY } from "../../../../../content/circuits/chapters/types";
import CircuitEditorFrame from "../../circuit/components/CircuitEditorFrame";
import type { MiniLessonPlayerProps } from "../../circuit/components/MiniLessonPlayer";
import type { CircuitTerminalRef } from "../../circuit/types";
import SceneAnswer from "../../garden/lessons/scene/SceneAnswer";
import SceneBubble from "../../garden/lessons/scene/SceneBubble";
import SceneIcon from "../../garden/lessons/scene/SceneIcon";
import SceneNext from "../../garden/lessons/scene/SceneNext";
import SceneShell from "../../garden/lessons/scene/SceneShell";
import { terminalKey } from "../layout";
import { STEPS_3D } from "../lessonSteps";
import { useTableView } from "../useTableView";
import { START_VIEW, type View } from "../view";
import { clipsOn } from "../wires";
import type { LanternStep } from "./Lantern3D";
import LanternStage from "./LanternStage";
import { CUT_CALLOUTS, GAP_AT, LANTERN_WIRES, LOOSE_AT, RED_FROM, TABLE_CALLOUTS, besideHome, restingAt, type Callout } from "./lanternLayout";
import { BROKEN, pullOff, tryClip, type Attempt, type LooseWire } from "./repair";

/**
 * Lecția „Circuit închis, circuit deschis”: repari lanterna lui Andrei, apoi îi scoți tu un fir, ca să vezi ce se oprește.
 */

type Phase = "closed" | "cut" | "table" | "search" | "fixed" | "ask" | "pull" | "back" | "test" | "lit" | "camp";

/** Pasul lecției și unde stau piesele, pentru fiecare moment */
const AT: Record<Phase, { step: number; place: LanternStep }> = {
  closed: { step: 0, place: 0 },
  cut: { step: 0, place: 1 },
  table: { step: 0, place: 2 },
  search: { step: 0, place: 2 },
  fixed: { step: 0, place: 2 },
  ask: { step: 1, place: 2 },
  pull: { step: 1, place: 2 },
  back: { step: 2, place: 0 },
  test: { step: 2, place: 0 },
  lit: { step: 2, place: 0 },
  camp: { step: 3, place: 0 },
};
const STEPS = STEPS_3D["c1-inchis-deschis"];
const FIRST: Phase[] = ["closed", "ask", "back", "camp"];
const EVENING_VIEW: View = { azimuth: MathUtils.degToRad(13), elevation: MathUtils.degToRad(28), zoom: 1.16, x: 0.1, z: -1.7 };
/** Cât ține trecerea prin întuneric spre tabără */
const CURTAIN_MS = 500;
const NO_CALLOUTS: Callout[] = [];

/** Firul despre care întrebăm: dintre rezistor și LED, departe de baterii */
const ASKED_WIRE = "w1";
const OPTIONS = [
  { text: "Rămâne aprins.", correct: false },
  { text: "Se stinge de tot.", correct: true },
  { text: "Luminează mai slab.", correct: false },
];

/** Ce răspunde bula când atingi ceva în timp ce cauți */
type Note = "ask" | "joined" | "hint" | "found" | Exclude<Attempt, "works">;
const WRONG: Record<Exclude<Attempt, "works">, ReactNode> = {
  short: <>Acolo ar fi scurtcircuit: <strong>curentul ar ocoli LED-ul și rezistorul.</strong></>,
  burns: <>Acolo curentul ar ocoli rezistorul, <strong>iar LED-ul s-ar arde.</strong></>,
  dead: <>Nici așa nu e complet drumul. <strong>Încearcă alt capăt.</strong></>,
  bypass: <>S-ar aprinde, dar curentul ar ocoli butonul: <strong>n-ai mai putea s-o stingi.</strong></>,
};
const NOTES: Record<Note, ReactNode> = {
  ...WRONG,
  ask: <>Acum au locul lor fire cu clești. <strong>Unde se întrerupe drumul? Atinge locul.</strong></>,
  joined: <>Aici e legat. <strong>Urmărește drumul mai departe.</strong></>,
  hint: <>Pornește de la baterii și mergi din piesă în piesă. <strong>Unde nu mai ai pe ce merge?</strong></>,
  found: <>Aici e! <strong>Trage cleștele roșu la capătul liber al rezistorului.</strong></>,
};

const same = (a: CircuitTerminalRef, b: CircuitTerminalRef) => terminalKey(a) === terminalKey(b);

export default function LanternLesson({ lesson, alreadyDone, onFinish, onExit, onNext }: MiniLessonPlayerProps) {
  // Starea de la deschidere: după `onFinish` lecția apare ca terminată, dar XP-ul l-a câștigat acum.
  const [doneBefore] = useState(alreadyDone);
  const [phase, setPhase] = useState<Phase>("closed");
  const [solved, setSolved] = useState(alreadyDone ? STEPS : 0);
  /** Unde au ajuns piesele; null cât sunt pe drum */
  const [settled, setSettled] = useState<LanternStep | null>(null);
  const [pressed, setPressed] = useState(false);
  const [tried, setTried] = useState(false);
  const [note, setNote] = useState<Note>("ask");
  const [found, setFound] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const [loose, setLoose] = useState<LooseWire | null>(BROKEN);
  const [free, setFree] = useState<Vector3>(LOOSE_AT);
  /** La pasul 2: a scos un fir, apoi l-a pus la loc */
  const [pulled, setPulled] = useState(false);
  const [closedAgain, setClosedAgain] = useState(false);
  const [wrong, setWrong] = useState<Exclude<Attempt, "works"> | null>(null);
  const [curtain, setCurtain] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const table = useTableView();
  const { goTo } = table;

  const { step, place } = AT[phase];
  const still = settled === place;
  const searching = phase === "search";
  const pulling = phase === "pull";
  const clips = still && ["search", "fixed", "ask", "pull"].includes(phase);

  /* ── Trecerile ── */
  const enter = (wanted: Phase) => {
    const moves = phase === "camp" || wanted === "camp" || AT[wanted].place !== place;
    // Lanterna e deja la loc: nu mai are ce să se strângă.
    const next = wanted === "back" && !moves && still ? "test" : wanted;
    if (moves) setSettled(null);
    setPhase(next);
    goTo(next === "lit" ? EVENING_VIEW : START_VIEW, next === "lit" ? 1400 : 450);
    // Pe masă butonul e pornit, ca LED-ul să se aprindă în clipa reparației; îl oprim înainte de test.
    setPressed(["table", "search", "ask", "lit"].includes(next));
    if (AT[next].step === 0) {
      setNote("ask");
      setFound(false);
      setLoose(BROKEN);
      setFree(LOOSE_AT);
    } else {
      setLoose(null);
    }
    if (next === "closed") setTried(false);
    if (next === "ask") {
      setChosen(null);
      setPulled(false);
      setClosedAgain(false);
      setWrong(null);
    }
  };
  const open = (next: number) => {
    clearTimeout(timer.current);
    setSolved((prev) => Math.max(prev, next));
    if (next < STEPS) {
      setCurtain(false);
      enter(FIRST[next]);
      return;
    }
    onFinish();
    setCurtain(true);
    timer.current = window.setTimeout(() => {
      enter("camp");
      setCurtain(false);
    }, CURTAIN_MS);
  };
  const onSettled = useCallback((at: LanternStep) => {
    setSettled(at);
    if (at === 0) setPhase((prev) => (prev === "back" ? "test" : prev));
  }, []);
  const press = () => {
    if (phase === "test") return enter("lit");
    setTried(true);
    setPressed(!pressed);
  };

  /* ── Cleștii ── */
  const find = () => {
    setFound(true);
    setNote("found");
  };
  /** Prinde cleștele de un capăt: ține doar dacă lanterna chiar merge așa. */
  const clipTo = (wire: LooseWire, terminal: CircuitTerminalRef) => {
    const result = tryClip(wire, terminal);
    if (result === "works") {
      setLoose(null);
      if (searching) setPhase("fixed");
      else if (loose) setClosedAgain(true);
      setWrong(null);
      return;
    }
    if (searching) {
      setFound(true);
      setNote(result);
    } else {
      setWrong(result);
    }
  };
  const release = (wire: LooseWire, at: Vector3) => {
    setLoose(wire);
    setFree(at);
    setPulled(true);
    setWrong(null);
  };
  const drop = (wire: LooseWire, target: CircuitTerminalRef | null, at: Vector3) => {
    if (!target) {
      if (searching) setFree(restingAt(at));
      else release(wire, restingAt(at));
      return;
    }
    // Un fir scos și dus direct în alt loc rămâne desprins, iar bula spune de ce.
    if (!loose && !same(target, wire.home)) release(wire, besideHome(wire.home));
    clipTo(wire, target);
  };
  const tapTerminal = (terminal: CircuitTerminalRef) => {
    if (searching && !found) {
      if (same(terminal, GAP_AT)) find();
      else setNote("joined");
    } else if (loose) {
      // O atingere pe capăt prinde cleștele: la fel ca trasul, dar mai ușor.
      if (!same(terminal, searching ? RED_FROM : loose.fixed)) clipTo(loose, terminal);
    } else {
      const [clip] = clipsOn(LANTERN_WIRES, terminal);
      release(pullOff(clip.id, clip.end), besideHome(terminal));
    }
  };
  const tapWire = (id: string) => {
    if (searching) {
      if (id === BROKEN.id) find();
      else if (!found) setNote("joined");
    } else if (!loose) {
      const wire = pullOff(id, "to");
      release(wire, besideHome(wire.home));
    }
  };

  const callouts = useMemo(() => (!still ? NO_CALLOUTS : phase === "cut" ? CUT_CALLOUTS : phase === "table" ? TABLE_CALLOUTS : NO_CALLOUTS), [still, phase]);
  const canPress = still && ["closed", "test", "lit"].includes(phase);

  const pullText = (): ReactNode => {
    if (wrong && loose) return WRONG[wrong];
    if (loose) {
      return <>S-a stins, iar electronii s-au oprit peste tot, nu doar aici. Acum circuitul e deschis. <strong>Pune cleștele la loc.</strong></>;
    }
    if (closedAgain) return <>Drumul e iar complet: circuitul e închis. <strong>E la fel cu orice fir. Încearcă și altul, dacă vrei.</strong></>;
    return <>Hai să vedem. <strong>Trage un clește al firului de la locul lui.</strong></>;
  };
  const TEXT: Record<Phase, ReactNode> = {
    closed: tried
      ? <>Ai apăsat butonul și nu s-a aprins nimic. <strong>Hai să vedem ce e înăuntru.</strong></>
      : <>Se întunecă în tabără, iar lanterna lui Andrei nu se aprinde. <strong>Încearcă și tu butonul ei.</strong></>,
    cut: <>Asta e înăuntru. <strong>Scoate piesele, ca să vezi drumul curentului.</strong></>,
    table: <>Un arc și niște benzi de metal. <strong>În lanternă, ele țin loc de fire.</strong></>,
    search: NOTES[note],
    fixed: <>Drumul e complet și LED-ul luminează. <strong>Ai găsit ce era stricat!</strong></>,
    ask: <>Dacă scoți firul dintre rezistor și LED, departe de baterii, <strong>ce face LED-ul?</strong></>,
    pull: pullText(),
    back: <>Am oprit butonul, iar piesele intră la loc. <strong>Arcul și benzile iau din nou locul firelor.</strong></>,
    test: <>Lanterna e la loc. <strong>Acum testul: apasă butonul ei.</strong></>,
    lit: pressed
      ? <>Merge! <strong>Un singur contact desprins oprea tot.</strong></>
      : <>Ai stins-o. <strong>Butonul deschide circuitul, apoi îl închide la loc.</strong></>,
    camp: <><strong>Ai terminat „{lesson.title}”!</strong> Dacă drumul se întrerupe oriunde, curentul se oprește peste tot. În cortul lui Andrei e lumină.</>,
  };

  return createPortal(
    <CircuitEditorFrame fullscreen onExitFullscreen={onExit}>
      <SceneShell
        nav={{ stepIndex: step, stepCount: STEPS, canOpen: (i) => i <= solved, onOpenStep: open, onExit }}
        phase={phase}
        stage={(insets) => (
          <>
            <LanternStage
              camera={table}
              insets={insets}
              camp={phase === "camp"}
              step={place}
              pressed={pressed}
              repaired={!["closed", "cut", "table", "search"].includes(phase)}
              evening={phase === "lit"}
              clips={clips}
              wiring={clips && (searching || pulling)}
              loose={loose}
              free={free}
              marked={(searching && found) ? BROKEN.id : phase === "ask" || (pulling && !pulled) ? ASKED_WIRE : null}
              showHome={!searching || found}
              showAll={searching}
              callouts={callouts}
              onPress={canPress ? press : undefined}
              onSettled={onSettled}
              onDrop={drop}
              onTapTerminal={tapTerminal}
              onTapWire={tapWire}
            />
            <div className="c3d-curtain" data-down={curtain} />
          </>
        )}
        tools={
          table.turned && still && !["cut", "lit", "camp"].includes(phase) && (
            <button type="button" className="scene-tool" aria-label="Îndreaptă vederea" onClick={table.straighten}>
              <SceneIcon name="all" />
            </button>
          )
        }
        top={<SceneBubble>{TEXT[phase]}</SceneBubble>}
        bottom={
          <>
            {phase === "closed" && tried && <SceneNext label="Deschide lanterna" onClick={() => enter("cut")} />}
            {phase === "cut" && still && <SceneNext label="Scoate piesele" onClick={() => enter("table")} />}
            {phase === "table" && still && <SceneNext label="Caută problema" onClick={() => enter("search")} />}
            {searching && !found && (
              <div className="scene-row">
                <button type="button" className="scene-quiet" onClick={() => (note === "hint" ? find() : setNote("hint"))}>Dă-mi un indiciu</button>
              </div>
            )}
            {phase === "fixed" && <SceneNext onClick={() => open(1)} />}
            {phase === "ask" && still && (
              <div className="scene-replies" role="group" aria-label="Răspunsuri">
                {OPTIONS.map((o, i) => (
                  <button
                    key={o.text}
                    type="button"
                    className="scene-reply"
                    onClick={() => {
                      setChosen(i);
                      setPhase("pull");
                    }}
                  >
                    {o.text}
                  </button>
                ))}
              </div>
            )}
            {pulling && loose && !closedAgain && chosen !== null && <SceneAnswer text={OPTIONS[chosen].text} correct={OPTIONS[chosen].correct} />}
            {pulling && closedAgain && !loose && <SceneNext label="Strânge lanterna" onClick={() => open(2)} />}
            {phase === "lit" && <SceneNext onClick={() => open(STEPS)} />}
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
