import { describe, expect, it } from "vitest";
import { createResolutionGovernor, levelsFor } from "../resolutionGovernor";

/** Rulează cadre a căror durată depinde de densitatea de acum; întoarce densitățile prin care trece. */
function play(msAt: (cap: number) => number, frames = 400): number[] {
  const next = createResolutionGovernor(levelsFor(2));
  const seen = [2];
  for (let i = 0; i < frames; i++) {
    const cap = next(msAt(seen[seen.length - 1]));
    if (cap !== null) seen.push(cap);
  }
  return seen;
}

describe("rezoluția adaptivă", () => {
  it("nu se atinge de un dispozitiv rapid", () => {
    expect(play(() => 16.7)).toEqual([2]);
  });

  it("coboară doar cât e nevoie", () => {
    expect(play((cap) => (cap > 1.5 ? 33 : 17))).toEqual([2, 1.5]);
    expect(play((cap) => 12 + 8 * cap * cap)).toEqual([2, 1.5, 1]);
  });

  it("rămâne jos dacă ajută, chiar dacă scena e încă lentă", () => {
    expect(play((cap) => 30 + 10 * cap)).toEqual([2, 1.5, 1]);
  });

  it("revine la calitatea bună când rezoluția nu ajută", () => {
    expect(play(() => 33)).toEqual([2, 1.5, 1, 2]);
  });

  it("nu ia în seamă pauzele și sughițurile rare", () => {
    let i = 0;
    expect(play(() => (++i % 50 === 0 ? 900 : i % 20 === 0 ? 120 : 16.7))).toEqual([2]);
  });

  it("nu încearcă densități pe care ecranul nu le are", () => {
    expect(levelsFor(1)).toEqual([2]);
    expect(levelsFor(1.5)).toEqual([2, 1]);
    expect(levelsFor(3)).toEqual([2, 1.5, 1]);
  });
});
