import { describe, expect, it } from "vitest";
import { chloroplastsPerCell } from "../leafSlides";
import { dividingCells, infectedShare, rootHairs } from "../rootSlides";
import { granulesInCell } from "../seedSlides";
import { MICRO_ZONES, clampCentre, looksAlike, slideCaption, slideLevel, slideShapes, whoHasMore, type Shape, type SlideInput } from "../slides";

const GOOD: SlideInput = {
  plant: 1,
  chlorophyll: 0.8,
  starchReserve: 1,
  turgor: 1,
  stomataOpen: 0.9,
  rootVigor: 0.9,
  soilMoisture: 0.55,
  nodulation: 0.8,
  germination: 1,
  health: 1,
  flower: 0.8,
  fill: 0.8,
};
const input = (own: Partial<SlideInput>): SlideInput => ({ ...GOOD, ...own });

const greens = (shapes: Shape[]) => shapes.filter((s) => s.kind === "ellipse" && s.rx < 5 && s.ry > 2).length;

describe("microscopul — imaginile", () => {
  it("aceeași stare dă același desen", () => {
    const state = input({ chlorophyll: 0.6, starchReserve: 0.4 });
    expect(slideShapes("leaf", 100, state)).toEqual(slideShapes("leaf", 100, state));
    expect(slideShapes("seed", 400, state)).toEqual(slideShapes("seed", 400, state));
  });

  it("celulele nu se mută când se schimbă clorofila; se schimbă doar cloroplastele", () => {
    const cells = (c: number) => slideShapes("leaf", 400, input({ chlorophyll: c, starchReserve: 0 })).filter((s) => s.kind === "poly");
    expect(cells(0)).toEqual(cells(1));
  });

  it("frunza de la lumină are mult mai multe cloroplaste decât cea de la întuneric", () => {
    expect(chloroplastsPerCell(400, 0.86)).toBeGreaterThanOrEqual(3 * chloroplastsPerCell(400, 0));
    expect(chloroplastsPerCell(100, 1)).toBeGreaterThan(chloroplastsPerCell(100, 0.3));
    const dark = slideShapes("leaf", 400, input({ chlorophyll: 0, starchReserve: 0 }));
    const lit = slideShapes("leaf", 400, input({ chlorophyll: 0.86, starchReserve: 0 }));
    expect(greens(lit)).toBeGreaterThan(3 * greens(dark));
  });

  it("amidonul din sămânță se golește odată cu rezerva", () => {
    expect(granulesInCell(1, 0.5)).toBe(9);
    expect(granulesInCell(0, 1)).toBe(0);
    const count = (s: number) => slideShapes("seed", 100, input({ chlorophyll: 0, starchReserve: s })).filter((x) => x.kind === "ellipse").length;
    expect(count(1)).toBeGreaterThan(count(0.4));
    expect(count(0)).toBe(0);
  });

  it("textul spune ce se vede", () => {
    expect(slideCaption("leaf", input({ chlorophyll: 0, starchReserve: 0 }))).toMatch(/fără cloroplaste/);
    expect(slideCaption("leaf", input({ chlorophyll: 0.86, starchReserve: 0 }))).toMatch(/Multe cloroplaste/);
    expect(slideCaption("seed", input({ chlorophyll: 0, starchReserve: 1 }))).toMatch(/pline de amidon/);
    expect(slideCaption("seed", input({ chlorophyll: 0, starchReserve: 0 }))).toMatch(/s-a terminat/);
  });

  it("fiecare zonă are desen și text, altele când plantei îi merge rău", () => {
    const bad = { ...(Object.fromEntries(Object.keys(GOOD).map((key) => [key, 0])) as unknown as SlideInput), plant: GOOD.plant };
    for (const zone of MICRO_ZONES) {
      for (const mag of [100, 400] as const) {
        const [good, poor] = [GOOD, bad].map((state) => JSON.stringify(slideShapes(zone, mag, state)));
        expect(good).not.toBe(poor);
        expect(good + poor).not.toMatch(/null/);
      }
      expect(slideLevel(zone, bad)).not.toBe(slideLevel(zone, GOOD));
    }
  });

  it("sămânța arată altfel uscată, umflată, pornită și putredă", () => {
    const seeds = [
      input({ germination: 0, soilMoisture: 0.1 }),
      input({ germination: 0.1 }),
      input({ germination: 0.8 }),
      input({ germination: 0.3, soilMoisture: 0.92, health: 0.4 }),
    ];
    expect(new Set(seeds.map((s) => slideLevel("seed", s))).size).toBe(4);
    expect(new Set(seeds.map((s) => JSON.stringify(slideShapes("seed", 400, s)))).size).toBe(4);
  });

  it("fiecare plantă are celulele ei, iar textul nu anunță diferențe care nu se văd", () => {
    for (const zone of MICRO_ZONES) {
      for (const mag of [100, 400] as const) {
        expect(slideShapes(zone, mag, input({ plant: 2 }))).not.toEqual(slideShapes(zone, mag, GOOD));
      }
      expect(looksAlike(zone, GOOD, input({ plant: 2 }))).toBe(true);
    }
    expect(looksAlike("nodule", input({ nodulation: 0.38 }), input({ nodulation: 0.42 }))).toBe(true);
    expect(looksAlike("nodule", input({ nodulation: 0.3 }), input({ nodulation: 0.9 }))).toBe(false);
  });

  it("o diferență mică de amidon se vede la ambele măriri", () => {
    const grains = (mag: 100 | 400, fill: number) =>
      slideShapes("pod", mag, input({ fill })).filter((s) => s.kind === "ellipse").length;
    for (const mag of [100, 400] as const) {
      expect(grains(mag, 0)).toBe(0);
      expect(grains(mag, 0.06)).toBeGreaterThan(0);
      expect(grains(mag, 0.12)).toBeGreaterThan(grains(mag, 0.06));
    }
    expect(slideLevel("pod", input({ fill: 0 }))).not.toBe(slideLevel("pod", input({ fill: 0.06 })));
    expect(whoHasMore("nodule", input({ nodulation: 0.68 }), input({ nodulation: 0.95 }))?.index).toBe(1);
    expect(whoHasMore("nodule", GOOD, GOOD)).toBeNull();
  });

  it("desenul ajunge până unde se poate trage imaginea", () => {
    for (const zone of MICRO_ZONES) {
      for (const mag of [100, 400] as const) {
        const xs = slideShapes(zone, mag, GOOD).flatMap((s) => (s.kind === "ellipse" ? [s.cx - s.rx, s.cx + s.rx] : s.points.map((p) => p[0])));
        const [side] = clampCentre(zone, mag, [999, 0]);
        expect(side).toBeGreaterThanOrEqual(70);
        if (zone === "nodule" && mag === 100) continue; // nodozitatea întreagă are loc în lentilă
        expect(Math.max(...xs)).toBeGreaterThan(side + 95);
        expect(Math.min(...xs)).toBeLessThan(-side - 95);
      }
    }
    // Pe verticală, unde țesutul sau pământul continuă dincolo de lentilă
    for (const zone of ["seed", "root", "stomata", "pod"] as const) {
      for (const mag of [100, 400] as const) {
        const ys = slideShapes(zone, mag, GOOD).flatMap((s) => (s.kind === "ellipse" ? [s.cy - s.ry, s.cy + s.ry] : s.points.map((p) => p[1])));
        expect(Math.min(...ys)).toBeLessThan(clampCentre(zone, mag, [0, -999])[1] - 95);
        expect(Math.max(...ys)).toBeGreaterThan(clampCentre(zone, mag, [0, 999])[1] + 95);
      }
    }
    expect(clampCentre("seed", 100, [10, -5])).toEqual([10, -5]);
  });

  it("rădăcina și nodozitatea sărăcesc odată cu planta", () => {
    expect(rootHairs(0.9)).toBeGreaterThan(3 * rootHairs(0.3));
    expect(dividingCells(0.9)).toBeGreaterThan(3 * dividingCells(0.25));
    expect(infectedShare(0.95)).toBeGreaterThan(2 * infectedShare(0.33));
  });
});
