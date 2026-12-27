import { describe, expect, it } from "vitest";
import { CUT, LUMP, cutForEdge, depthOf, edgeOfCut, squeeze, thickAt } from "../cutting";
import { SHOW, START, step, type Act, type Lab } from "../labSteps";
import { EDGE_MM, timelineOf } from "../sodiumModel";

const play = (from: Lab, ...acts: Act[]) => acts.reduce(step, from);
const prepared = play(START, { type: "begin" }, { type: "wear" }, { type: "pour", ml: 101 }, { type: "drip" }, { type: "dripped" }, { type: "read" });

describe("bucata mare de sodiu", () => {
  it("dă mai mult sodiu cu cât tai mai departe de vârf", () => {
    let before = 0;
    for (let x = 0.1; x <= LUMP.length; x += 0.1) {
      expect(edgeOfCut(x)).toBeGreaterThan(before);
      before = edgeOfCut(x);
    }
  });
  it("acoperă tot intervalul din model", () => {
    expect(edgeOfCut(CUT.min)).toBeCloseTo(EDGE_MM.min, 1);
    expect(edgeOfCut(CUT.max)).toBeCloseTo(EDGE_MM.max, 1);
    expect(CUT.max).toBeLessThan(LUMP.length - 0.5);
    expect(edgeOfCut(cutForEdge(8))).toBeCloseTo(8, 2);
  });
  it("cedează lângă lamă și rămâne neschimbată departe de ea", () => {
    const top = squeeze({ x: 1.5, y: thickAt(1.5), z: 0.5 }, 1.5, 1, 1);
    expect(top.y).toBeLessThan(thickAt(1.5) * 0.85);
    expect(squeeze({ x: 1.5, y: 0.2, z: 0.5 }, 1.5, 1, 1).z).toBeGreaterThan(0.55);
    expect(squeeze({ x: 4, y: 1, z: 0.5 }, 1.5, 1, 1).y).toBeCloseTo(1, 2);
    expect(squeeze({ x: 1.5, y: 1, z: 0.5 }, 1.5, 1, 0)).toEqual({ x: 1.5, y: 1, z: 0.5 });
    expect(depthOf(1.5, thickAt(1.5) + 1)).toBe(0);
    expect(depthOf(1.5, 0)).toBe(1);
  });
});

describe("pașii experimentului", () => {
  it("merg până la reacție", () => {
    const end = play(prepared, { type: "laid" }, { type: "sliced", cut: 1 }, { type: "splash", seed: 9, entry: { x: 1, z: 0 } });
    expect(end).toMatchObject({ phase: "react", waterMl: 100, cut: 1, seed: 9, entry: { x: 1 } });
  });
  it("așteaptă să citești despre indicator", () => {
    const wet = play(START, { type: "begin" }, { type: "wear" }, { type: "pour", ml: 50 }, { type: "drip" }, { type: "dripped" });
    expect(wet.phase).toBe("wet");
    expect(step(wet, { type: "read" }).phase).toBe("jar");
  });
  it("de la pahar treci la atomi și înapoi, cu aceeași reacție", () => {
    const reacted = play(prepared, { type: "laid" }, { type: "sliced", cut: 1 }, { type: "splash", seed: 9, entry: { x: 1, z: 0 } });
    expect(step(reacted, { type: "zoom" })).toEqual({ ...reacted, phase: "atoms" });
    expect(play(reacted, { type: "zoom" }, { type: "back" })).toEqual(reacted);
    expect(play(reacted, { type: "zoom" }, { type: "again" }).phase).toBe("water");
  });
  it("nu te lasă mai departe fără ochelari sau fără apă", () => {
    expect(play(START, { type: "begin" }, { type: "pour", ml: 100 }).phase).toBe("goggles");
    expect(play(START, { type: "begin" }, { type: "wear" }, { type: "drip" }).phase).toBe("water");
  });
  it("se oprește dacă pui mâna pe sodiu, apoi reia de unde ai greșit", () => {
    const burnt = step(prepared, { type: "touch" });
    expect(burnt.phase).toBe("burnt");
    expect(step(burnt, { type: "laid" })).toBe(burnt);
    expect(step(burnt, { type: "retry" }).phase).toBe("jar");
    const piece = play(prepared, { type: "laid" }, { type: "sliced", cut: 1 }, { type: "touch" }, { type: "retry" });
    expect(piece.phase).toBe("carry");
  });
  it("a doua oară nu mai scoate sodiul din borcan", () => {
    const again = play({ ...prepared, phase: "react", out: true }, { type: "again" });
    expect(again).toMatchObject({ phase: "water", waterMl: 0, seed: 0 });
    expect(play(again, { type: "pour", ml: 50 }, { type: "drip" }, { type: "dripped" }).phase).toBe("cut");
  });
  it("reacția de la început ia foc, pocnește și nu sparge paharul", () => {
    const { ignite, pops, shatters } = timelineOf(SHOW);
    expect(ignite).not.toBeNull();
    expect(pops.length).toBeGreaterThan(1);
    expect(shatters).toBe(false);
  });
});
