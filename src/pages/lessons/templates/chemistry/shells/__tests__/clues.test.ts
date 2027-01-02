import { describe, expect, it } from "vitest";
import { MAX_VARIANT } from "../../../bench/measure/variant";
import { checkCounts, checkPlace, clueShort, clueText, cluesOf, type Clue } from "../clues";
import { outerOf, placeOf } from "../elementTable";
import { ELEMENTS, MAX_Z, SEATS, countsOf, elementAt } from "../shellModel";

const clue = (kind: Clue["kind"], z: number): Clue => ({ kind, element: elementAt(z) });

describe("indiciile unei variante", () => {
  it("sunt trei, de feluri diferite, despre elemente din grupe diferite și din mai multe perioade", () => {
    for (let variant = 1; variant <= MAX_VARIANT; variant++) {
      const clues = cluesOf(variant);
      const zs = clues.map(({ element }) => element.z);
      const periods = zs.map((z) => placeOf(z).period);
      const good = clues.map(({ kind }) => kind).join() === "last,z,next" && new Set(zs.map(outerOf)).size === 3 && periods.includes(2) && periods.includes(3);
      if (!good) throw new Error(`varianta ${variant}`);
    }
  });

  it("aceeași variantă dă mereu aceleași elemente", () => {
    expect(cluesOf(1)).toEqual(cluesOf(1));
    expect(new Set(Array.from({ length: 50 }, (_, i) => cluesOf(i + 1).map(({ element }) => element.symbol).join())).size).toBeGreaterThan(30);
  });

  it("se citesc ca în manual", () => {
    expect(clueText(clue("last", 15))).toBe("Pe ultimul strat, al 3-lea, are 5 electroni.");
    expect(clueText(clue("z", 14))).toBe("Are Z = 14.");
    expect(clueText(clue("next", 13))).toBe("Are un electron în plus față de magneziu (2, 8, 2).");
    expect([clue("last", 15), clue("z", 14), clue("next", 13)].map(clueShort)).toEqual(["5 pe stratul 3", "Z = 14", "Mg + 1 electron"]);
  });
});

describe("verificarea straturilor", () => {
  it("dintre toate alegerile posibile, doar cea corectă trece", () => {
    const all = SEATS.reduce<number[][]>((some, most) => some.flatMap((counts) => Array.from({ length: most + 1 }, (_, n) => [...counts, n])), [[]]);
    for (const { z } of ELEMENTS) expect(all.filter((counts) => checkCounts(clue("z", z), counts) === null)).toEqual([countsOf(z)]);
  });

  it("spune care strat are loc sau că nu se potrivește cu indiciul", () => {
    expect(checkCounts(clue("z", 15), [1, 8, 6, 0])).toEqual({ why: "inner", shell: 0 });
    expect(checkCounts(clue("z", 15), [2, 8, 0, 5])).toEqual({ why: "inner", shell: 2 });
    expect(checkCounts(clue("z", 15), [2, 8, 4, 0])).toEqual({ why: "clue" });
    expect(checkCounts(clue("z", 15), [0, 0, 0, 0])).toEqual({ why: "clue" });
  });
});

describe("verificarea locului", () => {
  it("trece doar locul elementului; întâi se corectează rândul, apoi coloana", () => {
    for (let z = 1; z <= MAX_Z; z++) {
      for (let picked = 1; picked <= MAX_Z; picked++) expect(checkPlace(z, picked) === null).toBe(z === picked);
    }
    expect(checkPlace(15, 7)).toBe("period");
    expect(checkPlace(15, 6)).toBe("period");
    expect(checkPlace(15, 16)).toBe("group");
  });
});
