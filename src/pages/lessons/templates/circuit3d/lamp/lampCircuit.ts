import { electricalForNode } from "../../circuit/logic/parts";
import { simulateCircuit } from "../../circuit/logic/simulateCircuit";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import type { CircuitEdge, CircuitNode, CircuitTerminalRef } from "../../circuit/types";
import { initialNodes } from "../layout";

/** Circuitele lecției 3, calculate de simulator: întrerupătorul făcut de tine și lampa Anei. */

/** Drumul bun: baterie, întrerupător, LED, rezistor și înapoi */
export const LOOP_WIRES: CircuitEdge[] = [
  { id: "w1", from: { nodeId: "bat", terminal: "+" }, to: { nodeId: "sw", terminal: "a" } },
  { id: "w2", from: { nodeId: "sw", terminal: "b" }, to: { nodeId: "led", terminal: "+" } },
  { id: "w3", from: { nodeId: "led", terminal: "-" }, to: { nodeId: "res", terminal: "a" } },
  { id: "w4", from: { nodeId: "res", terminal: "b" }, to: { nodeId: "bat", terminal: "-" } },
];
/** Defectul lămpii: un fir care merge de la baterie direct la LED, pe lângă întrerupător */
export const BYPASS: CircuitEdge = { id: "w5", from: { nodeId: "bat", terminal: "+" }, to: { nodeId: "led", terminal: "+" } };

const METADATA = parseCircuitMetadata({});
const RED_NODES = initialNodes();
const LAMP_NODES = RED_NODES.map((n): CircuitNode => (n.type === "led" ? { ...n, state: { partId: "led-yellow" } } : n));
const find = (type: CircuitNode["type"]) => LAMP_NODES.find((n) => n.type === type)!;
export const LED_MAX_A = electricalForNode(METADATA.models, find("led"), "led").max_current_a;
export const OHMS = electricalForNode(METADATA.models, find("resistor"), "resistor").resistance_ohm;

export interface BoardRun {
  wires: ReadonlyMap<string, number>;
  ledCurrent: number;
}

function run(nodes: CircuitNode[], on: boolean, wires: CircuitEdge[]): BoardRun {
  const result = simulateCircuit(nodes.map((n) => (n.type === "switch" ? { ...n, state: { ...n.state, on } } : n)), wires, METADATA);
  return { wires: result.wireCurrents, ledCurrent: result.ledOn.has("led") ? (result.readings.get("led")?.current_a ?? 0) : 0 };
}

export function runLamp(on: boolean, bypassed: boolean): BoardRun {
  const result = run(LAMP_NODES, on, bypassed ? [...LOOP_WIRES, BYPASS] : LOOP_WIRES);
  if (!on || !bypassed) return result;
  // Două drumuri fără rezistență, unul lângă altul: simulatorul pune tot curentul pe unul singur.
  // Firele adevărate sunt la fel, deci și-l împart pe jumătate.
  const half = result.ledCurrent / 2;
  return { ...result, wires: new Map([...result.wires, ["w1", half], ["w2", half], [BYPASS.id, half]]) };
}

/** Farul bicicletei: același circuit, cu întrerupătorul închis sau deschis și LED-ul pus bine ori invers */
export function runHeadlight(on: boolean, reversed: boolean): BoardRun {
  const swap = (t: CircuitTerminalRef): CircuitTerminalRef => (t.nodeId === "led" ? { ...t, terminal: t.terminal === "+" ? "-" : "+" } : t);
  return run(LAMP_NODES, on, reversed ? LOOP_WIRES.map((w) => ({ ...w, from: swap(w.from), to: swap(w.to) })) : LOOP_WIRES);
}

/* ── Întrerupătorul făcut de tine: două pioneze și ce pui între ele ── */

export type GapObject = "clip" | "eraser" | "key";

export const GAP_OBJECTS: Record<GapObject, { name: string; conducts: boolean; z: number }> = {
  clip: { name: "Agrafa", conducts: true, z: -1.25 },
  eraser: { name: "Radiera", conducts: false, z: -0.4 },
  key: { name: "Cheia", conducts: true, z: 0.5 },
};
export const GAP_IDS = Object.keys(GAP_OBJECTS) as GapObject[];
export const conducts = (object: GapObject | null) => object !== null && GAP_OBJECTS[object].conducts;

/** Pentru simulator, metalul pus între pioneze e un întrerupător închis, iar restul, unul deschis. */
export const runGap = (object: GapObject | null) => run(RED_NODES, conducts(object), LOOP_WIRES);
