import { describe, expect, it } from "vitest";
import { MAX_VARIANT } from "../../bench/measure/variant";
import { BASE, MAX_NEWTONS, RUNS, RUN_IDS, SURFACE_IDS, changedIn, changesTo, frictionOf, pulledTo, runOf, taskOf } from "../frictionModel";

const variants = Array.from({ length: MAX_VARIANT }, (_, i) => taskOf(i + 1));

describe("frecarea", () => {
  it("în orice variantă se citește pe o liniuță și încape pe dinamometru", () => {
    for (const task of variants) for (const id of RUN_IDS) {
      const friction = frictionOf(task, RUNS[id]);
      expect(Math.abs(friction * 10 - Math.round(friction * 10))).toBeLessThan(1e-9);
      expect(friction).toBeGreaterThanOrEqual(0.1);
      expect(friction).toBeLessThan(MAX_NEWTONS);
    }
  });

  it("suprafața și greutatea o schimbă, fața nu", () => {
    for (const task of variants) {
      const [wood, ice, rubber, heavy, turned] = RUN_IDS.map((id) => frictionOf(task, RUNS[id]));
      expect(ice).toBeLessThan(wood);
      expect(rubber).toBeGreaterThan(wood);
      expect(heavy).toBeCloseTo(2 * wood);
      expect(turned).toBe(wood);
      expect(rubber).not.toBeCloseTo(heavy);
    }
  });

  it("două lucruri schimbate deodată nu sunt o măsurătoare din tabel", () => {
    expect(runOf(BASE)).toBe("wood");
    expect(runOf({ ...BASE, turned: true })).toBe("turned");
    expect(runOf({ surface: "ice", heavy: true, turned: false })).toBeUndefined();
  });

  it("orice combinație încape pe scală, nu doar cele din tabel", () => {
    for (const task of variants) for (const surface of SURFACE_IDS) {
      expect(frictionOf(task, { surface, heavy: true, turned: true })).toBeLessThan(MAX_NEWTONS);
    }
  });

  it("corpul stă până când resortul se întinde cât frecarea, apoi alunecă; înapoi rămâne pe loc", () => {
    const start = { slide: 0, stretch: 0, from: 0 };
    expect(pulledTo(start, 11, 22, 58)).toEqual({ slide: 0, stretch: 11, from: 0 });
    const slid = pulledTo(start, 40, 22, 58);
    expect(slid).toEqual({ slide: 18, stretch: 22, from: 0 });
    expect(pulledTo(slid, 30, 22, 58)).toEqual({ slide: 18, stretch: 12, from: 0 });
    expect(pulledTo(slid, 5, 22, 58)).toEqual({ slide: 18, stretch: 0, from: 18 });
    expect(pulledTo(slid, 500, 22, 58)).toEqual({ slide: 58, stretch: 22, from: 0 });
  });

  it("spune ce s-a schimbat când s-au schimbat mai multe", () => {
    expect(changedIn({ surface: "rubber", heavy: true, turned: false })).toBe("suprafața și greutatea");
  });

  it("spune exact ce e de schimbat pe masă", () => {
    expect(changesTo({ surface: "rubber", heavy: false, turned: false }, "heavy")).toEqual(["alege lemnul", "pune greutatea"]);
    expect(changesTo({ ...BASE, heavy: true }, "turned")).toEqual(["ia greutatea", "pune-l pe fața mică"]);
    expect(changesTo(BASE, "wood")).toEqual([]);
  });
});
