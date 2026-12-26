import { PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { electricalForNode } from "../../circuit/logic/parts";
import { simulateCircuit } from "../../circuit/logic/simulateCircuit";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import { BATTERY_AT, BODIES, TERMINALS, initialNodes, terminalKey } from "../layout";
import { BATTERY_BOX, BATTERY_MM, BODY_X, CAP, MINUS_LEAD, MM, PLUS_LEAD } from "../pieces/batterySpec";
import { BATTERY_STATES } from "../pieces/batteryStates";
import { START_VIEW, applyView, toScreen } from "../view";
import { connect } from "../wires";

const metadata = parseCircuitMetadata({});
const at = (key: string) => TERMINALS.find((t) => terminalKey(t) === key)!;

function batteryCurrent(pairs: [string, string][]) {
  const edges = pairs.slice(1).reduce((all, [a, b]) => connect(all, at(a), at(b)), connect([], at(pairs[0][0]), at(pairs[0][1])));
  const nodes = initialNodes().map((n) => (n.id === "sw" ? { ...n, state: { ...n.state, on: true } } : n));
  const result = simulateCircuit(nodes, edges, metadata);
  return { result, current: Math.abs(result.wireCurrents.get(edges[0].id) ?? 0) };
}

describe("stările bateriei", () => {
  it("curentul cu LED-ul aprins e cel din simulator", () => {
    const { current } = batteryCurrent([["bat:+", "sw:a"], ["sw:b", "led:+"], ["led:-", "res:a"], ["res:b", "bat:-"]]);
    expect(Math.abs(current - BATTERY_STATES[1].currentA)).toBeLessThan(0.001);
  });

  it("scurtcircuitul e cel din simulator", () => {
    const { result } = batteryCurrent([["bat:+", "sw:a"], ["sw:b", "bat:-"]]);
    expect(result.shortCircuited).toBe(true);
    const { voltage_v, internal_resistance_ohm } = electricalForNode(metadata.models, initialNodes()[0], "battery");
    expect(voltage_v / internal_resistance_ohm).toBeCloseTo(BATTERY_STATES[2].currentA);
  });
});

describe("bateria poate intra în circuit", () => {
  it("firele capacului se termină exact în capetele de pe masă", () => {
    for (const [lead, key] of [[PLUS_LEAD, "bat:+"], [MINUS_LEAD, "bat:-"]] as const) {
      const end = lead.getPoint(1);
      expect(end.setZ(end.z + BATTERY_AT.z).distanceTo(at(key).position)).toBeLessThan(1e-6);
    }
  });

  it("la pornire, firul roșu nu trece peste capătul −", () => {
    const phone = { width: 375, height: 812 };
    const camera = new PerspectiveCamera();
    applyView(camera, START_VIEW, phone);
    const minus = toScreen(at("bat:-").position, camera, phone);
    const gap = Math.min(...PLUS_LEAD.getPoints(80).map((p) => {
      const q = toScreen(p.setZ(p.z + BATTERY_AT.z), camera, phone);
      return Math.hypot(q.x - minus.x, q.y - minus.y);
    }));
    expect(gap).toBeGreaterThan(12);
  });

  it("corpul ocupă locul de la proba 1, cu cel mult 4 px în plus", () => {
    const { min, max } = BODIES.bat;
    expect(BODY_X + BATTERY_BOX.x / 2).toBeLessThanOrEqual(max.x + 0.001);
    expect(CAP.from - CAP.thickness).toBeGreaterThan(min.x - 0.04);
    expect(BATTERY_BOX.y).toBeLessThan(max.y + 0.04);
    expect(BATTERY_AT.z - BATTERY_BOX.z / 2).toBeGreaterThan(min.z - 0.04);
  });

  it("cele 6 celule încap în corp", () => {
    expect(BATTERY_MM.cell * 3).toBeLessThan(BATTERY_MM.width);
    expect(BATTERY_MM.cell * 2).toBeLessThan(BATTERY_MM.thickness);
    expect(BATTERY_MM.cellLength * MM).toBeLessThan(BATTERY_BOX.x);
  });
});
