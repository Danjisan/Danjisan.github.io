import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SceneCanvas from "../../../../../components/media/SceneCanvas";
import { PerspectiveCamera, Vector3 } from "three";
import Camp, { type CampLight } from "../camp/Camp";
import { SIDE_REACH, SWITCH_AT } from "../layout";
import LessonRig from "../lesson/LessonRig";
import Switch3D from "../pieces/Switch3D";
import { FpsMeter, StageLights, Table, WOOD } from "../TableStage";
import { carriedPoint, useTableGestures, type WireDrag } from "../useTableGestures";
import type { useTableView } from "../useTableView";
import { toScreen, type Insets } from "../view";
import { specOf, wireShapes, type WireEnd } from "../wires";
import BoardParts from "./BoardParts";
import GapTable, { objectAt } from "./GapTable";
import KnobTouch from "./KnobTouch";
import Lamp3D, { KNOB_AT, ROCKER_AT, lampLevel } from "./Lamp3D";
import { BYPASS, GAP_IDS, GAP_OBJECTS, LOOP_WIRES, runLamp, type GapObject } from "./lampCircuit";
import TentInside, { inTent } from "./TentInside";
import "../circuit3d.css";

/** Scenele lecției 3: masa cu pionezele, cortul Anei, masa cu circuitul lămpii și tabăra. */

export type LampPlace = "gap" | "tent" | "circuit" | "camp";

/** Firul scos: capătul desprins și unde a rămas */
export interface PulledWire {
  end: WireEnd;
  at: Vector3;
}

const LIT: CampLight[] = ["andrei", "ana"];
const LOCKED: ReadonlySet<string> = new Set(LOOP_WIRES.map((w) => w.id));
const ALL_WIRES = [...LOOP_WIRES, BYPASS];
const SWITCH_TOP = new Vector3(SWITCH_AT.x, 0.3, SWITCH_AT.z);
const nothing = () => {};

export default function LampStage({ camera: table, insets: target, place, object, on, lit, amount, pulled, marked, guide, onObject, onSwitch, onKnob, onPull, onTapWire }: {
  camera: ReturnType<typeof useTableView>;
  insets: Insets;
  place: LampPlace;
  object: GapObject | null;
  on: boolean;
  /** Lampa din cort chiar luminează */
  lit: boolean;
  amount: number;
  pulled: PulledWire | null;
  marked: boolean;
  /** Ce arată inelul: lucrul pe care îl cere pasul */
  guide: "switch" | "knob" | null;
  onObject: (object: GapObject) => void;
  onSwitch: () => void;
  /** Lipsește = butonul rotativ nu se învârte încă */
  onKnob?: (amount: number) => void;
  onPull: (wire: PulledWire) => void;
  onTapWire: (id: string) => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const fps = useRef<HTMLParagraphElement>(null);
  const tags = useRef(new Map<string, HTMLElement>());
  const insets = useRef<Insets>({ top: 0, bottom: 0 });
  // Camera e așezată de scene; R3F nu trebuie să-i schimbe proporțiile.
  const [camera] = useState(() => Object.assign(new PerspectiveCamera(), { manual: true }));
  const [showFps] = useState(() => new URLSearchParams(window.location.search).has("fps"));
  const [drag, setDrag] = useState<WireDrag | null>(null);
  const { view, changeView } = table;

  /* ── Circuitul lămpii ── */
  const held = place === "circuit" && drag?.moving?.id === BYPASS.id ? { ...drag.moving, at: carriedPoint(drag) } : null;
  const off = held ?? pulled;
  const bypassed = !off;
  const run = useMemo(() => runLamp(on, bypassed), [on, bypassed]);
  const shapes = useMemo(() => {
    const bypass = specOf(BYPASS);
    return wireShapes([...LOOP_WIRES.map(specOf), off ? { ...bypass, [off.end]: { free: off.at } } : bypass]);
  }, [off]);

  const searching = place === "circuit" && !pulled;
  useTableGestures({
    surface,
    camera,
    view,
    edges: searching ? ALL_WIRES : [],
    shapes: searching ? shapes : [],
    insets,
    // Fără capete: firul se poate doar scoate, nu și prinde în alt loc.
    terminals: [],
    bodies: {},
    locked: LOCKED,
    cameraOnly: !searching,
    onView: place === "gap" || place === "circuit" ? changeView : nothing,
    onDrag: setDrag,
    onDrop: (d) => {
      if (d.moving) onPull({ end: d.moving.end, at: d.free });
    },
    onTapTerminal: nothing,
    onTapWire,
    onTapPart: nothing,
    onTapTable: nothing,
  });

  /* ── Țintele de pe obiecte ── */
  const placeTags = useCallback(() => {
    const host = surface.current;
    if (!host) return;
    const size = { width: host.clientWidth, height: host.clientHeight };
    const put = (id: string, at: Vector3) => {
      const element = tags.current.get(id);
      if (!element) return;
      const p = toScreen(at, camera, size);
      element.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
    };
    if (place === "gap") for (const id of GAP_IDS) put(id, objectAt(id, object === id));
    if (place === "circuit") put("switch", SWITCH_TOP);
    if (place === "tent") {
      put("switch", inTent(ROCKER_AT));
      put("knob", inTent(KNOB_AT));
    }
  }, [camera, place, object]);
  const knobbed = Boolean(onKnob);
  useEffect(placeTags, [placeTags, knobbed]);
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
          {place === "tent" && (
            <TentInside insets={target} level={lampLevel(lit, amount)} onFrame={placeTags}>
              <Lamp3D on={on} lit={lit} amount={amount} />
            </TentInside>
          )}
          {(place === "gap" || place === "circuit") && (
            <>
              <color attach="background" args={[WOOD]} />
              <LessonRig view={view} target={target} insets={insets} onFrame={placeTags} />
              <StageLights />
              <Table />
              {place === "gap" ? (
                <GapTable object={object} />
              ) : (
                <BoardParts run={run} color="yellow" shapes={shapes} marked={marked && !off ? BYPASS.id : null} held={held ? { id: BYPASS.id, end: held.end } : undefined}>
                  <Switch3D variant="B" on={on} reach={SIDE_REACH} />
                </BoardParts>
              )}
            </>
          )}
        </SceneCanvas>
      </div>
      {place === "gap" && GAP_IDS.map((id) => (
        <button
          key={id}
          ref={tagRef(id)}
          type="button"
          className="c3d-grab"
          aria-label={GAP_OBJECTS[id].name}
          aria-pressed={object === id}
          // Și dacă tragi de obiect, nu doar dacă îl atingi; `click` rămâne pentru tastatură.
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerUp={() => onObject(id)}
          onClick={(e) => e.detail === 0 && onObject(id)}
        />
      ))}
      {(place === "tent" || place === "circuit") && (
        <button
          ref={tagRef("switch")}
          type="button"
          className={`c3d-press${guide === "switch" ? "" : " c3d-press--quiet"}`}
          aria-label="Întrerupătorul lămpii"
          aria-pressed={on}
          onClick={onSwitch}
        />
      )}
      {place === "tent" && onKnob && <KnobTouch ref={tagRef("knob")} amount={amount} onChange={onKnob} />}
      {showFps && <p ref={fps} className="c3d-fps c3d-fps--high" />}
    </>
  );
}
