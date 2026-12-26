import { describe, expect, it } from "vitest";
import { BEAN_RADIUS, HOLE_DEPTH, HOLE_RADIUS, HOLE_X, SOIL_EDGE, fall, inHole, slideTo } from "../soilGround";

const dropAt = (x: number, vx = 0) => fall({ x, y: 0.07, vx, vy: 0 }, 3);

describe("bobul și gropița", () => {
  it.each([-0.012, -0.006, 0, 0.006, 0.012])("lăsat deasupra gropiței (%f m de mijloc) ajunge pe fund și stă", (off) => {
    const end = dropAt(HOLE_X + off);
    expect(inHole(end)).toBe(true);
    expect(Math.hypot(end.vx, end.vy)).toBeLessThan(0.012);
    expect(end.y).toBeGreaterThan(-HOLE_DEPTH);
  });

  it("lăsat departe de gropiță rămâne pe pământ", () => {
    const end = dropAt(HOLE_X - 0.055);
    expect(inHole(end)).toBe(false);
    expect(end.y).toBeCloseTo(BEAN_RADIUS, 3);
  });

  it("nu trece prin pământ, nici la cădere, nici ținut în mână", () => {
    for (let x = -0.06; x <= 0.06; x += 0.004) {
      const thrown = dropAt(x, 0.25);
      // Aruncat tare, poate sări peste buză; în ghiveci rămâne deasupra pământului
      if (Math.abs(thrown.x) < SOIL_EDGE) expect(thrown.y).toBeGreaterThan(-HOLE_DEPTH);
      expect(slideTo({ x, y: 0.05 }, { x, y: -0.12 }).y).toBeGreaterThan(-HOLE_DEPTH);
    }
  });

  it("ținut în mână, se oprește în peretele gropiței", () => {
    const low = slideTo({ x: HOLE_X, y: 0.05 }, { x: HOLE_X, y: -0.02 });
    expect(low.y).toBeCloseTo(-0.02, 3);
    expect(slideTo(low, { x: 0.06, y: -0.02 }).x).toBeLessThan(HOLE_X + HOLE_RADIUS);
  });
});
