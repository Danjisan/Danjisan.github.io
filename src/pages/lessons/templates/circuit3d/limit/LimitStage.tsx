import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerspectiveCamera, Vector3 } from "three";
import Camp, { type CampLight } from "../camp/Camp";
import BoardParts from "../lamp/BoardParts";
import KnobTouch from "../lamp/KnobTouch";
import { LOOP_WIRES } from "../lamp/lampCircuit";
import Evening from "../lantern/Evening";
import Lantern3D from "../lantern/Lantern3D";
import { LANTERN_FRAME, place as placeOn, poseAt } from "../lantern/lanternLayout";
import { OHMS as LANTERN_OHMS } from "../lantern/repair";
import { LED_AT, LED_REACH, RESISTOR_AT, SIDE_REACH, SWITCH_AT } from "../layout";
import LessonRig from "../lesson/LessonRig";
import Led3D from "../pieces/Led3D";
import { ledLight } from "../pieces/ledSpec";
import Potentiometer3D, { Knob } from "../pieces/Potentiometer3D";
import Switch3D from "../pieces/Switch3D";
import { FpsMeter, StageLights, Table, WOOD } from "../TableStage";
import { useTableGestures } from "../useTableGestures";
import type { useTableView } from "../useTableView";
import { toScreen, type Insets } from "../view";
import { specOf, wireShapes } from "../wires";
import { BARE_WIRES, LED_MAX_A, runDimmer, runLanternDimmer, runSwitch } from "./limitCircuit";
import Smoke from "./Smoke";
import "../circuit3d.css";

/** Scenele lecției 5: masa pe care se arde un LED, potențiometrul și lanterna lui Andrei cu buton rotund. */

export type LimitPlace = "burn" | "pot" | "lantern" | "camp";
export type LimitTarget = "switch" | "led" | "slot";

const WITH_RESISTOR = wireShapes(LOOP_WIRES.map(specOf));
const WITHOUT = wireShapes(BARE_WIRES.map(specOf));
const nothing = () => {};
const LIT: CampLight[] = ["andrei", "ana", "mihai"];
/** Lumina lanternei cu butonul dat la maximum: atunci bate ca în lecția 2 */
const FULL = ledLight(runLanternDimmer(true, 1), LED_MAX_A).level;

/** Butonul rotund stă pe spatele lanternei, lângă cap. */
const ON_LANTERN = new Vector3(0, 0.33, -0.85);
const LANTERN_KNOB = placeOn(ON_LANTERN.clone().add(new Vector3(0, 0.15, 0)), LANTERN_FRAME);
const TAIL = poseAt("button", 0);
const LANTERN_BUTTON = placeOn(new Vector3(0, 0.16, 0), TAIL);
const TARGETS: Record<LimitTarget, { at: Vector3; label: string }> = {
  switch: { at: new Vector3(SWITCH_AT.x, 0.3, SWITCH_AT.z), label: "Întrerupătorul" },
  led: { at: new Vector3(LED_AT.x, 0.7, LED_AT.z), label: "Pune un LED nou" },
  slot: { at: new Vector3(RESISTOR_AT.x, 0.2, RESISTOR_AT.z), label: "Pune rezistorul" },
};
const POT_KNOB = { closed: new Vector3(SWITCH_AT.x, 0.45, SWITCH_AT.z), open: new Vector3(SWITCH_AT.x, 0.15, SWITCH_AT.z) };

