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
import { EVENING_VIEW } from "../lantern/lanternLayout";
import { STEPS_3D } from "../lessonSteps";
import { useTableView } from "../useTableView";
import { START_VIEW, type View } from "../view";
import { BURN_AFTER_MS, runSwitch } from "./limitCircuit";
import LimitStage, { type LimitPlace, type LimitTarget } from "./LimitStage";

/**
 * Lecția „De ce rezistor?”: arzi un LED, îl aperi pe următorul cu un rezistor,
 * apoi descoperi rezistorul care se reglează și dai mai încet lanterna lui Andrei.
 */

type Phase = "ask" | "burn" | "fix" | "pot" | "inside" | "lantern" | "camp";

/** Cu loc deasupra LED-ului, pentru fum */
const BURN_VIEW: View = { ...START_VIEW, zoom: 1.1, z: -0.4 };
/** Potențiometrul deschis, de aproape, cu LED-ul încă în cadru */
const CLOSE_VIEW: View = { ...START_VIEW, zoom: 0.72, x: 0.82, z: -1.15 };

/** Pasul lecției, locul și vederea, pentru fiecare moment */
const AT: Record<Phase, { step: number; place: LimitPlace; view: View }> = {
  ask: { step: 0, place: "burn", view: BURN_VIEW },
  burn: { step: 0, place: "burn", view: BURN_VIEW },
  fix: { step: 1, place: "burn", view: BURN_VIEW },
  pot: { step: 2, place: "pot", view: START_VIEW },
  inside: { step: 2, place: "pot", view: CLOSE_VIEW },
  lantern: { step: 2, place: "lantern", view: EVENING_VIEW },
  camp: { step: 3, place: "camp", view: START_VIEW },
};
const STEPS = STEPS_3D["c1-rezistor"];
const FIRST: Phase[] = ["ask", "fix", "pot", "camp"];
/** Cât ține trecerea prin întuneric dintr-un loc în altul */
const CURTAIN_MS = 500;
/** Sub atât, lanterna luminează destul de încet cât să doarmă ceilalți */
const DIM = 0.25;
const OPTIONS = [
  { text: "Luminează normal.", correct: false },
  { text: "Luminează prea tare și se arde.", correct: true },
  { text: "Nu se aprinde.", correct: false },
];

