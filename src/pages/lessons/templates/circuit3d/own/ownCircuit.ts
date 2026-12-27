import { electricalForNode } from "../../circuit/logic/parts";
import { simulateCircuit } from "../../circuit/logic/simulateCircuit";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import type { CircuitEdge } from "../../circuit/types";
import { LANTERN_WIRES, RED_WIRE_ID, lanternNodes } from "../lantern/lanternLayout";

/** Lanterna lui Radu din lecția 6, cu două defecte, calculată de simulator. */

const METADATA = parseCircuitMetadata({});

export interface OwnBoard {
  /** + al LED-ului e spre − al bateriilor */
  reversed: boolean;
  /** Lamela dintre rezistor și baterii nu ajunge la locul ei */
  gap: boolean;
}

/** Curentul prin LED cu butonul apăsat; 0 = nu se aprinde */
export function runOwn({ reversed, gap }: OwnBoard): number {
  const nodes = lanternNodes(true);
  const flip = (end: CircuitEdge["from"]): CircuitEdge["from"] =>
    reversed && end.nodeId === "led" ? { ...end, terminal: end.terminal === "+" ? "-" : "+" } : end;
  const wires = LANTERN_WIRES
    .filter((w) => !(gap && w.id === RED_WIRE_ID))
    .map((w) => ({ ...w, from: flip(w.from), to: flip(w.to) }));
  const result = simulateCircuit(nodes, wires, METADATA);
  return result.ledOn.has("led") ? (result.readings.get("led")?.current_a ?? 0) : 0;
}

export const OWN_LED_MAX_A = electricalForNode(METADATA.models, lanternNodes(true).find((n) => n.id === "led")!, "led").max_current_a;
