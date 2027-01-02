import { describe, expect, it } from "vitest";
import { ELEMENTS, MAX_Z, SEATS, configurationOf, countsOf, elementAt, refusalAt, seatsOf } from "../shellModel";

describe("configurația primelor 20 de elemente", () => {
  it("e cea din manual, de la H la Ca", () => {
    const known = ["1", "2", "2, 1", "2, 2", "2, 3", "2, 4", "2, 5", "2, 6", "2, 7", "2, 8", "2, 8, 1", "2, 8, 2", "2, 8, 3", "2, 8, 4", "2, 8, 5", "2, 8, 6", "2, 8, 7", "2, 8, 8", "2, 8, 8, 1", "2, 8, 8, 2"];
    expect(known.map((_, i) => configurationOf(i + 1).join(", "))).toEqual(known);
  });

  it("nu răspunde în afara lor", () => {
    for (const z of [0, 21, 1.5]) expect(() => configurationOf(z)).toThrow(RangeError);
  });

  it("elementele sunt în ordinea numărului atomic", () => {
    expect(ELEMENTS.map(({ z }) => z)).toEqual(Array.from({ length: MAX_Z }, (_, i) => i + 1));
    expect([1, 2, 6, 11, 17, 20].map((z) => elementAt(z).symbol)).toEqual(["H", "He", "C", "Na", "Cl", "Ca"]);
  });
});

describe("unde are voie un electron", () => {
  it("straturile se ocupă de la nucleu spre exterior", () => {
    expect(refusalAt([0, 0, 0, 0], 0)).toBeNull();
    expect(refusalAt([1, 0, 0, 0], 1)).toEqual({ why: "inner", shell: 0 });
    expect(refusalAt([2, 7, 0, 0], 3)).toEqual({ why: "inner", shell: 1 });
    expect(refusalAt([2, 8, 7, 0], 3)).toEqual({ why: "inner", shell: 2 });
  });

  it("primele două straturi sunt pline, al treilea e doar stabil cu 8", () => {
    expect(refusalAt([2, 0, 0, 0], 0)).toEqual({ why: "full", shell: 0 });
    expect(refusalAt([2, 8, 0, 0], 1)).toEqual({ why: "full", shell: 1 });
    expect(refusalAt([2, 8, 8, 0], 2)).toEqual({ why: "stable", shell: 2 });
  });

  it("de la fiecare element la următorul, electronul nou are un singur strat bun", () => {
    for (let z = 2; z <= MAX_Z; z++) {
      const before = countsOf(z - 1);
      const good = before.flatMap((_, shell) => (refusalAt(before, shell) ? [] : [shell]));
      expect(good).toEqual([configurationOf(z).length - 1]);
    }
  });
});

it("electronii puși rămân pe loc când vine altul, fiecare la locul lui", () => {
  SEATS.forEach((all, shell) => {
    for (let n = 1; n <= all; n++) {
      expect(new Set(seatsOf(shell, n)).size).toBe(n);
      expect(seatsOf(shell, n).slice(0, -1)).toEqual(seatsOf(shell, n - 1));
    }
  });
});
