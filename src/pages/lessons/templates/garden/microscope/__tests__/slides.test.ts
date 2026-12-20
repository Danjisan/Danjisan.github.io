import { describe, expect, it } from "vitest";
import { chloroplastsPerCell, granulesPerCell, slideCaption, slideShapes, type Shape } from "../slides";

const greens = (shapes: Shape[]) => shapes.filter((s) => s.kind === "ellipse" && s.rx < 5 && s.ry > 2).length;

describe("microscopul — imaginile", () => {
  it("aceeași stare dă același desen", () => {
    const input = { chlorophyll: 0.6, starchReserve: 0.4 };
    expect(slideShapes("leaf", 100, input)).toEqual(slideShapes("leaf", 100, input));
    expect(slideShapes("seed", 400, input)).toEqual(slideShapes("seed", 400, input));
  });

  it("celulele nu se mută când se schimbă clorofila; se schimbă doar cloroplastele", () => {
    const cells = (c: number) => slideShapes("leaf", 400, { chlorophyll: c, starchReserve: 0 }).filter((s) => s.kind === "poly");
    expect(cells(0)).toEqual(cells(1));
  });

  it("frunza de la lumină are mult mai multe cloroplaste decât cea de la întuneric", () => {
    expect(chloroplastsPerCell(400, 0.86)).toBeGreaterThanOrEqual(3 * chloroplastsPerCell(400, 0));
    expect(chloroplastsPerCell(100, 1)).toBeGreaterThan(chloroplastsPerCell(100, 0.3));
    const dark = slideShapes("leaf", 400, { chlorophyll: 0, starchReserve: 0 });
    const lit = slideShapes("leaf", 400, { chlorophyll: 0.86, starchReserve: 0 });
    expect(greens(lit)).toBeGreaterThan(3 * greens(dark));
  });

  it("amidonul din sămânță se golește odată cu rezerva", () => {
    expect(granulesPerCell(100, 1)).toBe(7);
    expect(granulesPerCell(100, 0)).toBe(0);
    const count = (s: number) => slideShapes("seed", 100, { chlorophyll: 0, starchReserve: s }).filter((x) => x.kind === "ellipse").length;
    expect(count(1)).toBeGreaterThan(count(0.4));
    expect(count(0)).toBe(0);
  });

  it("textul spune ce se vede", () => {
    expect(slideCaption("leaf", { chlorophyll: 0, starchReserve: 0 })).toMatch(/fără cloroplaste/);
    expect(slideCaption("leaf", { chlorophyll: 0.86, starchReserve: 0 })).toMatch(/Multe cloroplaste/);
    expect(slideCaption("seed", { chlorophyll: 0, starchReserve: 1 })).toMatch(/pline de amidon/);
    expect(slideCaption("seed", { chlorophyll: 0, starchReserve: 0 })).toMatch(/s-a terminat/);
  });
});
