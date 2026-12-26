import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Canvas } from "@react-three/fiber";
import { MathUtils, PerspectiveCamera, type Vector3 } from "three";
import type { CircuitTerminalRef } from "../../circuit/types";
import { terminalKey } from "../layout";
import { CameraRig, Ring } from "../TableScene";
import { FpsMeter, StageLights, Table, WOOD } from "../TableStage";
import { carriedPoint, useTableGestures, type WireDrag } from "../useTableGestures";
import { useTableView } from "../useTableView";
import { START_VIEW, toScreen, type View } from "../view";
import Wire3D from "../Wire3D";
import { canConnect, specOf, wireShapes } from "../wires";
import Evening from "./Evening";
import Lantern3D, { type LanternStep } from "./Lantern3D";
import {
  CUT_CALLOUTS,
  GAP_AT,
  GOOD_WIRES,
  LANTERN_TERMINALS,
  LOOSE_AT,
  RED_FROM,
  RED_WIRE_ID,
  TABLE_CALLOUTS,
  lanternTerminalAt,
  place,
  poseAt,
  redWire,
  type Callout,
} from "./lanternLayout";
import { LED_MAX_A, OHMS, runLantern, tryClip, type Attempt } from "./repair";
import "../circuit3d.css";

/**
 * Proba 3: lanterna lui Andrei. O vezi tăiată, piesele ies pe masă, cauți locul întrerupt, repari, apoi o testezi.
 * Întrebarea probei: se înțelege că e același circuit? Pagină doar pentru dezvoltare (vezi App.tsx).
 */

type Phase = "closed" | "cut" | "table" | "search" | "fixed" | "back" | "test" | "lit";

/** Unde stau piesele în fiecare moment */
const PLACE: Record<Phase, LanternStep> = { closed: 0, cut: 1, table: 2, search: 2, fixed: 2, back: 0, test: 0, lit: 0 };
const EVENING_VIEW: View = { azimuth: MathUtils.degToRad(13), elevation: MathUtils.degToRad(28), zoom: 1.16, x: 0.1, z: -1.7 };
const LOOSE = { id: RED_WIRE_ID, fixed: RED_FROM };
const RED = { color: "#d2333a", clipColor: "#b3141c" };
const BLACK = { color: "#3a3d45", clipColor: "#23262d" };
const COLORS: Record<string, typeof RED | undefined> = { [RED_WIRE_ID]: RED, w3: BLACK };

/** Ce răspunde bula când atingi ceva în timp ce cauți */
type Note = "ask" | "joined" | "hint" | "found" | Exclude<Attempt, "works">;
const NOTES: Record<Note, ReactNode> = {
  ask: <>Acum au locul lor fire cu clești. <strong>Unde se întrerupe drumul? Atinge locul.</strong></>,
  joined: <>Aici e legat. <strong>Urmărește drumul mai departe.</strong></>,
  hint: <>Pornește de la baterii și mergi din piesă în piesă. <strong>Unde nu mai ai pe ce merge?</strong></>,
  found: <>Aici e! <strong>Trage cleștele roșu la capătul liber al rezistorului.</strong></>,
  short: <>Acolo ar fi scurtcircuit: <strong>curentul ar ocoli LED-ul și rezistorul.</strong></>,
  burns: <>Acolo curentul ar ocoli rezistorul, <strong>iar LED-ul s-ar arde.</strong></>,
  dead: <>Nici așa nu e complet drumul. <strong>Încearcă alt capăt.</strong></>,
};

const nothing = () => {};
const same = (a: CircuitTerminalRef, b: CircuitTerminalRef) => terminalKey(a) === terminalKey(b);

