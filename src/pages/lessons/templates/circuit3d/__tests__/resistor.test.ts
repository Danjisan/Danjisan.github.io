import { describe, expect, it } from "vitest";
import { PARTS } from "../../../../../content/circuits/parts";
import { electricalForNode } from "../../circuit/logic/parts";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import { BODIES, SIDE_REACH, initialNodes } from "../layout";
import { MM, RESISTOR_SHAPES, RESISTOR_VALUES, bandMeaning } from "../pieces/resistorSpec";

const { models } = parseCircuitMetadata({});
const node = initialNodes().find((n) => n.type === "resistor")!;

describe("rezistoarele din proba 2", () => {
  it("sunt exact cele din catalog, cu valorile lui", () => {
    expect(RESISTOR_VALUES.map((v) => v.part).sort()).toEqual(PARTS.filter((p) => p.type === "resistor").map((p) => p.id).sort());
    for (const { part, ohms } of RESISTOR_VALUES) {
      expect(electricalForNode(models, { ...node, state: { partId: part } }, "resistor").resistance_ohm).toBe(ohms);
    }
  });

  it("benzile spun chiar valoarea", () => {
    for (const { ohms } of RESISTOR_VALUES) {
      const [a, b, times] = bandMeaning(ohms);
      expect(Number(a + b) * Number(times.slice(1))).toBe(ohms);
    }
  });

  it("fiecare variantă încape între capete, iar benzile stau pe corp", () => {
    for (const { profile, bands, bandWidth } of Object.values(RESISTOR_SHAPES)) {
      const end = profile[profile.length - 1][0];
      expect(SIDE_REACH - end * MM).toBeGreaterThan(0.3);
      expect(Math.max(...profile.map(([, r]) => r)) * MM).toBeLessThan((BODIES.res.max.x - BODIES.res.min.x) / 2 + 0.04);
      for (const x of bands) expect(Math.abs(x) + bandWidth / 2).toBeLessThan(end);
    }
  });
});
