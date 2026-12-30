import { describe, expect, it } from "vitest";
import { ro } from "../../bench/stage";
import { MAX_VARIANT } from "../../bench/measure/variant";
import { MAX_NEWTONS, PLACE_IDS, WEIGHTS, bodyOf, marsGuesses, rowsOf, tiltOf, weightOf, withMasses } from "../weightModel";

describe("masă sau greutate", () => {
  it("greutatea se schimbă cu locul și încape pe dinamometru", () => {
    const [earth, moon, mars] = PLACE_IDS.map((place) => weightOf(500, place));
    expect(earth).toBeCloseTo(5);
    expect(moon).toBeCloseTo(0.8);
    expect(mars).toBeCloseTo(1.85);
    expect(earth).toBeLessThan(MAX_NEWTONS);
  });

  it("în orice variantă corpul se poate cântări cu masele de pe masă", () => {
    const sums = Object.values(WEIGHTS).reduce((all, grams) => all.flatMap((sum) => [sum, sum + grams]), [0]);
    const bodies = new Set(Array.from({ length: MAX_VARIANT }, (_, i) => bodyOf(i + 1)));
    expect([...bodies].sort((a, b) => a - b)).toEqual([150, 200, 250, 300, 350, 400, 450, 500]);
    for (const grams of bodies) expect(sums).toContain(grams);
  });

  it("balanța coboară spre partea mai grea și stă dreaptă la mase egale", () => {
    expect(tiltOf(500, 500)).toBe(0);
    expect(tiltOf(500, 300)).toBeLessThan(0);
    expect(tiltOf(0, 100)).toBeGreaterThan(0);
  });

  it("masa scrisă corect trece și unde balanța a stat dreaptă, fără să șteargă ce a scris elevul", () => {
    const rows = rowsOf(500);
    expect(withMasses({ earth: { mass: "500" } }, rows, ["earth", "moon"])).toEqual({ earth: { mass: "500" }, moon: { mass: "500" } });
    expect(withMasses({ earth: { mass: "500" }, moon: { weight: "0,8" } }, rows, ["moon"]).moon).toEqual({ weight: "0,8", mass: "500" });
    expect(withMasses({ earth: { mass: "500" }, moon: { mass: "80" } }, rows, ["moon"]).moon.mass).toBe("80");
    expect(withMasses({ earth: { mass: "400" } }, rows, ["moon"]).moon).toBeUndefined();
  });

  it("prezicerile pentru Marte se deosebesc și după rotunjire, la orice corp", () => {
    for (let i = 1; i <= MAX_VARIANT; i++) expect(new Set(Object.values(marsGuesses(bodyOf(i))).map((n) => ro(n, 1))).size).toBe(3);
  });
});