export default function LimitStage({ camera: table, insets: target, place, on, resistor, burned, led, amount, open, targets, onTap, onAmount, onPress }: {
  camera: ReturnType<typeof useTableView>;
  insets: Insets;
  place: LimitPlace;
  /** Întrerupătorul de pe masă sau butonul lanternei */
  on: boolean;
  resistor: boolean;
  burned: boolean;
  /** Al câtelea LED e pe masă */
  led: number;
  /** Cât e dat butonul rotund, 0…1 */
  amount: number;
  /** Potențiometrul e fără capac */
  open: boolean;
  /** Ce se poate atinge acum pe masă */
  targets: LimitTarget[];
  onTap: (target: LimitTarget) => void;
  onAmount: (amount: number) => void;
  onPress: () => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const fps = useRef<HTMLParagraphElement>(null);
  const tags = useRef(new Map<string, HTMLElement>());
  const insets = useRef<Insets>({ top: 0, bottom: 0 });
  const [camera] = useState(() => Object.assign(new PerspectiveCamera(), { manual: true }));
  const [showFps] = useState(() => new URLSearchParams(window.location.search).has("fps"));
  const { view, changeView } = table;
  const lantern = place === "lantern";
  const run = useMemo(
    () => (place === "pot" ? runDimmer(amount) : runSwitch(place === "burn" && on && !burned, resistor)),
    [place, amount, on, burned, resistor],
  );
  const lanternLight = useMemo(() => ledLight(runLanternDimmer(on, amount), LED_MAX_A).level / FULL, [on, amount]);

  useTableGestures({
    surface, camera, view, insets,
    edges: [], shapes: [], terminals: [], bodies: {},
    cameraOnly: true,
    onView: lantern || place === "camp" ? nothing : changeView,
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
    for (const [id, { at }] of Object.entries(TARGETS)) put(id, at);
    put("press", LANTERN_BUTTON);
    put("knob", lantern ? LANTERN_KNOB : open ? POT_KNOB.open : POT_KNOB.closed);
  }, [camera, lantern, open]);
  const shown = targets.join();
  useEffect(placeTags, [placeTags, place, shown]);
  const tagRef = (id: string) => (element: HTMLElement | null) => {
    if (element) tags.current.set(id, element);
    else tags.current.delete(id);
  };

  return (
    <>
      <div ref={surface} className="c3d-surface">
        <Canvas camera={camera} dpr={[1, 2]} shadows="percentage" frameloop={showFps ? "always" : "demand"}>
          {showFps && <FpsMeter output={fps} />}
          {place === "camp" ? (
            <Camp insets={target} lit={LIT} andrei={lanternLight} />
          ) : (
            <>
              <color attach="background" args={[WOOD]} />
              <LessonRig view={view} target={target} insets={insets} onFrame={placeTags} />
              <StageLights evening={lantern} />
              <Table />
            </>
          )}
          {lantern && (
            <>
              <Lantern3D step={0} ledMax={LED_MAX_A} ohms={LANTERN_OHMS} current={0} pressed={on} clips={false} repaired onSettled={nothing} />
              <group position={LANTERN_FRAME.position} quaternion={LANTERN_FRAME.turn}>
                <group position={ON_LANTERN}><Knob amount={amount} radius={0.21} /></group>
              </group>
              <Evening dark level={lanternLight} />
            </>
          )}
          {(place === "burn" || place === "pot") && (
            <BoardParts
              run={run}
              shapes={resistor ? WITH_RESISTOR : WITHOUT}
              bare={!resistor}
              danger={run.tooMuch}
              led={
                <group key={led} position={[LED_AT.x, 0, LED_AT.z]}>
                  <Led3D variant="B" currentA={run.ledCurrent} maxA={LED_MAX_A} burned={burned} reach={LED_REACH} />
                  {burned && <group position={[0, 0.95, 0]}><Smoke /></group>}
                </group>
              }
            >
              {place === "pot"
                ? <Potentiometer3D amount={amount} open={open} current={run.wires.get("w1") ?? 0} />
                : <Switch3D variant="B" on={on} reach={SIDE_REACH} />}
            </BoardParts>
          )}
        </Canvas>
      </div>
      {place === "burn" && targets.map((id) => (
        <button key={id} ref={tagRef(id)} type="button" className="c3d-press" aria-label={TARGETS[id].label} aria-pressed={id === "switch" ? on : undefined} onClick={() => onTap(id)} />
      ))}
      {lantern && <button ref={tagRef("press")} type="button" className={`c3d-press${on ? " c3d-press--quiet" : ""}`} aria-label="Butonul lanternei" aria-pressed={on} onClick={onPress} />}
      {(place === "pot" || lantern) && <KnobTouch ref={tagRef("knob")} label={lantern ? "Butonul rotund al lanternei" : "Butonul potențiometrului"} wide={place === "pot" && open} amount={amount} onChange={onAmount} />}
      {showFps && <p ref={fps} className="c3d-fps c3d-fps--high" />}
    </>
  );
}
