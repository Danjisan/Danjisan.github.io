import { Vector3 } from "three";
import { electricalForNode } from "../../circuit/logic/parts";
import { simulateCircuit } from "../../circuit/logic/simulateCircuit";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import type { CircuitEdge, CircuitTerminalRef } from "../../circuit/types";
import { BODIES, RESISTOR_AT, SIDE_REACH, SWITCH_AT, TERMINALS, initialNodes, terminalAt, terminalKey, type Terminal } from "../layout";
import type { View } from "../view";
import { START_VIEW } from "../view";
import type { TerminalLookup } from "../wires";

/**
 * Masa lecției „Ce face bateria”: baterie, rezistor, LED, fără întrerupător.
 * Rezistorul stă în dreapta, pe drumul de la + la LED, iar firul care lipsește e cel lung, din stânga.
 */

export const LESSON_RESISTOR_AT = { x: SWITCH_AT.x, z: SWITCH_AT.z };
const FRONT = Math.PI / 2;

const moved = (id: "a" | "b", z: number, outward: number): Terminal => {
  const old = terminalAt({ nodeId: "res", terminal: id });
  return { ...old, position: new Vector3(LESSON_RESISTOR_AT.x, old.position.y, z), outward };
};

export const LESSON_TERMINALS: readonly Terminal[] = [
  ...TERMINALS.filter((t) => t.nodeId === "bat" || t.nodeId === "led"),
  moved("a", LESSON_RESISTOR_AT.z + SIDE_REACH, FRONT),
  moved("b", LESSON_RESISTOR_AT.z - SIDE_REACH, -FRONT),
];

const BY_KEY = new Map(LESSON_TERMINALS.map((t) => [terminalKey(t), t]));
export const lessonTerminalAt: TerminalLookup = (ref) => {
  const found = BY_KEY.get(terminalKey(ref));
  if (!found) throw new Error(`Capăt necunoscut: ${terminalKey(ref)}`);
  return found;
};

const shift = new Vector3(LESSON_RESISTOR_AT.x - RESISTOR_AT.x, 0, LESSON_RESISTOR_AT.z - RESISTOR_AT.z);
export const LESSON_BODIES: Partial<typeof BODIES> = {
  bat: BODIES.bat,
  led: BODIES.led,
  res: { min: BODIES.res.min.clone().add(shift), max: BODIES.res.max.clone().add(shift) },
};

/** Cu bateria singură pe masă, privirea stă aproape de ea */
export const BATTERY_VIEW: View = { ...START_VIEW, zoom: 0.85, z: 2.25 };

const edge = (id: string, from: [CircuitTerminalRef["nodeId"], CircuitTerminalRef["terminal"]], to: typeof from): CircuitEdge => ({
  id,
  from: { nodeId: from[0], terminal: from[1] },
  to: { nodeId: to[0], terminal: to[1] },
});

/** Semnele + și − de lângă capetele bateriei, pe unde nu trec fire */
export const POLES = { plus: new Vector3(1.2, 0.16, 1.62), minus: new Vector3(-1.2, 0.16, 1.42) };

/** Firele puse de la început; nu se pot muta */
export const FIXED_WIRES: CircuitEdge[] = [edge("w1", ["bat", "+"], ["res", "a"]), edge("w2", ["res", "b"], ["led", "+"])];
/** Firul care lipsește la întrebare și pe care îl pune elevul */
export const LAST_WIRE = edge("w3", ["led", "-"], ["bat", "-"]);
export const LOCKED: ReadonlySet<string> = new Set(FIXED_WIRES.map((w) => w.id));

const METADATA = parseCircuitMetadata({});
const NODES = initialNodes().filter((n) => n.id !== "sw");
const nodeOf = (id: string) => NODES.find((n) => n.id === id)!;
export const LED_MAX_A = electricalForNode(METADATA.models, nodeOf("led"), "led").max_current_a;
export const RESISTOR_OHMS = electricalForNode(METADATA.models, nodeOf("res"), "resistor").resistance_ohm;

export interface LessonRun {
  lit: boolean;
  short: boolean;
  ledCurrent: number;
  /** Curentul care iese din borna + */
  batteryCurrent: number;
  wires: ReadonlyMap<string, number>;
}

export function runLesson(edges: CircuitEdge[]): LessonRun {
  const result = simulateCircuit(NODES, edges, METADATA);
  const lit = result.ledOn.has("led");
  const plus = terminalKey({ nodeId: "bat", terminal: "+" });
  const batteryCurrent = edges.reduce((sum, e) => {
    const current = result.wireCurrents.get(e.id) ?? 0;
    return sum + (terminalKey(e.from) === plus ? current : terminalKey(e.to) === plus ? -current : 0);
  }, 0);
  return {
    lit,
    short: result.shortCircuited,
    ledCurrent: lit ? (result.readings.get("led")?.current_a ?? 0) : 0,
    batteryCurrent,
    wires: result.wireCurrents,
  };
}
