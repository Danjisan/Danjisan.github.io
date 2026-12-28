import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SceneCanvas from "../../../../../components/media/SceneCanvas";
import { PerspectiveCamera, type Vector3 } from "three";
import type { CircuitTerminalRef } from "../../circuit/types";
import Camp, { type CampLight } from "../camp/Camp";
import { terminalKey } from "../layout";
import LessonRig from "../lesson/LessonRig";
import { Ring } from "../TableScene";
import { FpsMeter, StageLights, Table, WOOD } from "../TableStage";
import { carriedPoint, useTableGestures, type WireDrag } from "../useTableGestures";
import type { useTableView } from "../useTableView";
import { toScreen, type Insets } from "../view";
import Wire3D from "../Wire3D";
import { canConnect, specOf, wireShapes, type WireEnd, type WireSpec } from "../wires";
import Evening from "./Evening";
import Lantern3D, { type LanternStep } from "./Lantern3D";
import { LANTERN_TERMINALS, LANTERN_WIRES, RED_WIRE_ID, lanternTerminalAt, place, poseAt, type Callout } from "./lanternLayout";
import { LED_MAX_A, OHMS, pullOff, runLantern, wiresWithout, type LooseWire } from "./repair";
import "../circuit3d.css";

/** Scena lecției cu lanterna: aceeași masă de la primul pas până la test, apoi tabăra. */

const RED = { color: "#d2333a", clipColor: "#b3141c" };
const BLACK = { color: "#3a3d45", clipColor: "#23262d" };
const COLORS: Record<string, typeof RED | undefined> = { [RED_WIRE_ID]: RED, w3: BLACK };
const nothing = () => {};
const ANDREI: CampLight[] = ["andrei"];
const same = (a: CircuitTerminalRef, b: CircuitTerminalRef) => terminalKey(a) === terminalKey(b);

export interface LanternStageProps {
  camera: ReturnType<typeof useTableView>;
  insets: Insets;
  /** Ecranul de final: tabăra, în locul mesei */
  camp: boolean;
  step: LanternStep;
  pressed: boolean;
  repaired: boolean;
  evening: boolean;
  /** Piesele sunt legate cu fire */
  clips: boolean;
  /** Elevul poate muta cleștii */
  wiring: boolean;
  loose: LooseWire | null;
  /** Unde stă cleștele desprins */
  free: Vector3;
  /** Firul scos în evidență */
  marked: string | null;
  /** Arată locul cleștelui desprins */
  showHome: boolean;
  /** Cât ții cleștele, arată toate capetele posibile, nu doar locul lui */
  showAll: boolean;
  callouts: Callout[];
  /** Butonul de pe lanternă; lipsește = nu se apasă acum */
  onPress?: () => void;
  onSettled: (step: LanternStep) => void;
  onDrop: (wire: LooseWire, target: CircuitTerminalRef | null, free: Vector3) => void;
  onTapTerminal: (terminal: CircuitTerminalRef) => void;
  onTapWire: (id: string) => void;
}

