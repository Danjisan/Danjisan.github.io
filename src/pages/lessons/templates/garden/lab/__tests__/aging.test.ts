import { Color } from "three";
import { describe, expect, it } from "vitest";
import { shedLeaves } from "../../engine/structure";
import { POT_BOTTOM } from "../labModels";
import { leafLightAt, simulatePot, type PotChange } from "../potTimeline";
import { plantShape } from "../plantShape";

function pot(hour: number, changes: PotChange[] = [], seed = 1) {
  const run = simulatePot({ id: "A", seed, start: { place: "pervaz", soil: "neutru", watering: "normal" }, changes }, hour);
  const structure = run.structure;
  return { plant: run.plant, structure, shape: plantShape(structure, run.plant, leafLightAt(run.env, hour, 0)) };
}

/** Cea mai mare schimbare a formei de ofilire a unei frunze dintr-o oră în alta. */
const wiltOf = (p: ReturnType<typeof pot>) => p.shape.parts.find((x) => x.key === "3:0")!.morphs[1];

describe("frunzele îmbătrânesc, cad și se usucă treptat", () => {
  const toCabinet: PotChange[] = [{ at: 45 * 24, place: "dulap" }];

  it("planta mutată în dulap se lasă încet, iar când moare nu se schimbă brusc", () => {
    const runs = Array.from({ length: 24 * 14 }, (_, i) => pot(45 * 24 + i, toCabinet));
    const death = runs.findIndex((r) => r.plant.status === "dead");
    expect(death).toBeGreaterThan(24 * 5);
    for (let i = 1; i < runs.length; i++) expect(Math.abs(wiltOf(runs[i]) - wiltOf(runs[i - 1]))).toBeLessThan(0.05);
    expect(wiltOf(runs[death])).toBeGreaterThan(0.4);
    const channels = (r: ReturnType<typeof pot>) => new Color(r.shape.parts.find((x) => x.key === "3:0")!.color).toArray();
    for (let i = 1; i < runs.length; i++) {
      const [now, before] = [channels(runs[i]), channels(runs[i - 1])];
      expect(Math.max(...now.map((c, k) => Math.abs(c - before[k])))).toBeLessThan(0.04);
    }
    expect(runs[death].structure.dry).toBeLessThan(0.02);
    expect(pot((45 + 25) * 24, toCabinet).structure.dry).toBe(1);
  }, 20000);

  it("cât timp păstăile sunt verzi nu cade nicio frunză; când se coc, cad de jos în sus", () => {
    expect(shedLeaves(pot(55 * 24).structure)).toBe(0);
    for (const seed of [1, 2, 3, 4]) {
      const { structure } = pot(69 * 24, [], seed);
      const count = shedLeaves(structure);
      expect(count).toBeGreaterThan(0);
      expect(count).toBeLessThan(structure.nodes.length - 3);
      const ages = structure.nodes.slice(1).map((n) => n.leaf.aging);
      expect(ages[0]).toBe(1);
      expect(ages[ages.length - 1]).toBeLessThan(0.4);
    }
  });

  it("frunzele nu cad toate odată și ajung pe masă, lângă ghiveci", () => {
    let before = 0;
    for (let hour = 60 * 24; hour < 70 * 24; hour += 1) {
      const fallen = pot(hour).shape.parts.filter((p) => p.fallen).length;
      expect(fallen - before).toBeLessThanOrEqual(2);
      before = fallen;
    }
    expect(before).toBeGreaterThan(3);
    const landed = pot(69 * 24 + 20).shape.parts.filter((p) => p.fallen && Math.abs(p.position.y - POT_BOTTOM) < 0.01);
    expect(landed.length).toBeGreaterThan(2);
    for (const { position } of landed) expect(Math.hypot(position.x, position.z)).toBeGreaterThan(0.09);
  }, 20000);
});
