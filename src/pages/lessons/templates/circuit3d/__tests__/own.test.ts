import { describe, expect, it } from "vitest";
import { LED_COLORS, type LedColor } from "../pieces/ledMaterials";
import { OWN_LED_MAX_A, runOwn } from "../own/ownCircuit";
import { PARTS } from "../../../../../content/circuits/parts";

const COLORS = Object.keys(LED_COLORS) as LedColor[];

describe("lanterna ta", () => {
  it("are doar culori din catalog", () => {
    const ids = PARTS.map((p) => p.id);
    for (const color of COLORS) expect(ids).toContain(`led-${color}`);
  });

});

describe("lanterna lui Radu", () => {
  it("o singură reparație nu ajunge, oricare ar fi ea", () => {
    expect(runOwn({ reversed: true, gap: true })).toBe(0);
    expect(runOwn({ reversed: false, gap: true })).toBe(0);
    expect(runOwn({ reversed: true, gap: false })).toBe(0);
    expect(runOwn({ reversed: false, gap: false })).toBeGreaterThan(0);
    expect(runOwn({ reversed: false, gap: false })).toBeLessThanOrEqual(OWN_LED_MAX_A);
  });
});
