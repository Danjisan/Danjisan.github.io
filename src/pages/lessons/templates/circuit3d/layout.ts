import { Vector3 } from "three";
import type { CircuitNode, CircuitTerminalRef, TerminalId } from "../circuit/types";

/**
 * Masa din proba 1: unde stau piesele și capetele lor.
 * O unitate ≈ 100 px pe un telefon de 375 px, cu vederea de pornire. Piesele sunt mărite, fiecare cu factorul ei.
 * x = dreapta, z = spre elev, y = în sus; masa e la y = 0.
 */

/** Toate capetele stau la aceeași înălțime, ca circuitul să rămână întins pe masă. */
export const TERMINAL_Y = 0.16;

export type PartId = "bat" | "sw" | "res" | "led";

export interface Terminal extends CircuitTerminalRef {
  nodeId: PartId;
  position: Vector3;
  /** Direcția (unghi în planul mesei) în care iese capătul din piesă */
  outward: number;
}

export const LED_AT = { x: 0, z: -2.45 };
export const SWITCH_AT = { x: 1.35, z: -0.5 };
export const RESISTOR_AT = { x: -1.35, z: -0.5 };
export const BATTERY_AT = { x: 0, z: 2.35 };

export const LED_REACH = 0.68;
export const SIDE_REACH = 0.78;
export const BATTERY_REACH = 0.75;
export const BATTERY_LEAD_Z = 1.4;
export const BATTERY_SIZE = { x: 1.9, y: 0.66, z: 1.02 };

const RIGHT = 0;
const FRONT = Math.PI / 2;

function terminal(nodeId: PartId, id: TerminalId, x: number, z: number, outward: number): Terminal {
  return { nodeId, terminal: id, position: new Vector3(x, TERMINAL_Y, z), outward };
}

export const TERMINALS: readonly Terminal[] = [
  terminal("bat", "+", BATTERY_REACH, BATTERY_LEAD_Z, -FRONT),
  terminal("bat", "-", -BATTERY_REACH, BATTERY_LEAD_Z, -FRONT),
  terminal("sw", "a", SWITCH_AT.x, SWITCH_AT.z + SIDE_REACH, FRONT),
  terminal("sw", "b", SWITCH_AT.x, SWITCH_AT.z - SIDE_REACH, -FRONT),
  terminal("led", "+", LED_AT.x + LED_REACH, LED_AT.z, RIGHT),
  terminal("led", "-", LED_AT.x - LED_REACH, LED_AT.z, Math.PI),
  terminal("res", "a", RESISTOR_AT.x, RESISTOR_AT.z - SIDE_REACH, -FRONT),
  terminal("res", "b", RESISTOR_AT.x, RESISTOR_AT.z + SIDE_REACH, FRONT),
];

/** Corpurile pieselor, ca paralelipipede: pentru atingere, încadrare și testul „nicio bornă ascunsă”. */
export const BODIES: Record<PartId, { min: Vector3; max: Vector3 }> = {
  bat: {
    min: new Vector3(-BATTERY_SIZE.x / 2 - 0.12, 0, BATTERY_AT.z - BATTERY_SIZE.z / 2),
    max: new Vector3(BATTERY_SIZE.x / 2, BATTERY_SIZE.y, BATTERY_AT.z + BATTERY_SIZE.z / 2),
  },
  sw: {
    min: new Vector3(SWITCH_AT.x - 0.26, 0, SWITCH_AT.z - 0.48),
    max: new Vector3(SWITCH_AT.x + 0.26, 0.5, SWITCH_AT.z + 0.52),
  },
  res: {
    min: new Vector3(RESISTOR_AT.x - 0.16, 0, RESISTOR_AT.z - 0.42),
    max: new Vector3(RESISTOR_AT.x + 0.16, 0.32, RESISTOR_AT.z + 0.42),
  },
  led: {
    min: new Vector3(LED_AT.x - 0.29, 0.3, LED_AT.z - 0.29),
    max: new Vector3(LED_AT.x + 0.29, 1.12, LED_AT.z + 0.29),
  },
};

export const terminalKey = (t: CircuitTerminalRef) => `${t.nodeId}:${t.terminal}`;

const BY_KEY = new Map(TERMINALS.map((t) => [terminalKey(t), t]));

export function terminalAt(ref: CircuitTerminalRef): Terminal {
  const found = BY_KEY.get(terminalKey(ref));
  if (!found) throw new Error(`Capăt necunoscut: ${terminalKey(ref)}`);
  return found;
}

/** Piesele, în forma cerută de simulator (poziția 2D nu contează pentru el). */
export function initialNodes(): CircuitNode[] {
  const position = { x: 0.5, y: 0.5 };
  return [
    { id: "bat", type: "battery", position, state: { partId: "battery-9v" } },
    { id: "sw", type: "switch", position, state: { partId: "switch", on: false } },
    { id: "res", type: "resistor", position, state: { partId: "resistor-220" } },
    { id: "led", type: "led", position, state: { partId: "led-red" } },
  ];
}
