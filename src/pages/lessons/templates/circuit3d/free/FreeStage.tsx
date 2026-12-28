import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invalidate } from "@react-three/fiber";
import SceneCanvas from "../../../../../components/media/SceneCanvas";
import { Trash2 } from "lucide-react";
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import type { CircuitTerminalRef } from "../../circuit/types";
import { TERMINAL_Y, terminalKey, type Terminal } from "../layout";
import KnobTouch from "../lamp/KnobTouch";
import LessonRig from "../lesson/LessonRig";
import { deleteSpot } from "../picking";
import { OWN_LED_MAX_A } from "../own/ownCircuit";
import { Ring } from "../TableScene";
import { FpsMeter, StageLights, Table, WOOD } from "../TableStage";
import { carriedPoint, useTableGestures, type WireDrag } from "../useTableGestures";
import type { useTableView } from "../useTableView";
import { onPlane, toScreen, type Insets } from "../view";
import Wire3D from "../Wire3D";
import { canConnect, specOf, wireShapes, type WireSpec } from "../wires";
import { PartsBox, Piece } from "./FreePieces";
import TurnButton from "./TurnButton";
import { FIT, POT, ROAM, SLOTS, bodyOf, colorOf, gripSpots, heldAt, lookupIn, nextTurn, poseOf, settleTurn, takeFrom, terminalsOf, type FreeKind, type FreePart } from "./freeTable";
import type { useFreeTable } from "./useFreeTable";
import "../circuit3d.css";

/** Masa liberă: tragi piese din cutie, le legi cu fire, le muți și le întorci. */

/** Raza butonului portocaliu */
const KNOB_RADIUS = 0.3 * POT.scale;
const DRAG_ID = "drag";
const FROM_BOX = "box:";
const same = (a: CircuitTerminalRef, b: CircuitTerminalRef) => terminalKey(a) === terminalKey(b);
const BOX_BODIES = Object.fromEntries(SLOTS.map((s) => [FROM_BOX + s.kind, { min: new Vector3(s.minX, 0, s.minZ), max: new Vector3(s.maxX, 0.25, s.maxZ) }]));

