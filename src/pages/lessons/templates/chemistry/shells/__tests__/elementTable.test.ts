import { describe, expect, it } from "vitest";
import { GROUPS, groupText, placeOf } from "../elementTable";
import { ELEMENTS } from "../shellModel";

describe("locul în tabelul periodic", () => {
  it("e cel din manual, pentru toate cele 20 de elemente", () => {
    // Grupa, perioada, de la H la Ca
    const known = ["1, 1", "18, 1", "1, 2", "2, 2", "13, 2", "14, 2", "15, 2", "16, 2", "17, 2", "18, 2", "1, 3", "2, 3", "13, 3", "14, 3", "15, 3", "16, 3", "17, 3", "18, 3", "1, 4", "2, 4"];
    expect(ELEMENTS.map(({ z }) => `${placeOf(z).group}, ${placeOf(z).period}`)).toEqual(known);
  });

  it("fiecare grupă e scrisă și în varianta veche", () => {
    expect(GROUPS.map(({ group }) => groupText(group))).toEqual(["1 (IA)", "2 (IIA)", "13 (IIIA)", "14 (IVA)", "15 (VA)", "16 (VIA)", "17 (VIIA)", "18 (VIIIA)"]);
  });
});
