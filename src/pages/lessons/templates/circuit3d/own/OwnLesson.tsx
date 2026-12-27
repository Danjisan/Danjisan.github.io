import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { XP_BY_DIFFICULTY } from "../../../../../content/circuits/chapters/types";
import CircuitEditorFrame from "../../circuit/components/CircuitEditorFrame";
import type { MiniLessonPlayerProps } from "../../circuit/components/MiniLessonPlayer";
import SceneBubble from "../../garden/lessons/scene/SceneBubble";
import SceneIcon from "../../garden/lessons/scene/SceneIcon";
import SceneNext from "../../garden/lessons/scene/SceneNext";
import SceneShell from "../../garden/lessons/scene/SceneShell";
import type { LanternStep } from "../lantern/Lantern3D";
import { EVENING_VIEW } from "../lantern/lanternLayout";
import { STEPS_3D } from "../lessonSteps";
import { FREE_VIEW } from "../free/freeTable";
import FreeStage from "../free/FreeStage";
import { lampLight, makeLamp, readyMade } from "../free/mission";
import { useFreeTable } from "../free/useFreeTable";
import { useTableView } from "../useTableView";
import { START_VIEW } from "../view";
import { BuildBottom, BuildTop, useMission } from "./BuildTable";
import type { Find } from "./NightSearch";
import { runOwn, type OwnBoard } from "./ownCircuit";
import OwnStage, { type OwnPlace, type OwnTarget } from "./OwnStage";

/**
 * Lecția „Lanterna ta”: îți construiești lanterna pe masa liberă, o repari pe a lui Radu, care are două defecte,
 * apoi cauți ursulețul Anei pe întuneric, cu lumina ta.
 */

type Phase = "build" | "test" | "radu" | "repair" | "search" | "camp";

/** Pasul lecției, locul și cum e lanterna (0 = închisă, 2 = piesele pe masă), pentru fiecare moment */
const AT: Record<Phase, { step: number; place: OwnPlace | "table"; lantern: LanternStep }> = {
  build: { step: 0, place: "table", lantern: 0 },
  test: { step: 0, place: "mine", lantern: 0 },
  radu: { step: 1, place: "radu", lantern: 0 },
  repair: { step: 1, place: "radu", lantern: 2 },
  search: { step: 2, place: "search", lantern: 0 },
  camp: { step: 3, place: "camp", lantern: 0 },
};
const STEPS = STEPS_3D["c1-singur"];
const FIRST: Phase[] = ["build", "radu", "search", "camp"];
/** Cât ține trecerea prin întuneric dintr-un loc în altul */
const CURTAIN_MS = 500;
/** Sub atât, lumina ar fi prea slabă ca să găsești ceva cu ea */
const SEARCH_MIN = 0.5;
/** După atâtea atingeri greșite, un inel arată unde să te uiți */
const HINT_AFTER = 3;

const RADU: OwnBoard = { reversed: true, gap: true };
const REPAIR_TOUCH: OwnTarget[] = ["gap", "led", "res", "button", "cells"];
const NO_TARGETS: OwnTarget[] = [];
const NO_BUTTONS: boolean[] = [];

type Miss = "res" | "button" | "cells" | "gap";
const MISSES: Record<Miss, ReactNode> = {
  res: <>Rezistorul e bun. <strong>Uită-te și la ce e în jurul lui.</strong></>,
  button: <>Butonul e apăsat și merge. <strong>Caută mai departe.</strong></>,
  cells: <>Bateriile sunt noi. <strong>Pornește de la + și urmărește drumul.</strong></>,
  gap: <>Aici e legat acum. <strong>Caută cealaltă greșeală.</strong></>,
};
const FOUND: Record<Find, ReactNode> = {
  teddy: <><strong>Ai găsit ursulețul Anei!</strong> Căzuse după buștean.</>,
  owl: <>O bufniță! <strong>Dar noi căutăm ursulețul Anei.</strong></>,
  hedgehog: <>E ariciul de pe drum! <strong>Dar noi căutăm ursulețul Anei.</strong></>,
};

