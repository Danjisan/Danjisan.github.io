import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from "react";
import { invalidate } from "@react-three/fiber";
import SceneCanvas from "../../../../../components/media/SceneCanvas";
import { PerspectiveCamera, Vector3 } from "three";
import type { CircuitTerminalRef } from "../../circuit/types";
import Camp, { RADU_PAINT, type CampLight } from "../camp/Camp";
import { LED_AT, LED_REACH, RESISTOR_AT, SWITCH_AT, TERMINAL_Y } from "../layout";
import KnobTouch from "../lamp/KnobTouch";
import Evening from "../lantern/Evening";
import type { LampLight } from "../free/mission";
import Lantern3D, { Button, type LanternStep } from "../lantern/Lantern3D";
import { GAP_AT, KNOB_ON_LANTERN, LANTERN_FRAME, RED_FROM, lanternTerminalAt, place as placeOn, poseAt } from "../lantern/lanternLayout";
import { OHMS } from "../lantern/repair";
import LessonRig from "../lesson/LessonRig";
import type { LedColor } from "../pieces/ledMaterials";
import { Knob } from "../pieces/Potentiometer3D";
import { FpsMeter, StageLights, Table, WOOD } from "../TableStage";
import { useTableGestures } from "../useTableGestures";
import type { useTableView } from "../useTableView";
import { toScreen, type Insets, type ScreenPoint } from "../view";
import NightSearch, { type Find } from "./NightSearch";
import { OWN_LED_MAX_A, runOwn, type OwnBoard } from "./ownCircuit";
import "../circuit3d.css";

/** Scenele lecției 6: lanterna ta, cea a lui Radu, căutarea prin pădure și tabăra cu toate luminile. */

export type OwnPlace = "mine" | "radu" | "search" | "camp";
/** Ce se poate atinge pe masă */
export type OwnTarget = "gap" | "led" | "res" | "button" | "cells";

const LANTERN_KNOB = placeOn(KNOB_ON_LANTERN.clone().add(new Vector3(0, 0.15, 0)), LANTERN_FRAME);
const LANTERN_BUTTON = placeOn(new Vector3(0, 0.16, 0), poseAt("button", 0));
/** Al doilea buton, pe spatele lanternei, între cel rotund și coadă */
const SECOND_AT = new Vector3(0, 0.33, 0.35);
const SECOND_SCALE = 0.75;
const SECOND_BUTTON = placeOn(SECOND_AT.clone().add(new Vector3(0, 0.15, 0)), LANTERN_FRAME);
const middle = (a: CircuitTerminalRef, b: CircuitTerminalRef) => lanternTerminalAt(a).position.clone().lerp(lanternTerminalAt(b).position, 0.5);
const TARGETS: Record<OwnTarget, { at: Vector3; label: string }> = {
  gap: { at: middle(GAP_AT, RED_FROM), label: "Legătura dintre rezistor și baterii" },
  led: { at: new Vector3(LED_AT.x, 0.55, LED_AT.z), label: "LED-ul" },
  res: { at: new Vector3(RESISTOR_AT.x, TERMINAL_Y, RESISTOR_AT.z), label: "Rezistorul" },
  button: { at: new Vector3(SWITCH_AT.x, TERMINAL_Y, SWITCH_AT.z), label: "Butonul" },
  cells: { at: new Vector3(0, 0.25, 2.15), label: "Bateriile" },
};
const TARGET_IDS = Object.keys(TARGETS) as OwnTarget[];
/** Semnele stau puțin în afara capetelor, ca să nu le acopere */
const SIGNS = {
  ledLeft: new Vector3(LED_AT.x - LED_REACH, TERMINAL_Y, LED_AT.z + 0.36),
  ledRight: new Vector3(LED_AT.x + LED_REACH, TERMINAL_Y, LED_AT.z + 0.36),
  batLeft: lanternTerminalAt(RED_FROM).position.clone().add(new Vector3(0.38, 0, -0.05)),
  batRight: lanternTerminalAt({ nodeId: "bat", terminal: "-" }).position.clone().add(new Vector3(-0.38, 0, -0.05)),
};
const ALL_LIT: CampLight[] = ["andrei", "ana", "mihai", "radu"];
/** Lanterna lui Andrei a rămas dată mai încet, din lecția 5 */
const ANDREI_DIM = 0.45;
const nothing = () => {};

