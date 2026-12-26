import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { Canvas, invalidate, useFrame, useThree } from "@react-three/fiber";
import { MathUtils, PerspectiveCamera, Quaternion, Vector3, type Group } from "three";
import type { CircuitEdge, CircuitTerminalRef } from "../../circuit/types";
import { Ring } from "../TableScene";
import { FpsMeter, StageLights, Table, WOOD } from "../TableStage";
import Wire3D from "../Wire3D";
import { useCalm } from "../calm";
import { LED_AT, LED_REACH, SIDE_REACH, TERMINAL_Y, terminalKey } from "../layout";
import Led3D from "../pieces/Led3D";
import Resistor3D from "../pieces/Resistor3D";
import { carriedPoint, useTableGestures, type WireDrag } from "../useTableGestures";
import type { useTableView } from "../useTableView";
import { applyView, toScreen, type Insets, type View } from "../view";
import { canConnect, specOf, wireShapes, type WireSpec } from "../wires";
import HeldBattery, { handStart, type TagId } from "./HeldBattery";
import { LED_MAX_A, LESSON_BODIES, LESSON_RESISTOR_AT, LESSON_TERMINALS, LOCKED, POLES, RESISTOR_OHMS, lessonTerminalAt, type LessonRun } from "./lessonBoard";
import "../circuit3d.css";

/** Masa lecției: aceeași scenă de la primul pas la ultimul, ca să nu se reîncarce nimic între ei. */

const DRAG_ID = "drag";
const nothing = () => {};
const same = (a: CircuitTerminalRef, b: CircuitTerminalRef) => terminalKey(a) === terminalKey(b);

/** Camera, cu locul lăsat de interfață: când textul crește, scena se mută lin, nu sare. */
function Rig({ view, target, insets, onFrame }: { view: RefObject<View>; target: Insets; insets: RefObject<Insets>; onFrame: () => void }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const ready = useRef(false);
  useEffect(() => invalidate(), [target]);
  useFrame(({ size }, dt) => {
    const now = insets.current;
    const k = ready.current ? 1 - Math.exp(-9 * Math.min(dt, 0.05)) : 1;
    // Prima măsurătoare se aplică direct
    if (target.top > 0) ready.current = true;
    const next = { top: MathUtils.lerp(now.top, target.top, k), bottom: MathUtils.lerp(now.bottom, target.bottom, k) };
    const near = Math.abs(next.top - target.top) + Math.abs(next.bottom - target.bottom) < 0.5;
    insets.current = near ? target : next;
    applyView(camera, view.current, { ...size, insets: insets.current });
    if (!near) invalidate();
  }, -2);
  // La urmă, după ce s-au mișcat toate: etichetele HTML urmează scena.
  useFrame(onFrame, -0.5);
  return null;
}

/** Restul circuitului intră pe masă dinspre spate. */
function Arriving({ here, onArrived, children }: { here: boolean; onArrived: (arrived: boolean) => void; children: React.ReactNode }) {
  const group = useRef<Group>(null);
  useCalm(here ? 1 : 0, (value) => {
    if (!group.current) return;
    group.current.visible = value > 0;
    group.current.position.z = -9 * (1 - MathUtils.smoothstep(value, 0, 1));
    onArrived(value === 1);
  });
  return <group ref={group}>{children}</group>;
}

export interface LessonStageProps {
  camera: ReturnType<typeof useTableView>;
  insets: Insets;
  /** Doar bateria pe masă, încă nelegată */
  alone: boolean;
  held: boolean;
  evening: boolean;
  edges: CircuitEdge[];
  run: LessonRun;
  /** Elevul poate pune un fir */
  wiring: boolean;
  /** Capetele scoase în evidență după răspuns */
  marked: readonly CircuitTerminalRef[];
  pending: CircuitTerminalRef | null;
  onPending: (at: CircuitTerminalRef | null) => void;
  onConnect: (from: CircuitTerminalRef, to: CircuitTerminalRef) => void;
  onRemove: () => void;
  onTapBattery: () => void;
}

