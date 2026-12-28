import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { invalidate } from "@react-three/fiber";
import SceneCanvas from "../../../../../components/media/SceneCanvas";
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import Camp, { type CampLight } from "../camp/Camp";
import { LED_AT, SIDE_REACH } from "../layout";
import BoardParts from "../lamp/BoardParts";
import { LOOP_WIRES, runHeadlight } from "../lamp/lampCircuit";
import LessonRig from "../lesson/LessonRig";
import { POLES } from "../lesson/lessonBoard";
import { TAP_SLOP } from "../picking";
import Switch3D from "../pieces/Switch3D";
import { FpsMeter, StageLights, Table, WOOD } from "../TableStage";
import { useTableGestures } from "../useTableGestures";
import type { useTableView } from "../useTableView";
import { toScreen, type Insets, type ScreenPoint } from "../view";
import { specOf, wireShapes } from "../wires";
import NightRoad, { ROAD_BUTTON } from "./NightRoad";
import TurnLed, { type LegId } from "./TurnLed";
import "../circuit3d.css";

/** Scenele lecției 4: bicicleta pe drumul de noapte și circuitul farului, cu LED-ul care se ia în mână. */

export type BikePlace = "road" | "circuit" | "camp";

const SHAPES = wireShapes(LOOP_WIRES.map(specOf));
const LED_TOP = new Vector3(LED_AT.x, 0.7, LED_AT.z);
const nothing = () => {};
const TURN_PER_PX = 0.013;
/** Tras în sus cu atâția pixeli, LED-ul e aproape la loc */
const PULL_PX = 170;
/** De la cât tras în sus se așază singur când îi dai drumul */
const PLACE_AT = 0.3;
const LIT: CampLight[] = ["andrei", "ana", "mihai"];