export default function OwnLesson({ lesson, alreadyDone, onFinish, onExit, onNext }: MiniLessonPlayerProps) {
  // Starea de la deschidere: după `onFinish` lecția apare ca terminată, dar XP-ul l-a câștigat acum.
  const [doneBefore] = useState(alreadyDone);
  const [phase, setPhase] = useState<Phase>("build");
  const [solved, setSolved] = useState(alreadyDone ? STEPS : 0);
  const [curtain, setCurtain] = useState(false);
  /** Unde au ajuns piesele; null cât sunt pe drum */
  const [settled, setSettled] = useState<LanternStep | null>(null);
  // Masa rămâne cum e cât ești în lecție: și ce s-a ars.
  const board = useFreeTable();
  const mission = useMission(board);
  const freeCamera = useTableView(FREE_VIEW);
  const [lamp, setLamp] = useState(() => makeLamp(readyMade()));
  /** Butoanele apăsate ale lanternei tale */
  const [pressed, setPressed] = useState<string[]>([]);
  const [radu, setRadu] = useState<OwnBoard>(RADU);
  const [miss, setMiss] = useState<Miss | null>(null);
  const [misses, setMisses] = useState(0);
  const [on, setOn] = useState(true);
  const [tried, setTried] = useState(false);
  const [amount, setAmount] = useState(1);
  const [turned, setTurned] = useState(false);
  const [find, setFind] = useState<Find | null>(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const table = useTableView();
  const { goTo } = table;
  const { step, place, lantern } = AT[phase];

  const still = settled === lantern;
  const works = useMemo(() => runOwn(radu) > 0, [radu]);
  // La căutare și în tabără e aprinsă, cum ai lăsat-o din butonul rotund.
  const light = useMemo(() => {
    const now = lampLight(lamp, phase === "test" ? pressed : lamp.buttons, amount);
    return phase === "search" ? { ...now, level: Math.max(SEARCH_MIN, now.level) } : now;
  }, [lamp, phase, pressed, amount]);

  /* ── Trecerile ── */
  const enter = (next: Phase) => {
    if (AT[next].place !== place || AT[next].lantern !== lantern) setSettled(null);
    setPhase(next);
    goTo(next === "test" ? EVENING_VIEW : START_VIEW, AT[next].place === place ? 450 : 1);
    // Pe masă butonul e apăsat, ca LED-ul să se aprindă în clipa în care totul e bine pus.
    setOn(next === "repair");
    setMiss(null);
    setMisses(0);
    if (next === "test") {
      setPressed([]);
      setTurned(false);
      setTried(false);
    }
    if (next === "radu") {
      setRadu(RADU);
      setTried(false);
    }
    if (next === "search") setFind(null);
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
  const onSettled = useCallback((at: LanternStep) => setSettled(at), []);

  /* ── Ce atinge elevul ── */
  const tap = (target: OwnTarget) => {
    if (target === "led") {
      setRadu({ ...radu, reversed: !radu.reversed });
      setMiss(null);
    } else if (target === "gap" && radu.gap) {
      setRadu({ ...radu, gap: false });
      setMiss(null);
    } else {
      setMiss(target);
      setMisses((n) => n + 1);
    }
  };
  const press = (i: number) => {
    setTried(true);
    if (phase === "radu") {
      setOn(!on);
      return;
    }
    const id = lamp.buttons[i];
    setPressed((prev) => (prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]));
  };
  /** Circuitul de pe masă devine lanterna ta, cu butonul rotund cum l-ai lăsat. */
  const pack = () => {
    setLamp(makeLamp({ parts: board.parts, edges: board.edges }));
    setAmount(board.parts.find((p) => p.at && p.kind === "pot")?.amount ?? 1);
    travel("test");
  };
  const found = (next: Find) => setFind((prev) => (prev === "teddy" ? prev : next));

  const repairing = phase === "repair" && still && !works;
  const touch: OwnTarget[] = repairing ? REPAIR_TOUCH : NO_TARGETS;
  const marked: OwnTarget[] = repairing && misses >= HINT_AFTER ? [radu.gap ? "gap" : "led"] : NO_TARGETS;

  const repairText = (): ReactNode => {
    if (!still) return <>Hai să vedem ce e înăuntru.</>;
    if (works) return <>Merge! O legătură desfăcută și un LED pus invers. <strong>Ai găsit amândouă greșelile!</strong></>;
    if (miss) return MISSES[miss];
    if (!radu.gap) return <>Ai refăcut legătura, dar tot nu se aprinde. <strong>Mai e o greșeală.</strong></>;
    if (!radu.reversed) return <>Ai întors LED-ul: acum + e spre +. Tot nu se aprinde. <strong>Mai e o greșeală.</strong></>;
    return <>Sunt două greșeli. <strong>Urmărește drumul curentului și atinge ce nu e bine.</strong></>;
  };
  const testText = (): ReactNode => {
    const two = lamp.buttons.length > 1;
    if (light.level === 0) {
      if (tried && !two) return <>Ai stins-o. <strong>Apasă iar butonul, ca s-o aprinzi.</strong></>;
      return two
        ? <>Asta e lanterna ta, cu două butoane. <strong>Apasă-le și vezi când se aprinde.</strong></>
        : <>Asta e lanterna ta, cu circuitul făcut de tine. <strong>Apasă butonul din spate.</strong></>;
    }
    return lamp.dims && !turned
      ? <>Merge! Are și potențiometrul tău. <strong>Învârte butonul rotund.</strong></>
      : <>Luminează cu circuitul tău, <strong>exact ca pe masă.</strong></>;
  };
  const TEXT: Record<Phase, ReactNode> = {
    build: null,
    test: testText(),
    radu: tried
      ? <>Nu se aprinde. Radu spune că bateriile sunt noi. <strong>Hai să o desfacem.</strong></>
      : <>Și Radu și-a făcut o lanternă, după a ta. <strong>Apasă butonul ei.</strong></>,
    repair: repairText(),
    search: find ? FOUND[find] : <>Ana și-a pierdut ursulețul în pădure. <strong>Mișcă lanterna ta cu degetul și caută&#8209;l.</strong></>,
    camp: <><strong>Ai terminat „Primul circuit”!</strong> Ai făcut o lanternă și ai reparat-o pe a lui Radu. Ana are ursulețul, iar în toată tabăra e lumină.</>,
  };

  return createPortal(
    <CircuitEditorFrame fullscreen onExitFullscreen={onExit}>
      <SceneShell
        nav={{ stepIndex: step, stepCount: STEPS, canOpen: (i) => i <= solved, onOpenStep: open, onExit }}
        phase={phase}
        stage={(insets) => (
          <>
            {place === "table" ? (
              <FreeStage camera={freeCamera} insets={insets} board={board} mark={mission.mark} />
            ) : (
              <OwnStage
                camera={table}
                insets={insets}
                place={place}
                step={lantern}
                board={radu}
                color={lamp.color}
                light={light}
                dims={lamp.dims}
                signs={still && phase === "repair"}
                marked={marked}
                touch={touch}
                buttons={!still ? NO_BUTTONS : phase === "test" ? lamp.buttons.map((id) => pressed.includes(id)) : phase === "radu" ? [on] : NO_BUTTONS}
                pressed={phase === "test" ? pressed.includes(lamp.buttons[0]) : on}
                amount={amount}
                onTap={tap}
                onPress={press}
                onAmount={(next) => {
                  setAmount(next);
                  if (light.level > 0) setTurned(true);
                }}
                onSettled={onSettled}
                onFind={found}
              />
            )}
            <div className="c3d-curtain" data-down={curtain} />
          </>
        )}
        tools={
          (phase === "build" ? freeCamera.turned : table.turned && (phase === "radu" || phase === "repair")) && (
            <button type="button" className="scene-tool" aria-label="Îndreaptă vederea" onClick={(phase === "build" ? freeCamera : table).straighten}>
              <SceneIcon name="all" />
            </button>
          )
        }
        top={phase === "build" ? <BuildTop mission={mission} /> : <SceneBubble>{TEXT[phase]}</SceneBubble>}
        bottom={
          <>
            {phase === "build" && <BuildBottom board={board} mission={mission} onPack={pack} onHome={freeCamera.straighten} />}
            {phase === "test" && (
              <div className="scene-row c3d-build">
                <button type="button" className="scene-quiet" onClick={() => travel("build")}>Înapoi la masă</button>
                {light.level > 0 && (turned || !lamp.dims) && <SceneNext onClick={() => open(1)} />}
              </div>
            )}
            {phase === "radu" && tried && <SceneNext label="Desfă lanterna" onClick={() => travel("repair")} />}
            {phase === "repair" && still && works && <SceneNext onClick={() => open(2)} />}
            {phase === "search" && find === "teddy" && <SceneNext onClick={() => open(STEPS)} />}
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
