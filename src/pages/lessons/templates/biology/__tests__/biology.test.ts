import { describe, expect, it } from "vitest";
import { LINKS, SPECIES_IDS, judge, linkOf } from "../deltaModel";
import { LAST_DAY, SLICE_IDS, coverage } from "../mouldModel";
import { MAX_VARIANT } from "../../bench/measure/variant";
import { DROP, FOCUS_START, KINDS, SHARP, START, blurAt, dropOf, hitAt, swim } from "../pondModel";

describe("picătura de baltă", () => {
  it("viețuitoarele rămân în picătură, oricât ar înota", () => {
    let all = START;
    let farthest = 0;
    for (let i = 0; i < 60 * 300; i++) {
      all = all.map((s) => swim(s, 1 / 60));
      for (const s of all) farthest = Math.max(farthest, Math.hypot(s.x, s.y));
    }
    expect(farthest).toBeLessThan(DROP);
  });

  it("mărimile sunt la scară, iar amiba e cea mai înceată", () => {
    const { paramecium, euglena, amoeba } = KINDS;
    expect(euglena.length).toBeLessThan(paramecium.length);
    expect(paramecium.length).toBeLessThan(amoeba.length);
    expect(amoeba.speed).toBeLessThan(euglena.speed / 5);
    // Încetinite la fel, deci raportul dintre ele rămâne cel real
    expect(paramecium.speed / euglena.speed).toBeCloseTo(10);
  });

  it("e clar doar în jurul unui loc, iar la ×400 se prinde mai greu", () => {
    expect(blurAt(62, 62, 100)).toBe(0);
    expect(blurAt(62, 62, 400)).toBe(0);
    expect(blurAt(72, 62, 400)).toBeGreaterThan(blurAt(72, 62, 100));
    expect(blurAt(FOCUS_START, SHARP[0], 100)).toBeGreaterThan(5);
  });

  it("în orice variantă viețuitoarele pornesc din picătură, la aceleași distanțe de mijloc", () => {
    const far = START.map((s) => Math.hypot(s.x, s.y));
    for (let variant = 1; variant <= MAX_VARIANT; variant += 37) {
      const { start, sharp } = dropOf(variant);
      start.forEach((s, i) => expect(Math.hypot(s.x, s.y)).toBeCloseTo(far[i]));
      expect(blurAt(FOCUS_START, sharp, 100)).toBeGreaterThan(1.5);
    }
  });

  it("atingi viețuitoarea cea mai apropiată, iar pe lângă, nimic", () => {
    expect(hitAt(START, { x: START[3].x + 30, y: START[3].y }, 130)?.id).toBe(3);
    expect(hitAt(START, { x: 0, y: 1000 }, 130)).toBeNull();
  });
});

describe("mucegaiul", () => {
  it("nu dă înapoi de la o zi la alta", () => {
    for (const id of SLICE_IDS) for (let day = 1; day <= LAST_DAY; day++) expect(coverage(id, day)).toBeGreaterThanOrEqual(coverage(id, day - 1));
  });

  it("la 25 °C crește puțin mai repede, frigul încetinește fără să oprească, iar pe uscat nu apare", () => {
    const end = Object.fromEntries(SLICE_IDS.map((id) => [id, coverage(id, LAST_DAY)]));
    expect(coverage("warm", 6)).toBeGreaterThan(coverage("control", 6));
    expect(end.warm).toBeLessThan(end.control * 1.3);
    expect(end.control).toBeGreaterThan(0.5);
    expect(end.cold).toBeGreaterThan(0);
    expect(end.cold).toBeLessThan(end.control / 5);
    expect(end.dry).toBe(0);
  });
});

describe("Delta", () => {
  it("săgeata merge de la hrană la cel care mănâncă", () => {
    expect(judge([], "plants", "rudd")).toBe("right");
    expect(judge([], "rudd", "plants")).toBe("reversed");
    expect(judge([], "plants", "pelican")).toBe("wrong");
    expect(judge(["plants>rudd"], "plants", "rudd")).toBe("again");
  });

  it("fiecare viețuitoare are cel puțin o legătură, iar plantele nu mănâncă pe nimeni", () => {
    for (const id of SPECIES_IDS) expect(LINKS.some((l) => l.split(">").includes(id))).toBe(true);
    for (const id of SPECIES_IDS) expect(LINKS).not.toContain(linkOf(id, "plants"));
  });
});
