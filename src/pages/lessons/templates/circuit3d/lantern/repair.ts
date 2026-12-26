import { simulateCircuit } from "../../circuit/logic/simulateCircuit";
import { electricalForNode } from "../../circuit/logic/parts";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import type { CircuitEdge, CircuitTerminalRef } from "../../circuit/types";
import { terminalKey } from "../layout";
import { otherEnd, type WireEnd } from "../wires";
import { GAP_AT, LANTERN_WIRES, RED_FROM, RED_WIRE_ID, lanternNodes } from "./lanternLayout";

/** Ce face lanterna, spus de simulator, nu scris de mână. */

const METADATA = parseCircuitMetadata({});
const node = (type: "led" | "resistor") => lanternNodes(true).find((n) => n.type === type)!;
export const LED_MAX_A = electricalForNode(METADATA.models, node("led"), "led").max_current_a;
export const OHMS = electricalForNode(METADATA.models, node("resistor"), "resistor").resistance_ohm;

/** Un fir cu un clește desprins: capătul rămas legat și locul de unde a plecat celălalt. */
export interface LooseWire {
  id: string;
  fixed: CircuitTerminalRef;
  home: CircuitTerminalRef;
}

/** Defectul lanternei: lamela care nu mai ajunge la +. */
export const BROKEN: LooseWire = { id: RED_WIRE_ID, fixed: RED_FROM, home: GAP_AT };

export function pullOff(id: string, end: WireEnd): LooseWire {
  const edge = LANTERN_WIRES.find((e) => e.id === id)!;
  return { id, fixed: edge[otherEnd(end)], home: edge[end] };
}

export const wiresWithout = (id: string | undefined) => LANTERN_WIRES.filter((e) => e.id !== id);

export function runLantern(on: boolean, wires: CircuitEdge[]) {
  const simulation = simulateCircuit(lanternNodes(on), wires, METADATA);
  return {
    currents: simulation.wireCurrents,
    ledCurrent: simulation.ledOn.has("led") ? (simulation.readings.get("led")?.current_a ?? 0) : 0,
    short: simulation.shortCircuited,
    tooMuch: simulation.ledOvercurrent.size > 0,
  };
}

export type Attempt = "works" | "short" | "burns" | "dead" | "bypass";

/** Ce s-ar întâmpla dacă cleștele desprins ar fi prins aici, cu butonul apăsat. */
export function tryClip(wire: LooseWire, at: CircuitTerminalRef): Attempt {
  if (terminalKey(at) === terminalKey(wire.home)) return "works";
  const wires = [...wiresWithout(wire.id), { id: wire.id, from: wire.fixed, to: at }];
  const { short, tooMuch, ledCurrent } = runLantern(true, wires);
  if (short) return "short";
  if (tooMuch) return "burns";
  // Se aprinde și din alt loc doar dacă firul ocolește butonul.
  return ledCurrent > 0 ? "bypass" : "dead";
}
