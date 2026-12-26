import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { invalidate } from "@react-three/fiber";
import { Trash2 } from "lucide-react";
import { PerspectiveCamera } from "three";
import { useSimulationBurn } from "../circuit/hooks/useSimulationBurn";
import { electricalForNode } from "../circuit/logic/parts";
import { simulateCircuit } from "../circuit/logic/simulateCircuit";
import { parseCircuitMetadata } from "../circuit/parseMetadata";
import type { CircuitEdge, CircuitTerminalRef } from "../circuit/types";
import TableScene, { type SceneWire } from "./TableScene";
import { TERMINALS, initialNodes, terminalKey, type PartId } from "./layout";
import { deleteSpot } from "./picking";
import { carriedPoint, openTerminals, useTableGestures, type WireDrag } from "./useTableGestures";
import { useTableView } from "./useTableView";
import { toScreen } from "./view";
import { canConnect, connect, moveEnd, specOf, wireShapes, type WireSpec } from "./wires";
import "./circuit3d.css";

/**
 * Proba 1 pentru „Primul circuit” în 3D: se leagă circuitul ușor cu degetul, când și camera se mișcă?
 * Pagină doar pentru dezvoltare (vezi ruta din App.tsx); nu ajunge în build-ul public.
 */

const METADATA = parseCircuitMetadata({});
const partData = (type: "led" | "resistor") => initialNodes().find((n) => n.type === type)!;
const LED_MAX_A = electricalForNode(METADATA.models, partData("led"), "led").max_current_a;
const RESISTOR_OHMS = electricalForNode(METADATA.models, partData("resistor"), "resistor").resistance_ohm;
const DRAG_ID = "drag";
const ignoreMessage = () => {};

const same = (a: CircuitTerminalRef, b: CircuitTerminalRef) => terminalKey(a) === terminalKey(b);