export default function BikeStage({ camera: table, insets: target, place, on, reversed, held, guide, onPress, onHold, onPlace, onTurn }: {
  camera: ReturnType<typeof useTableView>;
  insets: Insets;
  place: BikePlace;
  /** Butonul farului */
  on: boolean;
  /** LED-ul e pus invers */
  reversed: boolean;
  held: boolean;
  /** Arată cu un inel ce se poate atinge */
  guide: boolean;
  onPress: () => void;
  onHold: () => void;
  /** L-a tras în sus, spre locul lui */
  onPlace: () => void;
  onTurn: (reversed: boolean) => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const fps = useRef<HTMLParagraphElement>(null);
  const tags = useRef(new Map<string, HTMLElement>());
  const insets = useRef<Insets>({ top: 0, bottom: 0 });
  const [camera] = useState(() => Object.assign(new PerspectiveCamera(), { manual: true }));
  const [showFps] = useState(() => new URLSearchParams(window.location.search).has("fps"));
  const { view, changeView } = table;
  // Curentul pornește abia când picioarele ating capetele.
  const [resting, setResting] = useState(!held);
  const closed = on && !held && (place === "road" || resting);
  const run = useMemo(() => runHeadlight(closed, reversed), [closed, reversed]);

  /* ── LED-ul: se întoarce ca un titirez, iar la final se așază pe jumătatea de tur cea mai apropiată ── */
  const turn = useRef({ now: reversed ? Math.PI : 0, to: reversed ? Math.PI : 0 });
  const pull = useRef({ now: 0, to: 0 });
  const finger = useRef<{ id: number; x: number; start: ScreenPoint; mode: "turn" | "pull" | null } | null>(null);
  useEffect(() => {
    // Lecția a trecut la alt pas: LED-ul se întoarce cum cere pasul.
    if (Math.abs(Math.round(turn.current.to / Math.PI) % 2) === (reversed ? 1 : 0)) return;
    turn.current.to = reversed ? Math.PI : 0;
    invalidate();
  }, [reversed]);
  useEffect(() => {
    pull.current.to = 0;
    invalidate();
  }, [held]);
  const settle = (half: number) => {
    turn.current.to = half * Math.PI;
    invalidate();
    onTurn(half % 2 !== 0);
  };
  const half = () => Math.round(turn.current.to / Math.PI);
  const move = (e: PointerEvent) => {
    const last = finger.current;
    if (last?.id !== e.pointerId) return;
    if (!last.mode) {
      const dx = e.clientX - last.start.x;
      const dy = e.clientY - last.start.y;
      if (Math.hypot(dx, dy) < TAP_SLOP) return;
      last.mode = -dy > Math.abs(dx) ? "pull" : "turn";
    }
    if (last.mode === "pull") pull.current.to = MathUtils.clamp((last.start.y - e.clientY) / PULL_PX, 0, 1);
    else turn.current.to += (e.clientX - last.x) * TURN_PER_PX;
    last.x = e.clientX;
    invalidate();
  };
  const release = (placing: boolean) => {
    const last = finger.current;
    if (!last) return;
    finger.current = null;
    if (last.mode === "pull") {
      if (placing && pull.current.to > PLACE_AT) onPlace();
      else {
        pull.current.to = 0;
        invalidate();
      }
    } else settle(half());
  };

  useTableGestures({
    surface, camera, view, insets,
    edges: [], shapes: [], terminals: [], bodies: {},
    cameraOnly: true,
    onView: place === "circuit" ? changeView : nothing,
    onDrag: nothing, onDrop: nothing, onTapTerminal: nothing, onTapWire: nothing, onTapPart: nothing, onTapTable: nothing,
  });

  /* ── Etichetele și țintele ── */
  const put = useCallback((id: string, at: Vector3) => {
    const host = surface.current;
    const element = tags.current.get(id);
    if (!host || !element) return;
    const p = toScreen(at, camera, { width: host.clientWidth, height: host.clientHeight });
    element.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
  }, [camera]);
  const placeTags = useCallback(() => {
    if (place === "road") put("press", ROAD_BUTTON);
    if (place === "circuit") {
      put("led", LED_TOP);
      put("batteryPlus", POLES.plus);
      put("batteryMinus", POLES.minus);
    }
  }, [place, put]);
  const onLegs = useCallback((points: Record<LegId, Vector3>) => {
    put("plus", points.plus);
    put("minus", points.minus);
  }, [put]);
  useEffect(placeTags, [placeTags, held]);
  // Etichetele abia apărute se așază la primul cadru.
  useEffect(() => invalidate(), [held, place]);
  const tagRef = (id: string) => (element: HTMLElement | null) => {
    if (element) tags.current.set(id, element);
    else tags.current.delete(id);
  };

  return (
    <>
      <div ref={surface} className="c3d-surface">
        <SceneCanvas camera={camera} shadows="percentage" frameloop={showFps ? "always" : "demand"}>
          {showFps && <FpsMeter output={fps} />}
          {place === "camp" && <Camp insets={target} lit={LIT} />}
          {place === "road" && <NightRoad insets={target} lit={run.ledCurrent > 0} onFrame={placeTags} />}
          {place === "circuit" && (
            <>
              <color attach="background" args={[WOOD]} />
              <LessonRig view={view} target={target} insets={insets} onFrame={placeTags} />
              <StageLights />
              <Table />
              <BoardParts
                run={run}
                shapes={SHAPES}
                led={<TurnLed held={held} turn={turn} pull={pull} onRest={setResting} current={run.ledCurrent} view={view} insets={insets} onLegs={onLegs} />}
              >
                <Switch3D variant="B" on={on} reach={SIDE_REACH} />
              </BoardParts>
            </>
          )}
        </SceneCanvas>
      </div>
      {place === "road" && (
        <button ref={tagRef("press")} type="button" className={`c3d-press${guide ? "" : " c3d-press--quiet"}`} aria-label="Butonul farului" aria-pressed={on} onClick={onPress} />
      )}
      {place === "circuit" && held && (
        <div
          className="c3d-surface c3d-turn"
          role="button"
          tabIndex={0}
          aria-label="Întoarce LED-ul"
          onPointerDown={(e) => {
            finger.current = { id: e.pointerId, x: e.clientX, start: { x: e.clientX, y: e.clientY }, mode: null };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={move}
          onPointerUp={() => release(true)}
          onPointerCancel={() => release(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              onPlace();
              return;
            }
            const by = { Enter: 1, " ": 1, ArrowRight: 1, ArrowLeft: -1 }[e.key];
            if (!by) return;
            e.preventDefault();
            settle(half() + by);
          }}
        />
      )}
      {place === "circuit" && (
        <>
          <span ref={tagRef("plus")} className="c3d-tag c3d-tag--plus">+{held && <span className="c3d-tag-word"> lung</span>}</span>
          <span ref={tagRef("minus")} className="c3d-tag">−{held && <span className="c3d-tag-word"> scurt</span>}</span>
          <span ref={tagRef("batteryPlus")} className="c3d-tag c3d-tag--plus">+</span>
          <span ref={tagRef("batteryMinus")} className="c3d-tag">−</span>
          {!held && <button ref={tagRef("led")} type="button" className={`c3d-press${guide ? "" : " c3d-press--quiet"}`} aria-label="Ia LED-ul în mână" onClick={onHold} />}
        </>
      )}
      {showFps && <p ref={fps} className="c3d-fps c3d-fps--high" />}
    </>
  );
}