export default function LanternStage({
  camera: table, insets: target, camp, step, pressed, repaired, evening, clips, wiring, loose, free, marked, showHome, showAll, callouts,
  onPress, onSettled, onDrop, onTapTerminal, onTapWire,
}: LanternStageProps) {
  const surface = useRef<HTMLDivElement>(null);
  const fps = useRef<HTMLParagraphElement>(null);
  const tags = useRef(new Map<string, HTMLElement>());
  const insets = useRef<Insets>({ top: 0, bottom: 0 });
  // Camera e așezată de `applyView`; R3F nu trebuie să-i schimbe proporțiile.
  const [camera] = useState(() => Object.assign(new PerspectiveCamera(), { manual: true }));
  const [showFps] = useState(() => new URLSearchParams(window.location.search).has("fps"));
  const [drag, setDrag] = useState<WireDrag | null>(null);
  const { view, changeView } = table;

  /** Firul din mână: cel desprins deja sau cel pe care îl desprinzi acum */
  const wireOf = (d: WireDrag): LooseWire | null => (d.moving ? pullOff(d.moving.id, d.moving.end) : loose);
  const held = drag && wireOf(drag);
  const off = held ?? loose;
  const offId = off?.id;
  const attached = useMemo(() => wiresWithout(offId), [offId]);
  const run = useMemo(() => runLantern(pressed, attached), [pressed, attached]);

  const shapes = useMemo(() => {
    if (!clips) return [];
    const specs = LANTERN_WIRES.map((edge): WireSpec => {
      if (edge.id !== offId) return specOf(edge);
      const moving: WireEnd = drag?.moving?.end ?? "to";
      const at = drag?.target ? { terminal: drag.target } : { free: drag ? carriedPoint(drag, lanternTerminalAt) : free };
      if (drag?.moving) return { ...specOf(edge), [moving]: at };
      return { id: edge.id, from: { terminal: loose!.fixed }, to: at };
    });
    return wireShapes(specs, lanternTerminalAt);
  }, [clips, offId, loose, drag, free]);

  useTableGestures({
    surface,
    camera,
    view,
    edges: wiring ? attached : [],
    shapes,
    insets,
    terminals: LANTERN_TERMINALS,
    loose: loose ?? undefined,
    cameraOnly: !wiring,
    onView: evening || camp ? nothing : changeView,
    onDrag: setDrag,
    onDrop: (d) => {
      const wire = wireOf(d);
      if (wire) onDrop(wire, d.target, d.free);
    },
    onTapTerminal,
    onTapWire,
    onTapPart: nothing,
    onTapTable: nothing,
  });

  /* ── Etichetele și butonul de pe lanternă ── */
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
  const hasPress = Boolean(onPress);
  useEffect(placeTags, [placeTags, hasPress]);
  const tagRef = (id: string) => (element: HTMLElement | null) => {
    if (element) tags.current.set(id, element);
    else tags.current.delete(id);
  };

  const rings = !wiring || !off
    ? []
    : drag
      ? LANTERN_TERMINALS.filter((t) => (showAll ? canConnect(attached, off.fixed, t) : same(t, off.home)) || (drag.target && same(drag.target, t)))
          .map((t) => ({ t, mode: drag.target && same(drag.target, t) ? ("target" as const) : ("open" as const) }))
      : showHome
        ? [{ t: lanternTerminalAt(off.home), mode: "open" as const }]
        : [];

  return (
    <>
      <div ref={surface} className="c3d-surface">
        <SceneCanvas camera={camera} shadows="percentage" frameloop={showFps ? "always" : "demand"}>
          {showFps && <FpsMeter output={fps} />}
          {camp ? (
            <Camp insets={target} lit={ANDREI} />
          ) : (
            <>
              <color attach="background" args={[WOOD]} />
              <LessonRig view={view} target={target} insets={insets} onFrame={placeTags} />
              <StageLights evening={evening} />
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
              <Evening dark={evening} level={evening && run.ledCurrent > 0 ? 1 : 0} />
              {shapes.map((shape) => (
                <Wire3D
                  key={shape.id}
                  shape={shape}
                  current={run.currents.get(shape.id) ?? 0}
                  danger={false}
                  selected={!drag && shape.id === marked}
                  held={drag && shape.id === offId ? (drag.moving?.end ?? "to") : undefined}
                  {...COLORS[shape.id]}
                />
              ))}
              {rings.map(({ t, mode }) => <Ring key={terminalKey(t)} at={t.position} mode={mode} />)}
            </>
          )}
        </SceneCanvas>
      </div>
      {callouts.map(({ id, label, side }) => (
        <span key={`${step}${id}`} ref={tagRef(id)} className={`c3d-callout c3d-callout--${side}`}>
          <span>{label}</span>
        </span>
      ))}
      {onPress && <button ref={tagRef("press")} type="button" className="c3d-press" aria-label="Butonul lanternei" aria-pressed={pressed} onClick={onPress} />}
      {showFps && <p ref={fps} className="c3d-fps c3d-fps--high" />}
    </>
  );
}