/** Locul degetului, față de scenă */
const pointIn = (e: PointerEvent<HTMLElement>): ScreenPoint => {
  const box = e.currentTarget.getBoundingClientRect();
  return { x: e.clientX - box.left, y: e.clientY - box.top };
};

function SearchTouch({ aim }: { aim: RefObject<ScreenPoint | null> }) {
  const point = (at: ScreenPoint) => {
    aim.current = at;
    invalidate();
  };
  return (
    <div
      className="c3d-surface c3d-turn"
      role="application"
      tabIndex={0}
      aria-label="Mișcă lanterna"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        point(pointIn(e));
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) point(pointIn(e));
      }}
      onKeyDown={(e) => {
        const by = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
        if (!by) return;
        e.preventDefault();
        const { clientWidth, clientHeight } = e.currentTarget;
        const from = aim.current ?? { x: clientWidth / 2, y: clientHeight / 2 };
        point({ x: Math.min(clientWidth, Math.max(0, from.x + by[0])), y: Math.min(clientHeight, Math.max(0, from.y + by[1])) });
      }}
    />
  );
}

export default function OwnStage({ camera: table, insets: target, place, step, board, color, light, dims, signs, marked, touch, buttons, pressed, amount, onTap, onPress, onAmount, onSettled, onFind }: {
  camera: ReturnType<typeof useTableView>;
  insets: Insets;
  place: OwnPlace;
  /** 2 = piesele pe masă, 0 = lanterna închisă */
  step: LanternStep;
  /** Ce e greșit la lanterna lui Radu */
  board: OwnBoard;
  /** Lanterna ta: culoarea LED-ului, lumina de acum și dacă are buton rotund */
  color: LedColor;
  light: LampLight;
  dims: boolean;
  /** + și − la LED și la baterii */
  signs: boolean;
  /** Arătate cu un inel; celelalte din `touch` se pot atinge, dar fără să fie arătate */
  marked: OwnTarget[];
  touch: OwnTarget[];
  /** Butoanele lanternei închise, apăsate sau nu; gol = nu se apasă acum */
  buttons: boolean[];
  /** Butonul din coadă, cum se vede */
  pressed: boolean;
  amount: number;
  onTap: (target: OwnTarget) => void;
  onPress: (index: number) => void;
  onAmount: (amount: number) => void;
  onSettled: (step: LanternStep) => void;
  onFind: (find: Find) => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const fps = useRef<HTMLParagraphElement>(null);
  const tags = useRef(new Map<string, HTMLElement>());
  const insets = useRef<Insets>({ top: 0, bottom: 0 });
  const aim = useRef<ScreenPoint | null>(null);
  const [camera] = useState(() => Object.assign(new PerspectiveCamera(), { manual: true }));
  const [showFps] = useState(() => new URLSearchParams(window.location.search).has("fps"));
  const { view, changeView } = table;
  const search = place === "search";
  const table3d = place === "mine" || place === "radu";
  const evening = place === "mine";
  const current = useMemo(() => (pressed ? runOwn(board) : 0), [pressed, board]);

  useTableGestures({
    surface, camera, view, insets,
    edges: [], shapes: [], terminals: [], bodies: {},
    cameraOnly: true,
    onView: !table3d || evening ? nothing : changeView,
    onDrag: nothing, onDrop: nothing, onTapTerminal: nothing, onTapWire: nothing, onTapPart: nothing, onTapTable: nothing,
  });

  const placeTags = useCallback(() => {
    const host = surface.current;
    if (!host) return;
    const put = (id: string, at: Vector3) => {
      const element = tags.current.get(id);
      if (!element) return;
      const p = toScreen(at, camera, { width: host.clientWidth, height: host.clientHeight });
      element.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
    };
    for (const id of TARGET_IDS) put(id, TARGETS[id].at);
    for (const [id, at] of Object.entries(SIGNS)) put(id, at);
    put("press0", LANTERN_BUTTON);
    put("press1", SECOND_BUTTON);
    put("knob", LANTERN_KNOB);
  }, [camera]);
  // Fiecare căutare pornește de la lumina de lângă tine, nu de unde a rămas data trecută.
  useEffect(() => {
    aim.current = null;
  }, [search]);
  // Etichetele abia apărute se așază după fiecare redesenare.
  useEffect(placeTags);
  const tagRef = (id: string) => (element: HTMLElement | null) => {
    if (element) tags.current.set(id, element);
    else tags.current.delete(id);
  };

  return (
    <>
      <div ref={surface} className="c3d-surface">
        <SceneCanvas camera={camera} shadows="percentage" frameloop={showFps ? "always" : "demand"}>
          {showFps && <FpsMeter output={fps} />}
          {search && <NightSearch insets={target} beam={light.beam} level={light.level} aim={aim} onFind={onFind} />}
          {place === "camp" && <Camp insets={target} lit={ALL_LIT} andrei={ANDREI_DIM} own={light.beam} />}
          {table3d && (
            <>
              <color attach="background" args={[WOOD]} />
              <LessonRig view={view} target={target} insets={insets} onFrame={placeTags} />
              <StageLights evening={evening} />
              <Table />
              <Lantern3D
                key={place}
                step={step}
                ledMax={OWN_LED_MAX_A}
                ledColor={place === "radu" ? "red" : color}
                reversed={place === "radu" && board.reversed}
                paint={place === "radu" ? RADU_PAINT : undefined}
                ohms={OHMS}
                current={step === 2 ? current : 0}
                pressed={pressed}
                clips={false}
                repaired={place !== "radu" || !board.gap}
                onSettled={onSettled}
              >
                {evening && dims && <group position={KNOB_ON_LANTERN}><Knob amount={amount} radius={0.21} /></group>}
                {evening && buttons.length > 1 && <group position={SECOND_AT} scale={SECOND_SCALE}><Button pressed={buttons[1]} /></group>}
              </Lantern3D>
              <Evening dark={evening} beam={light.beam} level={evening ? light.level : 0} />
            </>
          )}
        </SceneCanvas>
      </div>
      {search && <SearchTouch aim={aim} />}
      {table3d && signs && (
        <>
          <span ref={tagRef(board.reversed ? "ledRight" : "ledLeft")} key={`plus${board.reversed}`} className="c3d-tag c3d-tag--plus">+</span>
          <span ref={tagRef(board.reversed ? "ledLeft" : "ledRight")} key={`minus${board.reversed}`} className="c3d-tag">−</span>
          <span ref={tagRef("batLeft")} className="c3d-tag c3d-tag--plus">+</span>
          <span ref={tagRef("batRight")} className="c3d-tag">−</span>
        </>
      )}
      {table3d && touch.map((id) => (
        <button key={id} ref={tagRef(id)} type="button" className={`c3d-press${marked.includes(id) ? "" : " c3d-press--quiet"}`} aria-label={TARGETS[id].label} onClick={() => onTap(id)} />
      ))}
      {buttons.map((pressed, i) => (
        <button key={i} ref={tagRef(`press${i}`)} type="button" className={`c3d-press${pressed ? " c3d-press--quiet" : ""}`} aria-label={i ? "Al doilea buton" : "Butonul lanternei"} aria-pressed={pressed} onClick={() => onPress(i)} />
      ))}
      {evening && dims && <KnobTouch ref={tagRef("knob")} label="Butonul rotund al lanternei" amount={amount} onChange={onAmount} />}
      {showFps && <p ref={fps} className="c3d-fps c3d-fps--high" />}
    </>
  );
}
