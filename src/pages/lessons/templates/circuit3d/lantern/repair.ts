import { simulateCircuit } from "../../circuit/logic/simulateCircuit";
import { electricalForNode } from "../../circuit/logic/parts";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import type { CircuitTerminalRef } from "../../circuit/types";
import { GOOD_WIRES, lanternNodes, redWire } from "./lanternLayout";

/** Ce face lanterna, spus de simulator, nu scris de mână. */

const METADATA = parseCircuitMetadata({});
const node = (type: "led" | "resistor") => lanternNodes(true).find((n) => n.type === type)!;
export const LED_MAX_A = electricalForNode(METADATA.models, node("led"), "led").max_current_a;
export const OHMS = electricalForNode(METADATA.models, node("resistor"), "resistor").resistance_ohm;

/** Circuitul cu cleștele roșu prins de `red`, sau desprins. */
export function runLantern(on: boolean, red: CircuitTerminalRef | null) {
  const simulation = simulateCircuit(lanternNodes(on), red ? [...GOOD_WIRES, redWire(red)] : GOOD_WIRES, METADATA);
  return {
    currents: simulation.wireCurrents,
    ledCurrent: simulation.ledOn.has("led") ? (simulation.readings.get("led")?.current_a ?? 0) : 0,
    short: simulation.shortCircuited,
    tooMuch: simulation.ledOvercurrent.size > 0,
  };
}

export type Attempt = "works" | "short" | "burns" | "dead";

/** Ce s-ar întâmpla dacă cleștele roșu ar fi prins aici, cu butonul apăsat. */
export function tryClip(red: CircuitTerminalRef): Attempt {
  const { short, tooMuch, ledCurrent } = runLantern(true, red);
  if (short) return "short";
  if (tooMuch) return "burns";
  return ledCurrent > 0 ? "works" : "dead";
}