export default function FreeStage({ camera: table, insets: target, board, mark }: {
  camera: ReturnType<typeof useTableView>;
  insets: Insets;
  board: ReturnType<typeof useFreeTable>;
  /** Capătul arătat de ajutor */
  mark: Terminal | null;
}) {
  const { edges, run, chosen, setChosen } = board;
  const surface = useRef<HTMLDivElement>(null);
  const fps = useRef<HTMLParagraphElement>(null);
  const tags = useRef(new Map<string, HTMLElement>());
  const insets = useRef<Insets>({ top: 0, bottom: 0 });
  const [camera] = useState(() => Object.assign(new PerspectiveCamera(), { manual: true }));
  const [showFps] = useState(() => new URLSearchParams(window.location.search).has("fps"));
  const [drag, setDrag] = useState<WireDrag | null>(null);
  const [pending, setPending] = useState<CircuitTerminalRef | null>(null);
  const [wireId, setWireId] = useState<string | null>(null);
  /** Piesa din mână; `source` = de unde a pornit gestul, compartimentul sau chiar ea */
  const [held, setHeld] = useState<{ id: string; source: string; at: { x: number; z: number } } | null>(null);
  /** Iconița de rotire: stă pe loc cât timp piesa e aleasă, ca să poți apăsa repede de mai multe ori */
  const [grip, setGrip] = useState<{ home: { x: number; z: number }; spot: Vector3 } | null>(null);
  /** Unghiul piesei alese, cât o rotești cu degetul */
  const [turning, setTurning] = useState<number | null>(null);
  const { view, changeView } = table;

  const parts = useMemo(() => board.parts.map((p): FreePart => {
    if (p.id === held?.id) return { ...p, at: held.at };
    return p.id === chosen && turning !== null ? { ...p, turn: turning } : p;
  }), [board.parts, held, chosen, turning]);
  const terminals = useMemo(() => parts.flatMap(terminalsOf), [parts]);
  const bodies = useMemo(() => ({ ...BOX_BODIES, ...Object.fromEntries(parts.filter((p) => p.at).map((p) => [p.id, bodyOf(p)])) }), [parts]);
  const poses = useMemo(() => new Map(parts.map((p) => [p.id, poseOf(p)])), [parts]);
  const selected = parts.find((p) => p.id === chosen && p.at) ?? null;
  /** Butoanele care se pot învârti acum; cel al piesei din mână așteaptă. */
  const pots = useMemo(() => parts.filter((p) => p.kind === "pot" && p.at && p.id !== held?.id), [parts, held?.id]);
  const danger = run.shortCircuited || run.ledOvercurrent.size > 0;

  /* ── Firele, cu cel ținut în mână ── */
  const dragId = drag && (drag.moving?.id ?? DRAG_ID);
  const shapes = useMemo(() => {
    const lookup = lookupIn(terminals);
    const specs: WireSpec[] = edges.map(specOf);
    if (drag) {
      const free = drag.target ? { terminal: drag.target } : { free: carriedPoint(drag, lookup) };
      const { moving } = drag;
      const spec = moving && specs.find((s) => s.id === moving.id);
      if (moving && spec) spec[moving.end] = free;
      else specs.push({ id: DRAG_ID, from: { terminal: drag.fixed }, to: free });
    }
    return wireShapes(specs, lookup);
  }, [edges, drag, terminals]);
  const from = drag?.fixed ?? pending;

  const clear = () => {
    setPending(null);
    setWireId(null);
    setChosen(null);
    setGrip(null);
    setTurning(null);
  };
  /** Alege piesa și pune iconița în colțul cel mai liber de capete, care se vede pe ecran. */
  const choose = (part: FreePart | null) => {
    const host = surface.current;
    if (!part?.at || !host) return;
    const size = { width: host.clientWidth, height: host.clientHeight };
    const ends = [...board.parts.filter((p) => p.id !== part.id), part].flatMap(terminalsOf).map((t) => toScreen(t.position, camera, size));
    const room = (spot: Vector3) => {
      const at = toScreen(spot, camera, size);
      const seen = at.x > 26 && at.x < size.width - 26 && at.y > insets.current.top + 20 && at.y < size.height - insets.current.bottom;
      return Math.min(40, ...ends.map((e) => Math.hypot(e.x - at.x, e.y - at.y))) - (seen ? 0 : 100);
    };
    const spot = gripSpots(part).reduce((best, next) => (room(next) > room(best) + 1 ? next : best));
    setChosen(part.id);
    setGrip({ home: part.at, spot });
  };
  /** Piesa pe care o mișcă gestul: din cutie iese prima bună din compartiment. */
  const movedBy = (source: string): string | undefined =>
    held?.source === source ? held.id : source.startsWith(FROM_BOX) ? takeFrom(board.parts, source.slice(FROM_BOX.length) as FreeKind)?.id : source;

  useTableGestures({
    surface, camera, view, insets, edges, shapes, terminals, bodies,
    fit: FIT,
    roam: ROAM,
    onView: changeView,
    onDrag: (next) => {
      setDrag(next);
      if (next) clear();
    },
    onDrop: ({ fixed, moving, target: to }) => {
      if (moving && to) board.relink(moving.id, moving.end, to);
      else if (moving) board.cut(moving.id);
      else if (to) board.link(fixed, to);
    },
    onTapTerminal: (terminal) => {
      const start = pending;
      clear();
      if (start && same(start, terminal)) return;
      if (start && canConnect(edges, start, terminal)) board.link(start, terminal);
      else setPending(terminal);
    },
    onTapWire: (id) => {
      clear();
      setWireId(wireId === id ? null : id);
    },
    onTapPart: (id) => {
      clear();
      if (id.startsWith(FROM_BOX)) {
        choose(board.take(id.slice(FROM_BOX.length) as FreeKind, { x: view.current.x, z: view.current.z - 0.9 }));
        return;
      }
      if (id.startsWith("switch")) board.press(id);
      if (id !== chosen || id.startsWith("switch")) choose(board.parts.find((p) => p.id === id) ?? null);
    },
    onMovePart: (source, to) => {
      const id = to && movedBy(source);
      if (!id) {
        setHeld(null);
        return;
      }
      if (!held) clear();
      setHeld({ id, source, at: heldAt(to) });
    },
    onDropPart: (source, to) => {
      const id = movedBy(source);
      setHeld(null);
      if (id) choose(board.drop(id, to));
    },
    onTapTable: clear,
  });

  /* ── Butoanele de lângă piesa sau firul ales ── */
  const placeTags = useCallback(() => {
    const host = surface.current;
    if (!host) return;
    const size = { width: host.clientWidth, height: host.clientHeight };
    const put = (id: string, at: { x: number; y: number }) => {
      const element = tags.current.get(id);
      if (element) element.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
    };
    const shape = shapes.find((s) => s.id === wireId);
    if (shape) put("cut", deleteSpot(shape.curve.getPoints(24).map((p) => toScreen(p, camera, size)), terminals.map((t) => toScreen(t.position, camera, size)), size));
    if (grip) put("turn", toScreen(grip.spot, camera, size));
    // Inelul cuprinde doar butonul portocaliu, oricât de aproape e camera; de marginea gri se mută piesa.
    const side = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(KNOB_RADIUS);
    for (const pot of pots) {
      const element = tags.current.get(pot.id);
      const middle = new Vector3(pot.at!.x, 0.5, pot.at!.z);
      const at = toScreen(middle, camera, size);
      put(pot.id, at);
      if (element) element.style.width = element.style.height = `${Math.max(36, 2.4 * (toScreen(middle.add(side), camera, size).x - at.x))}px`;
    }
  }, [camera, shapes, wireId, terminals, pots, grip]);
  useEffect(() => {
    placeTags();
    invalidate();
  }, [placeTags]);
  const tagRef = (id: string) => (element: HTMLElement | null) => {
    if (element) tags.current.set(id, element);
    else tags.current.delete(id);
  };

  return (
    <>
      <div ref={surface} className="c3d-surface">
        <SceneCanvas camera={camera} shadows="percentage" frameloop={showFps ? "always" : "demand"}>
          {showFps && <FpsMeter output={fps} />}
          <color attach="background" args={[WOOD]} />
          <LessonRig view={view} target={target} insets={insets} fit={FIT} onFrame={placeTags} />
          <StageLights wide />
          <Table />
          <PartsBox />
          {parts.map((p) => (
            <Piece
              key={p.id}
              part={p}
              pose={poses.get(p.id)!}
              held={p.id === held?.id}
              turning={p.id === chosen && turning !== null}
              chosen={p.id === chosen && !held}
              current={colorOf(p.kind) && run.ledOn.has(p.id) ? (run.readings.get(p.id)?.current_a ?? 0) : 0}
              maxA={OWN_LED_MAX_A}
              fresh={board.smoking.has(p.id) && p.at !== null}
              hot={board.hot.has(p.id)}
            />
          ))}
          {shapes.map((shape) => (
            <Wire3D
              key={shape.id}
              shape={shape}
              current={shape.id === dragId ? 0 : (run.wireCurrents.get(shape.id) ?? 0)}
              danger={danger}
              selected={shape.id === wireId}
              held={shape.id === dragId ? (drag?.moving?.end ?? "to") : undefined}
            />
          ))}
          {from && terminals.map((t) => {
            const mode = drag?.target && same(drag.target, t) ? "target" : same(from, t) ? "start" : canConnect(edges, from, t, drag?.moving?.id) ? "open" : null;
            return mode && <Ring key={terminalKey(t)} at={t.position} mode={mode} />;
          })}
          {mark && !from && <Ring at={mark.position} mode="open" />}
        </SceneCanvas>
      </div>
      {pots.map((pot) => (
        <KnobTouch
          key={pot.id}
          ref={tagRef(pot.id)}
          label="Butonul potențiometrului"
          amount={pot.amount}
          onChange={(amount) => board.dial(pot.id, amount)}
          onTap={() => {
            clear();
            if (pot.id !== chosen) choose(pot);
          }}
        />
      ))}
      {selected?.at && grip && !held && (
        <TurnButton
          ref={tagRef("turn")}
          angleAt={(client) => {
            const rect = surface.current!.getBoundingClientRect();
            const on = onPlane({ x: client.x - rect.left, y: client.y - rect.top }, TERMINAL_Y, camera, { width: rect.width, height: rect.height });
            const { x, z } = selected.at!;
            return on && Math.hypot(on.x - x, on.z - z) > 0.2 ? MathUtils.radToDeg(Math.atan2(on.z - z, on.x - x)) / 90 : null;
          }}
          onStep={() => board.turn(selected.id, nextTurn(selected.turn), grip.home)}
          onTurn={(change) => setTurning((prev) => (prev ?? selected.turn) + change)}
          onEnd={(keep) => {
            if (keep && turning !== null) board.turn(selected.id, settleTurn(turning), grip.home);
            setTurning(null);
          }}
        />
      )}
      {wireId && (
        <button
          ref={tagRef("cut")}
          type="button"
          className="c3d-delete"
          aria-label="Șterge firul"
          onClick={() => {
            board.cut(wireId);
            setWireId(null);
          }}
        >
          <Trash2 size={22} aria-hidden />
        </button>
      )}
      {showFps && <p ref={fps} className="c3d-fps c3d-fps--high" />}
    </>
  );
}