export default function LanternProbaPage() {
  const [phase, setPhase] = useState<Phase>("closed");
  const [settled, setSettled] = useState<LanternStep>(0);
  const [pressed, setPressed] = useState(false);
  const [note, setNote] = useState<Note>("ask");
  const [found, setFound] = useState(false);
  const [drag, setDrag] = useState<WireDrag | null>(null);
  const [free, setFree] = useState<Vector3>(LOOSE_AT);

  const surface = useRef<HTMLDivElement>(null);
  const fps = useRef<HTMLParagraphElement>(null);
  const tags = useRef(new Map<string, HTMLElement>());
  const { view, turned, changeView, goTo, straighten } = useTableView();
  const [showFps] = useState(() => new URLSearchParams(window.location.search).has("fps"));
  // Camera e așezată de `applyView`; R3F nu trebuie să-i schimbe proporțiile.
  const [camera] = useState(() => Object.assign(new PerspectiveCamera(), { manual: true }));

  const step = PLACE[phase];
  const still = settled === step;
  const searching = phase === "search";
  const clips = searching || phase === "fixed";
  const repaired = ["fixed", "back", "test", "lit"].includes(phase);
  const run = useMemo(() => runLantern(pressed, repaired ? GAP_AT : null), [pressed, repaired]);

  /* ── Firele cu clești ── */
  const shapes = useMemo(() => {
    if (!clips) return [];
    const red = repaired
      ? specOf(redWire(GAP_AT))
      : {
          id: RED_WIRE_ID,
          from: { terminal: RED_FROM },
          to: drag?.target ? { terminal: drag.target } : { free: drag ? carriedPoint(drag, lanternTerminalAt) : free },
        };
    return wireShapes([...GOOD_WIRES.map(specOf), red], lanternTerminalAt);
  }, [clips, repaired, drag, free]);

  /** Prinde cleștele roșu de un capăt: ține doar dacă lanterna chiar merge așa. */
  const clipTo = (terminal: CircuitTerminalRef) => {
    const result = tryClip(terminal);
    setFound(true);
    if (result === "works") setPhase("fixed");
    else setNote(result);
  };
  const find = () => {
    setFound(true);
    setNote("found");
  };

  useTableGestures({
    surface,
    camera,
    view,
    edges: searching ? GOOD_WIRES : [],
    shapes,
    terminals: LANTERN_TERMINALS,
    loose: LOOSE,
    cameraOnly: !searching,
    onView: phase === "lit" ? nothing : changeView,
    onDrag: setDrag,
    onDrop: ({ target, free: dropped }) => {
      if (target) clipTo(target);
      // Cleștele nu cade sub masă și nu se pierde: rămâne unde l-ai lăsat.
      else setFree(dropped.clone().setY(LOOSE_AT.y).clamp(LOOSE_AT.clone().set(-1.6, 0, -2), LOOSE_AT.clone().set(1.6, 1, 1.9)));
    },
    onTapTerminal: (terminal) => {
      // Cu locul deja găsit, o atingere pe capăt prinde cleștele: la fel ca trasul, dar mai ușor.
      if (found) {
        if (!same(terminal, RED_FROM)) clipTo(terminal);
      } else if (same(terminal, GAP_AT)) find();
      else setNote("joined");
    },
    onTapWire: (id) => {
      if (id === RED_WIRE_ID) find();
      else if (!found) setNote("joined");
    },
    onTapPart: nothing,
    onTapTable: nothing,
  });

  /* ── Trecerile ── */
  const enter = (next: Phase) => {
    setPhase(next);
    goTo(next === "lit" ? EVENING_VIEW : START_VIEW, next === "lit" ? 1400 : 450);
    if (next === "search") {
      setNote("ask");
      setFound(false);
      setFree(LOOSE_AT);
    }
    // Pe masă butonul e pornit, ca LED-ul să se aprindă în clipa reparației; îl oprim înainte de test.
    setPressed(next === "table" || next === "search" || next === "lit");
  };
  const onSettled = useCallback((at: LanternStep) => {
    setSettled(at);
    if (at === 0) setPhase((prev) => (prev === "back" ? "test" : prev));
  }, []);
  const pressButton = () => (phase === "test" ? enter("lit") : setPressed((prev) => !prev));

  /* ── Etichetele și butonul de pe lanternă ── */
  const showButton = still && (phase === "closed" || phase === "test" || phase === "lit");
  const callouts = useMemo<Callout[]>(() => (!still ? [] : phase === "cut" ? CUT_CALLOUTS : phase === "table" ? TABLE_CALLOUTS : []), [still, phase]);
  const placeTags = useCallback(() => {
    const host = surface.current;
    if (!host) return;
    const size = { width: host.clientWidth, height: host.clientHeight };
    const put = (id: string, at: Vector3, after = "") => {
      const element = tags.current.get(id);
      if (!element) return;
      const p = toScreen(at, camera, size);
      element.style.transform = `translate(${p.x}px, ${p.y}px)${after}`;
    };
    for (const { id, at } of callouts) put(id, at);
    const cap = poseAt("button", 0);
    put("press", place(cap.position.clone().set(0, 0.16, 0), cap), " translate(-50%, -50%)");
  }, [callouts, camera]);
  useEffect(placeTags, [placeTags, showButton]);
  const tagRef = (id: string) => (element: HTMLElement | null) => {
    if (element) tags.current.set(id, element);
    else tags.current.delete(id);
  };

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  const TEXT: Record<Phase, ReactNode> = {
    closed: pressed
      ? <>Ai apăsat butonul și nu s-a aprins nimic. <strong>Hai să vedem ce e înăuntru.</strong></>
      : <>Lanterna lui Andrei nu se aprinde. <strong>Încearcă și tu butonul ei.</strong></>,
    cut: <>Asta e înăuntru. <strong>Scoate piesele, ca să vezi drumul curentului.</strong></>,
    table: <>Un arc și niște benzi de metal. <strong>În lanternă, ele țin loc de fire.</strong></>,
    search: NOTES[note],
    fixed: <>Drumul e complet și LED-ul luminează. <strong>Ai găsit ce era stricat!</strong></>,
    back: <>Am oprit butonul, iar piesele intră la loc. <strong>Arcul și benzile iau din nou locul firelor.</strong></>,
    test: <>Lanterna e la loc. <strong>Acum testul: apasă butonul ei.</strong></>,
    lit: pressed
      ? <>Ai reparat lanterna lui Andrei. <strong>Un singur contact desprins oprea tot.</strong></>
      : <>Ai stins-o. <strong>Butonul întrerupe drumul, dar îl poți închide la loc.</strong></>,
  };

  const rings = drag
    ? LANTERN_TERMINALS.filter((t) => canConnect(GOOD_WIRES, RED_FROM, t)).map((t) => ({
        t,
        mode: drag.target && same(drag.target, t) ? ("target" as const) : ("open" as const),
      }))
    : searching && found
      ? [{ t: lanternTerminalAt(GAP_AT), mode: "open" as const }]
      : [];

  return createPortal(
    <main className="c3d">
      <h1 className="c3d-hidden">Proba 3: lanterna</h1>
      <div ref={surface} className="c3d-surface">
        <Canvas camera={camera} dpr={[1, 2]} shadows="percentage" frameloop={showFps ? "always" : "demand"}>
          <color attach="background" args={[WOOD]} />
          <CameraRig view={view} onFrame={placeTags} />
          {showFps && <FpsMeter output={fps} />}
          <StageLights evening={phase === "lit"} />
          <Table />
          <Lantern3D
            step={step}
            ledMax={LED_MAX_A}
            ohms={OHMS}
            current={clips ? run.ledCurrent : 0}
            pressed={pressed}
            clips={clips}
            repaired={repaired}
            onSettled={onSettled}
          />
          <Evening dark={phase === "lit"} on={phase === "lit" && run.ledCurrent > 0} />
          {shapes.map((shape) => (
            <Wire3D
              key={shape.id}
              shape={shape}
              current={run.currents.get(shape.id) ?? 0}
              danger={false}
              selected={found && searching && !drag && shape.id === RED_WIRE_ID}
              held={drag && shape.id === RED_WIRE_ID ? "to" : undefined}
              {...COLORS[shape.id]}
            />
          ))}
          {rings.map(({ t, mode }) => <Ring key={terminalKey(t)} at={t.position} mode={mode} />)}
        </Canvas>
      </div>

      {callouts.map(({ id, label, side }) => (
        <span key={`${phase}${id}`} ref={tagRef(id)} className={`c3d-callout c3d-callout--${side}`}>
          <span>{label}</span>
        </span>
      ))}
      {showButton && (
        <button ref={tagRef("press")} type="button" className="c3d-press" aria-label="Butonul lanternei" aria-pressed={pressed} onClick={pressButton} />
      )}

      <p className="c3d-status" role="status">{TEXT[phase]}</p>
      {showFps && <p ref={fps} className="c3d-fps" />}

      <div className="c3d-actions">
        {phase === "closed" && <button type="button" className="c3d-main" onClick={() => enter("cut")}>Deschide lanterna</button>}
        {phase === "cut" && (
          <>
            <button type="button" onClick={() => enter("closed")}>Închide</button>
            <button type="button" className="c3d-main" onClick={() => enter("table")}>Scoate piesele</button>
          </>
        )}
        {phase === "table" && still && <button type="button" className="c3d-main" onClick={() => enter("search")}>Caută problema</button>}
        {searching && !found && <button type="button" onClick={() => (note === "hint" ? find() : setNote("hint"))}>Dă-mi un indiciu</button>}
        {phase === "fixed" && <button type="button" className="c3d-main" onClick={() => enter("back")}>Pune-le la loc</button>}
        {phase === "lit" && <button type="button" onClick={() => enter("closed")}>De la capăt</button>}
        {turned && phase !== "cut" && phase !== "lit" && <button type="button" onClick={straighten}>Îndreaptă vederea</button>}
      </div>
    </main>,
    document.body,
  );
}
