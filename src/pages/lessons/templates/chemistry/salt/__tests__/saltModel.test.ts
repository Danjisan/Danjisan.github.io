import { describe, expect, it } from "vitest";
import { CELLS, countOf, emptyCrystal, firstFit, neighbours, place, rejectionAt, type Ion } from "../saltModel";

describe("cristalul de sare", () => {
  it("primul ion stă oriunde, următorii doar lângă o sarcină opusă", () => {
    const one = place(emptyCrystal(), 5, "na");
    expect(rejectionAt(emptyCrystal(), 9, "cl")).toBeNull();
    expect(rejectionAt(one, 5, "cl")).toBe("taken");
    expect(rejectionAt(one, 6, "na")).toBe("repelled");
    expect(rejectionAt(one, 6, "cl")).toBeNull();
    expect(rejectionAt(one, 15, "cl")).toBe("alone");
    // 3 și 4 sunt pe rânduri diferite, deci nu sunt vecine
    expect(neighbours(3)).toEqual([7, 2]);
  });

  it("oricum l-ai umple, iese câte un Na⁺ la un Cl⁻ și niciodată două sarcini la fel alături", () => {
    let seed = 11;
    const random = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
    for (let run = 0; run < 50; run++) {
      let crystal = emptyCrystal();
      for (let step = 0; step < 5000 && crystal.includes(null); step++) {
        const [cell, ion] = [random(CELLS), (["na", "cl"] as Ion[])[random(2)]];
        if (!rejectionAt(crystal, cell, ion)) crystal = place(crystal, cell, ion);
      }
      expect(countOf(crystal, "na")).toBe(8);
      expect(countOf(crystal, "cl")).toBe(8);
      crystal.forEach((ion, cell) => neighbours(cell).forEach((n) => expect(crystal[n]).not.toBe(ion)));
    }
  });

  it("prin atingere se poate umple tot, în orice ordine ai începe", () => {
    for (const first of ["na", "cl"] as Ion[]) {
      let crystal = emptyCrystal();
      for (let ion = first, i = 0; i < 40 && crystal.includes(null); i++, ion = ion === "na" ? "cl" : "na") {
        const cell = firstFit(crystal, ion);
        if (cell >= 0) crystal = place(crystal, cell, ion);
      }
      expect(crystal.includes(null)).toBe(false);
    }
  });
});
