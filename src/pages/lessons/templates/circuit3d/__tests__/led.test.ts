import { describe, expect, it } from "vitest";
import { electricalForNode } from "../../circuit/logic/parts";
import { simulateCircuit } from "../../circuit/logic/simulateCircuit";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import { LED_REACH, TERMINALS, initialNodes, terminalKey } from "../layout";
import { connect } from "../wires";
import { LED_CURRENTS } from "../pieces/ledCurrents";
import { LED_BASE_Y, LED_SHAPES, LED_VARIANTS, ledLight } from "../pieces/ledSpec";

const metadata = parseCircuitMetadata({});
const at = (key: string) => TERMINALS.find((t) => terminalKey(t) === key)!;
const max = electricalForNode(metadata.models, initialNodes()[3], "led").max_current_a;

describe("curenții din proba 2", () => {
  it("cei legați de un rezistor sunt chiar cei din simulator, la 9 V", () => {
    const edges = [["bat:+", "sw:a"], ["sw:b", "led:+"], ["led:-", "res:a"], ["res:b", "bat:-"]].reduce(
      (all, [a, b]) => connect(all, at(a), at(b)),
      connect([], at("bat:+"), at("sw:a")),
    );
    for (const { mA, resistor } of LED_CURRENTS) {
      if (!resistor) continue;
      const nodes = initialNodes().map((n) =>
        n.id === "res" ? { ...n, state: { partId: resistor } } : n.id === "sw" ? { ...n, state: { ...n.state, on: true } } : n,
      );
      const measured = simulateCircuit(nodes, edges, metadata).readings.get("led")!.current_a * 1000;
      expect(Math.abs(measured - mA)).toBeLessThan(1);
    }
  });

  it("sunt cinci, între 2,5 și 60 mA, plus stins; doar ultimul trece de limita piesei", () => {
    expect(LED_CURRENTS.map((c) => c.mA)).toEqual([0, 2.5, 7, 20, 30, 60]);
    expect(LED_CURRENTS.filter((c) => c.mA / 1000 > max).map((c) => c.mA)).toEqual([60]);
  });
});

describe("lumina după curent", () => {
  it("fiecare treaptă se deosebește vizibil de cea dinainte", () => {
    const seen = LED_CURRENTS.map((c) => ledLight(c.mA / 1000, max)).map((l) => l.level + l.over);
    expect(seen[0]).toBe(0);
    for (let i = 1; i < seen.length; i++) expect(seen[i] - seen[i - 1]).toBeGreaterThan(0.12);
  });

  it("sub limită nu arată niciodată „prea tare”", () => {
    expect(ledLight(max, max)).toEqual({ level: 1, over: 0 });
    expect(ledLight(max * 1.01, max).over).toBeGreaterThan(0);
  });
});

describe("LED-ul poate intra în circuit", () => {
  it.each(LED_VARIANTS)("varianta %s încape între capete și are piciorul + mai lung", (variant) => {
    const shape = LED_SHAPES[variant];
    // Loc pentru degetul de pe capăt: capsula nu ajunge aproape de el.
    expect(LED_REACH - shape.flange).toBeGreaterThan(0.28);
    expect(LED_BASE_Y + shape.height).toBeLessThan(1.2);
    expect(shape.plusLeg).toBeGreaterThan(shape.minusLeg);
  });
});