export default function LimitLesson({ lesson, alreadyDone, onFinish, onExit, onNext }: MiniLessonPlayerProps) {
  // Starea de la deschidere: după `onFinish` lecția apare ca terminată, dar XP-ul l-a câștigat acum.
  const [doneBefore] = useState(alreadyDone);
  const [phase, setPhase] = useState<Phase>("ask");
  const [solved, setSolved] = useState(alreadyDone ? STEPS : 0);
  const [curtain, setCurtain] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  /** Întrerupătorul de pe masă sau butonul lanternei */
  const [on, setOn] = useState(false);
  const [resistor, setResistor] = useState(false);
  const [burned, setBurned] = useState(false);
  /** Al câtelea LED e pe masă */
  const [led, setLed] = useState(0);
  /** A văzut că LED-ul rezistă cu rezistor */
  const [held, setHeld] = useState(false);
  /** Butonul rotund și cât de departe a fost dat, în amândouă părțile */
  const [amount, setAmount] = useState(0.5);
  const [reach, setReach] = useState({ low: 0.5, high: 0.5 });
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const table = useTableView(BURN_VIEW);
  const { step, place } = AT[phase];

  const burning = place === "burn" && on && !burned && runSwitch(true, resistor).tooMuch;
  useEffect(() => {
    if (!burning) return;
    const wait = window.setTimeout(() => setBurned(true), BURN_AFTER_MS);
    return () => clearTimeout(wait);
  }, [burning]);

  /* ── Trecerile ── */
  const enter = (next: Phase) => {
    setPhase(next);
    if (AT[next].view !== AT[phase].view) table.goTo(AT[next].view, AT[next].place === place ? 700 : 1);
    if (next === "ask") {
      setChosen(null);
      setBurned(false);
      setLed((n) => n + 1);
    }
    if (next === "ask" || next === "fix") {
      setOn(false);
      setResistor(false);
      setHeld(false);
    }
    // Pasul 2 începe cu LED-ul ars la pasul 1, și când se deschide direct.
    if (next === "fix") setBurned(true);
    if (next === "pot") {
      setBurned(false);
      setResistor(true);
      setAmount(0.5);
      setReach({ low: 0.5, high: 0.5 });
    }
    if (next === "inside") setReach({ low: amount, high: amount });
    if (next === "lantern") {
      setOn(true);
      setAmount(1);
    }
    if (next === "camp") {
      setOn(true);
      setAmount((a) => Math.min(a, DIM));
    }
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
  const tap = (target: LimitTarget) => {
    if (target === "led") {
      setLed(led + 1);
      setBurned(false);
      setOn(false);
    }
    if (target === "slot") setResistor(true);
    if (target === "switch") {
      setOn(!on);
      if (!on && resistor) setHeld(true);
    }
  };
  const turn = (next: number) => {
    setAmount(next);
    setReach((r) => ({ low: Math.min(r.low, next), high: Math.max(r.high, next) }));
  };
  const turned = reach.high - reach.low > 0.25;
  const bothWays = reach.low < 0.2 && reach.high > 0.8;
  const dim = on && amount <= DIM;

  const targets: LimitTarget[] =
    phase === "burn" ? (on ? [] : ["switch"])
    : phase === "fix" ? (burned ? ["led"] : resistor ? ["switch"] : ["slot"])
    : [];

  const fixText = () => {
    if (burned) return <>LED-ul ars nu mai luminează niciodată. <strong>Atinge-l, ca să pui altul.</strong></>;
    if (!resistor) return <>Pe ăsta îl apărăm cu un rezistor. <strong>Atinge locul gol din stânga, ca să-l pui.</strong></>;
    if (on) return <>LED-ul rezistă! <strong>Rezistorul lasă să treacă mai puțin curent, în tot circuitul.</strong></>;
    return held ? <>Ai stins LED-ul. <strong>E întreg: rezistorul l-a apărat.</strong></> : <>Acum rezistorul e pe drum. <strong>Apasă întrerupătorul.</strong></>;
  };
  const lanternText = () => {
    if (!on) return <>Ai stins lanterna. <strong>Aprinde-o, apoi învârte butonul rotund.</strong></>;
    return dim
      ? <>Așa e bine: Andrei vede, iar ceilalți pot dormi. <strong>Și lampa Anei se reglează la fel!</strong></>
      : <>Am pus unul și în lanterna lui Andrei. E târziu și lumina e prea tare. <strong>Dă-o mai încet.</strong></>;
  };
  const TEXT: Record<Phase, ReactNode> = {
    ask: <>Aici LED-ul e legat direct la baterie, fără rezistor. <strong>Dacă apeși întrerupătorul, ce face?</strong></>,
    burn: burned
      ? <>S-a ars: a trecut prea mult curent prin el. <strong>Aici ai voie, dar acasă nu încerca!</strong></>
      : on
        ? <><strong>Prea mult curent!</strong> LED-ul se încinge.</>
        : <>Hai să vedem. <strong>Apasă întrerupătorul.</strong></>,
    fix: fixText(),
    pot: turned
      ? <>Se numește potențiometru: un rezistor pe care îl reglezi. <strong>Vrei să vezi ce e în el?</strong></>
      : <>În locul întrerupătorului e acum un buton rotund. <strong>Învârte-l și uită-te la LED.</strong></>,
    inside: bothWays
      ? <>Drum lung prin carbon: curent puțin. Drum scurt: curent mult. <strong>Așa se reglează lumina.</strong></>
      : <>Partea portocalie e drumul curentului prin carbon. <strong>Învârte până la capăt, în amândouă părțile.</strong></>,
    lantern: lanternText(),
    camp: <><strong>Ai terminat „{lesson.title}”!</strong> Rezistorul lasă să treacă mai puțin curent și apără LED-ul. Potențiometrul e un rezistor pe care îl reglezi.</>,
  };

  return createPortal(
    <CircuitEditorFrame fullscreen onExitFullscreen={onExit}>
      <SceneShell
        nav={{ stepIndex: step, stepCount: STEPS, canOpen: (i) => i <= solved, onOpenStep: open, onExit }}
        phase={phase}
        stage={(insets) => (
          <>
            <LimitStage
              camera={table}
              insets={insets}
              place={place}
              on={on}
              resistor={resistor}
              burned={burned}
              led={led}
              amount={amount}
              open={phase === "inside"}
              targets={targets}
              onTap={tap}
              onAmount={turn}
              onPress={() => setOn(!on)}
            />
            <div className="c3d-curtain" data-down={curtain} />
          </>
        )}
        tools={
          table.turned && (place === "burn" || place === "pot") && (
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
                      setPhase("burn");
                    }}
                  >
                    {o.text}
                  </button>
                ))}
              </div>
            )}
            {phase === "burn" && burned && chosen !== null && <SceneAnswer text={OPTIONS[chosen].text} correct={OPTIONS[chosen].correct} />}
            {phase === "burn" && burned && <SceneNext onClick={() => open(1)} />}
            {phase === "fix" && held && <SceneNext onClick={() => open(2)} />}
            {phase === "pot" && turned && <SceneNext label="Deschide-l" onClick={() => travel("inside")} />}
            {phase === "inside" && bothWays && <SceneNext label="Pune-l în lanternă" onClick={() => travel("lantern")} />}
            {phase === "lantern" && dim && <SceneNext onClick={() => open(STEPS)} />}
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
