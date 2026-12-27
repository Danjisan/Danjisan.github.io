import { electricalForNode } from "../../circuit/logic/parts";
import { simulateCircuit } from "../../circuit/logic/simulateCircuit";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import type { CircuitEdge, CircuitNode } from "../../circuit/types";
import { initialNodes } from "../layout";
import { LOOP_WIRES, type BoardRun } from "../lamp/lampCircuit";
import { lanternNodes } from "../lantern/lanternLayout";
import { ledLight } from "../pieces/ledSpec";

/** Circuitele lecției 5, calculate de simulator: LED fără rezistor, cu rezistor și cu potențiometru. */

/** Cel de 10 kΩ din catalog ar stinge aproape tot LED-ul după primul sfert de tură. */
export const POT_OHMS = 1000;
const METADATA = parseCircuitMetadata({ models: { potentiometer: { electrical: { total_resistance_ohm: POT_OHMS } } } });
const NODES = initialNodes();
const led = NODES.find((n) => n.type === "led")!;
export const LED_MAX_A = electricalForNode(METADATA.models, led, "led").max_current_a;
/** Cât rezistă LED-ul la prea mult curent */
export const BURN_AFTER_MS = electricalForNode(METADATA.models, led, "led").burn_after_s * 1000;

/** Fără rezistor, un singur fir merge de la LED direct la baterie. */
export const BARE_WIRES: CircuitEdge[] = [
  ...LOOP_WIRES.filter((w) => w.id === "w1" || w.id === "w2"),
  { id: "w4", from: { nodeId: "led", terminal: "-" }, to: { nodeId: "bat", terminal: "-" } },
];

export interface LimitRun extends BoardRun {
  /** Mai mult decât suportă LED-ul */
  tooMuch: boolean;
}

function run(nodes: CircuitNode[], wires: CircuitEdge[]): LimitRun {
  const result = simulateCircuit(nodes, wires, METADATA);
  return {
    wires: result.wireCurrents,
    ledCurrent: result.ledOn.has("led") ? (result.readings.get("led")?.current_a ?? 0) : 0,
    tooMuch: result.ledOvercurrent.size > 0,
  };
}

export function runSwitch(on: boolean, resistor: boolean): LimitRun {
  const nodes = NODES.filter((n) => resistor || n.id !== "res").map((n) => (n.id === "sw" ? { ...n, state: { ...n.state, on } } : n));
  return run(nodes, resistor ? LOOP_WIRES : BARE_WIRES);
}

/**
 * Potențiometrul stă pe locul întrerupătorului, între baterie și LED. Se folosesc capătul `a` și cursorul,
 * iar celălalt capăt e legat de cursor, cum se face și în realitate.
 */
const TIE: CircuitEdge = { id: "tie", from: { nodeId: "sw", terminal: "wiper" }, to: { nodeId: "sw", terminal: "b" } };
/** `amount` = cât e dat butonul, 0…1; 1 = drumul cel mai scurt prin carbon */
function withPot(nodes: CircuitNode[], amount: number): LimitRun {
  // Pentru simulator, `value` e partea din carbon dintre `a` și cursor.
  const state = { value: 1 - amount };
  return run(nodes.map((n): CircuitNode => (n.id === "sw" ? { ...n, type: "potentiometer", state } : n)), [...LOOP_WIRES, TIE]);
}

export const runDimmer = (amount: number) => withPot(NODES, amount);
/** Lanterna lui Andrei, cu butonul rotund în circuit */
export function runLanternDimmer(on: boolean, amount: number): number {
  if (!on) return 0;
  return withPot(lanternNodes(true), amount).ledCurrent;
}

/** Cât luminează lanterna, 0…1 */
export const lanternLight = (on: boolean, amount: number): number =>
  ledLight(runLanternDimmer(on, amount), LED_MAX_A).level / ledLight(runLanternDimmer(true, 1), LED_MAX_A).level;
