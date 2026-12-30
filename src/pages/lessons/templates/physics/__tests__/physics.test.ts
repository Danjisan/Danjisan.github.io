import { describe, expect, it } from "vitest";
import { lensMarks } from "../../bench/lensMarks";
import { ro, stageIn } from "../../bench/stage";
import { toCheck } from "../../bench/measure/table";
import { MAX_VARIANT } from "../../bench/measure/variant";
import { BODY_IDS, COLUMNS, CYLINDER_ML, closestMetal, levelWith, massOf, rowsOf, taskOf, withDensities } from "../densityModel";

const VARIANT_ONE = { bodies: { A: { metal: "plumb", volume: 11 }, B: { metal: "aluminiu", volume: 12 }, C: { metal: "fier", volume: 8 } }, startMl: 35 };

describe("masa comună", () => {
  it.each([[360, 640], [375, 812], [412, 915], [1280, 800]])("la %i×%i scena încape sub bulă", (width, height) => {
    const { scale, left, top, cramped } = stageIn({ width, height, top: 120 });
    expect(cramped).toBe(false);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(top).toBeGreaterThanOrEqual(120);
    expect(top + 490 * scale).toBeLessThanOrEqual(height);
    // Zonele de 50 de unități rămân de cel puțin 44 px
    expect(50 * scale).toBeGreaterThanOrEqual(44);
  });

  it("lupa arată gradațiile din jurul valorii, fără cele din afara scării", () => {
    const marks = lensMarks({ value: 0.8, max: 5, minor: 0.1, perLabel: 5, gap: 17, reach: 76 });
    expect(marks.find(({ index }) => index === 8)!.offset).toBeCloseTo(0);
    expect(marks.filter(({ label }) => label).map(({ label }) => label)).toEqual(["0,5", "1,0"]);
    expect(lensMarks({ value: 0, max: 5, minor: 0.1, perLabel: 5, gap: 17, reach: 76 })[0].index).toBe(0);
  });
});

describe("densitatea", () => {
  const variants = Array.from({ length: MAX_VARIANT }, (_, i) => i + 1);

  it("în orice variantă corpurile încap, stau sub apă și o citire greșită cu 1 mL duce tot la metalul corect", () => {
    const bad = variants.filter((variant) => {
      const task = taskOf(variant);
      const all = BODY_IDS.map((id) => task.bodies[id]);
      return new Set(all.map(({ metal }) => metal)).size !== 3 || new Set(all.map(({ volume }) => volume)).size !== 3
        || BODY_IDS.some((id) => levelWith(task, id) > CYLINDER_ML)
        // Corpul e mai îngust decât cilindrul, deci mai înalt decât apa pe care o dezlocuiește
        || all.some(({ volume }) => volume * 1.3 > task.startMl + volume)
        || all.some((body) => [-1, 0, 1].some((error) => closestMetal(massOf(body) / (body.volume + error)) !== body.metal));
    });
    expect(bad).toEqual([]);
  });

  it("varianta 1 rămâne aceeași: linkurile trimise nu își schimbă datele", () => {
    expect(taskOf(1)).toEqual(VARIANT_ONE);
  });

  it("volumul scris ca nivel e de verificat, dar nu strică și densitatea socotită din el", () => {
    const task = taskOf(1);
    const mass = massOf(task.bodies.A);
    const level = levelWith(task, "A");
    const entries = { A: { mass: ro(mass, 1), level: String(level), volume: String(level), density: ro(mass / level, 2) } };
    expect(toCheck(COLUMNS, rowsOf(task), entries).map(({ row, column }) => row.id + column.key)).toEqual(["Avolume"]);
  });

  it("un nivel cu 1 mL greșit se acceptă, iar volumul se judecă după el", () => {
    const off = (level: string, volume: string) => toCheck(COLUMNS, rowsOf(taskOf(1), 35), { A: { level, volume } }).map(({ column }) => column.key);
    expect([off("46", "11"), off("47", "12"), off("46", "12"), off("48", "13")]).toEqual([[], [], ["volume"], ["level"]]);
  });

  it("după prima densitate socotită corect, pe celelalte le împarte lecția", () => {
    const rows = rowsOf(taskOf(1));
    const b = { mass: "32,4", level: "47", volume: "12" };
    const a = { mass: "124,3", level: "46", volume: "11" };
    expect(withDensities({ A: a, B: b }, rows, false).B.density).toBeUndefined();
    expect(withDensities({ A: { ...a, density: "20" }, B: b }, rows, false).B.density).toBeUndefined();
    expect(withDensities({ A: { ...a, density: "11,3" }, B: b }, rows, false).B.density).toBe("2,7");
    expect(withDensities({ A: { ...a, density: "11,3" }, B: { ...b, volume: "47" } }, rows, false).B.density).toBeUndefined();
  });
});