export default function Circuit3DProbaPage() {
  const [nodes, setNodes] = useState(initialNodes);
  const [edges, setEdges] = useState<CircuitEdge[]>([]);
  const [pending, setPending] = useState<CircuitTerminalRef | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drag, setDrag] = useState<WireDrag | null>(null);

  const surface = useRef<HTMLDivElement>(null);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const fpsOutput = useRef<HTMLParagraphElement>(null);
  const { view, turned, changeView, straighten } = useTableView();
  const [camera] = useState(() => new PerspectiveCamera());
  const [showFps] = useState(() => new URLSearchParams(window.location.search).has("fps"));

  /* ── Circuitul ── */
  const simulation = useMemo(() => simulateCircuit(nodes, edges, METADATA), [nodes, edges]);
  const burnLed = useCallback((id: string) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, state: { ...n.state, burned: true } } : n)));
  }, []);
  useSimulationBurn(simulation, nodes, METADATA.models, burnLed, ignoreMessage, METADATA.simulation);

  const switchOn = nodes.some((n) => n.id === "sw" && n.state.on === true);
  const ledBurned = simulation.burnedLedIds.has("led");
  const ledCurrent = simulation.ledOn.has("led") ? (simulation.readings.get("led")?.current_a ?? 0) : 0;
  const danger = simulation.shortCircuited || simulation.ledOvercurrent.size > 0;
  /** Curentul care iese dintr-un capăt în firele legate de el */
  const outOf = (end: CircuitTerminalRef) => edges.reduce((sum, e) => {
    const current = simulation.wireCurrents.get(e.id) ?? 0;
    return sum + (same(e.from, end) ? current : same(e.to, end) ? -current : 0);
  }, 0);

  /* ── Forma firelor, cu cel ținut în mână ── */
  const dragId = drag && (drag.moving?.id ?? DRAG_ID);
  const heldEnd = drag && (drag.moving?.end ?? "to");
  const shapes = useMemo(() => {
    const specs: WireSpec[] = edges.map(specOf);
    if (drag) {
      const free = drag.target ? { terminal: drag.target } : { free: carriedPoint(drag) };
      const { moving } = drag;
      if (moving) {
        const spec = specs.find((s) => s.id === moving.id);
        if (spec) spec[moving.end] = free;
      } else {
        specs.push({ id: DRAG_ID, from: { terminal: drag.fixed }, to: free });
      }
    }
    return wireShapes(specs);
  }, [edges, drag]);

  const wires: SceneWire[] = shapes.map((shape) => ({
    shape,
    // Cât timp firul e în mână, nu trece curent prin el.
    current: shape.id === dragId ? 0 : (simulation.wireCurrents.get(shape.id) ?? 0),
    held: shape.id === dragId && heldEnd ? heldEnd : undefined,
  }));

  const from = drag?.fixed ?? pending;
  const rings = useMemo(
    () => (from ? openTerminals(edges, from, drag?.moving?.id) : new Set<string>()),
    [edges, from, drag?.moving?.id],
  );

  /* ── Gesturile ── */
  useTableGestures({
    surface,
    camera,
    view,
    edges,
    shapes,
    onView: changeView,
    onDrag: (next) => {
      setDrag(next);
      if (next) {
        setPending(null);
        setSelectedId(null);
      }
    },
    onDrop: ({ fixed, moving, target }) => {
      if (moving) {
        setEdges((prev) => (target ? moveEnd(prev, moving.id, moving.end, target) : prev.filter((e) => e.id !== moving.id)));
      } else if (target) {
        setEdges((prev) => connect(prev, fixed, target));
      }
    },
    onTapTerminal: (terminal) => {
      setSelectedId(null);
      if (pending && same(pending, terminal)) setPending(null);
      else if (pending && canConnect(edges, pending, terminal)) {
        setEdges(connect(edges, pending, terminal));
        setPending(null);
      } else setPending(terminal);
    },
    onTapWire: (id) => {
      setPending(null);
      setSelectedId((prev) => (prev === id ? null : id));
    },
    onTapPart: (part: PartId) => {
      setSelectedId(null);
      if (part === "sw") {
        setNodes((prev) => prev.map((n) => (n.id === "sw" ? { ...n, state: { ...n.state, on: !n.state.on } } : n)));
      }
    },
    onTapTable: () => {
      setPending(null);
      setSelectedId(null);
    },
  });

  /** Butonul de ștergere stă lipit de fir și când se mișcă masa. */
  const placeDelete = useCallback(() => {
    const button = deleteButton.current;
    const host = surface.current;
    const shape = shapes.find((s) => s.id === selectedId);
    if (!button || !host || !shape) return;
    const size = { width: host.clientWidth, height: host.clientHeight };
    const path = shape.curve.getPoints(24).map((p) => toScreen(p, camera, size));
    const ends = TERMINALS.map((t) => toScreen(t.position, camera, size));
    const spot = deleteSpot(path, ends, size);
    button.style.transform = `translate(${spot.x}px, ${spot.y}px) translate(-50%, -50%)`;
  }, [camera, selectedId, shapes]);
  useEffect(() => {
    placeDelete();
    invalidate();
  }, [placeDelete]);

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  const restart = () => {
    setNodes(initialNodes());
    setEdges([]);
    setPending(null);
    setSelectedId(null);
    setDrag(null);
    straighten();
  };

  const status = ledBurned
    ? "LED-ul s-a ars: a primit prea mult curent. Apasă „De la capăt”."
    : simulation.shortCircuited
      ? "Scurtcircuit: curentul merge de la + la − fără să treacă printr-o piesă care îl limitează."
      : simulation.reversedLedIds.size > 0
        ? "LED-ul e legat invers."
        : ledCurrent > 0
          ? "LED-ul luminează."
          : pending
            ? "Atinge alt capăt."
            : edges.length === 0
              ? "Trage un fir de la un capăt la altul sau atinge două capete, pe rând."
              : "";

  return createPortal(
    <main className="c3d">
      <h1 className="c3d-hidden">Proba 1: firele</h1>
      <div ref={surface} className="c3d-surface" data-testid="c3d-surface">
        <TableScene
          camera={camera}
          view={view}
          wires={wires}
          selectedId={selectedId}
          rings={rings}
          target={drag?.target ?? null}
          start={from}
          danger={danger}
          parts={{
            switchOn,
            ledCurrent,
            ledMax: LED_MAX_A,
            ledBurned,
            batteryCurrent: outOf({ nodeId: "bat", terminal: "+" }),
            ohms: RESISTOR_OHMS,
            resistorCurrent: outOf({ nodeId: "res", terminal: "b" }),
          }}
          fps={showFps ? fpsOutput : null}
          onFrame={placeDelete}
        />
      </div>

      <p className="c3d-status" role="status" data-empty={status === ""}>{status}</p>
      {showFps && <p ref={fpsOutput} className="c3d-fps" />}

      {selectedId && (
        <button
          ref={deleteButton}
          type="button"
          className="c3d-delete"
          aria-label="Șterge firul"
          onClick={() => {
            setEdges((prev) => prev.filter((e) => e.id !== selectedId));
            setSelectedId(null);
          }}
        >
          <Trash2 size={22} aria-hidden />
        </button>
      )}

      <div className="c3d-actions">
        <button type="button" onClick={restart}>De la capăt</button>
        {turned && <button type="button" onClick={straighten}>Îndreaptă vederea</button>}
      </div>
    </main>,
    document.body,
  );
}