export default function LessonStage({ camera: table, insets: target, alone, held, evening, edges, run, wiring, marked, pending, onPending, onConnect, onRemove, onTapBattery }: LessonStageProps) {
  const surface = useRef<HTMLDivElement>(null);
  const fps = useRef<HTMLParagraphElement>(null);
  const tags = useRef<Partial<Record<TagId, HTMLSpanElement | null>>>({});
  const tagPoints = useRef<Record<TagId, Vector3> | null>(null);
  const insets = useRef<Insets>({ top: 0, bottom: 0 });
  const turn = useRef(handStart());
  const [camera] = useState(() => Object.assign(new PerspectiveCamera(), { manual: true }));
  const [showFps] = useState(() => new URLSearchParams(window.location.search).has("fps"));
  const [arrived, setArrived] = useState(!alone);
  const [drag, setDrag] = useState<WireDrag | null>(null);
  const { view, changeView } = table;

  /* ── Firele, cu cel ținut în mână ── */
  const dragId = drag && (drag.moving?.id ?? DRAG_ID);
  const shapes = useMemo(() => {
    const specs: WireSpec[] = edges.map(specOf);
    if (drag) {
      const free = drag.target ? { terminal: drag.target } : { free: carriedPoint(drag, lessonTerminalAt) };
      const spec = drag.moving && specs.find((s) => s.id === drag.moving?.id);
      if (spec && drag.moving) spec[drag.moving.end] = free;
      else specs.push({ id: DRAG_ID, from: { terminal: drag.fixed }, to: free });
    }
    return wireShapes(specs, lessonTerminalAt);
  }, [edges, drag]);
  const from = drag?.fixed ?? pending;
  /** Cât e un fir în mână sau piesele abia vin, curentul stă. */
  const flows = arrived && !drag?.moving;
  const amps = (current: number) => (flows ? current : 0);

  useTableGestures({
    surface,
    camera,
    view,
    edges,
    shapes,
    insets,
    terminals: LESSON_TERMINALS,
    bodies: LESSON_BODIES,
    locked: LOCKED,
    cameraOnly: !wiring && !alone,
    onView: evening ? nothing : changeView,
    onDrag: (next) => {
      if (!wiring) return;
      setDrag(next);
      if (next) onPending(null);
    },
    onDrop: ({ fixed, target: to }) => {
      if (!wiring) return;
      if (to) onConnect(fixed, to);
      else if (drag?.moving) onRemove();
    },
    onTapTerminal: (at) => {
      if (alone) onTapBattery();
      if (!wiring) return;
      if (pending && same(pending, at)) onPending(null);
      else if (pending && canConnect(edges, pending, at)) onConnect(pending, at);
      else onPending(at);
    },
    onTapWire: nothing,
    onTapPart: (part) => {
      if (alone && part === "bat") onTapBattery();
    },
    onTapTable: () => onPending(null),
  });

  const placeTags = useCallback(() => {
    const host = surface.current;
    if (!host || !tagPoints.current) return;
    const size = { width: host.clientWidth, height: host.clientHeight };
    for (const id of ["plus", "minus"] as const) {
      const element = tags.current[id];
      if (!element) continue;
      const at = toScreen(held ? tagPoints.current[id] : POLES[id], camera, size);
      element.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
    }
  }, [camera, held]);
  const onTags = useCallback((points: Record<TagId, Vector3>) => {
    tagPoints.current = points;
    placeTags();
  }, [placeTags]);

  useEffect(placeTags, [placeTags, arrived]);

  /* ── Bateria în mână: un deget o rotește ── */
  const finger = useRef<{ id: number; x: number; y: number } | null>(null);
  const onHandMove = (e: ReactPointerEvent) => {
    const last = finger.current;
    if (!last || last.id !== e.pointerId) return;
    turn.current
      .premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (e.clientX - last.x) * 0.011))
      .premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (e.clientY - last.y) * 0.011))
      .normalize();
    finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    invalidate();
  };
  useEffect(() => {
    if (held) turn.current = handStart();
  }, [held]);

  return (
    <>
      <div ref={surface} className="c3d-surface">
        <Canvas camera={camera} dpr={[1, 2]} shadows="percentage" frameloop={showFps ? "always" : "demand"}>
          <color attach="background" args={[WOOD]} />
          <Rig view={view} target={target} insets={insets} onFrame={placeTags} />
          {showFps && <FpsMeter output={fps} />}
          <StageLights evening={evening} />
          <Table />
          <HeldBattery
            held={held}
            turn={turn}
            view={view}
            insets={insets}
            cap={!alone}
            current={amps(run.batteryCurrent)}
            danger={run.short}
            onTags={onTags}
          />
          <Arriving here={!alone} onArrived={setArrived}>
            <group position={[LESSON_RESISTOR_AT.x, TERMINAL_Y, LESSON_RESISTOR_AT.z]} rotation={[0, Math.PI / 2, 0]}>
              <Resistor3D variant="A" ohms={RESISTOR_OHMS} current={amps(-(run.wires.get("w2") ?? 0))} danger={run.short} reach={SIDE_REACH} />
            </group>
            <group position={[LED_AT.x, 0, LED_AT.z]}>
              <Led3D variant="B" currentA={amps(run.ledCurrent)} maxA={LED_MAX_A} burned={false} reach={LED_REACH} />
            </group>
            {LESSON_TERMINALS.map((t) => (
              <mesh key={terminalKey(t)} position={t.position} castShadow>
                <sphereGeometry args={[0.085, 16, 12]} />
                <meshStandardMaterial color="#e9c46a" metalness={0.5} roughness={0.35} />
              </mesh>
            ))}
            {shapes.map((shape) => (
              <Wire3D
                key={shape.id}
                shape={shape}
                current={shape.id === dragId ? 0 : amps(run.wires.get(shape.id) ?? 0)}
                danger={run.short}
                selected={false}
                held={shape.id === dragId ? (drag?.moving?.end ?? "to") : undefined}
              />
            ))}
          </Arriving>
          {LESSON_TERMINALS.map((t) => {
            const mode = drag?.target && same(drag.target, t)
              ? "target"
              : from && same(from, t)
                ? "start"
                : (from && canConnect(edges, from, t, drag?.moving?.id)) || marked.some((m) => same(m, t))
                  ? "open"
                  : null;
            return mode && <Ring key={terminalKey(t)} at={t.position} mode={mode} />;
          })}
        </Canvas>
      </div>
      {held && (
        <div
          className="c3d-surface"
          onPointerDown={(e) => {
            finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          }}
          onPointerMove={onHandMove}
          onPointerUp={() => (finger.current = null)}
          onPointerCancel={() => (finger.current = null)}
        />
      )}
      {(held || arrived) && (
        <>
          <span ref={(el) => void (tags.current.plus = el)} className="c3d-tag c3d-tag--plus">+</span>
          <span ref={(el) => void (tags.current.minus = el)} className="c3d-tag">−</span>
        </>
      )}
      {showFps && <p ref={fps} className="c3d-fps c3d-fps--high" />}
    </>
  );
}
