import { describe, expect, it } from "vitest";
import { countBlooms } from "../../engine/blooms";
import { plantShape } from "../plantShape";
import { leafLightAt, simulatePot, type PotTimeline } from "../potTimeline";
import { crossingParts } from "./leafOverlap";

type Start = PotTimeline["start"];

function pot(day: number, start: Partial<Start> = {}, dryDays = 0, seed = 1) {
  const run = simulatePot(
    {
      id: "A",
      seed,
      start: { place: "pervaz", soil: "neutru", watering: "normal", ...start },
      changes: dryDays
        ? [{ at: 40 * 24, watering: "manual" }, { at: (40 + dryDays) * 24, watering: "normal" }]
        : [],
    },
    day * 24,
  );
  return { plant: run.plant, env: run.env, structure: run.structure, blooms: run.structure.blooms, ...countBlooms(run.structure.blooms, run.plant.status !== "dead") };
}

const sum = (f: (seed: number) => number) => [1, 2, 3, 4].reduce((total, seed) => total + f(seed), 0);

describe("florile și păstăile", () => {
  it("apar după ce planta are frunze, iar florile vin înaintea păstăilor", () => {
    expect(pot(25).blooms).toHaveLength(0);
    const early = pot(42);
    expect(early.flowers).toBeGreaterThan(0);
    expect(early.seeds).toBe(0);
    expect(pot(65).seeds).toBeGreaterThan(20);
  });

  it("solul nepotrivit și apa puțină întârzie florile și lasă mai puține boabe", () => {
    const good = sum((seed) => pot(68, {}, 0, seed).seeds);
    for (const start of [{ soil: "acid" }, { soil: "bazic" }, { watering: "low" }] satisfies Partial<Start>[]) {
      expect(pot(44, start).flowers).toBe(0);
      expect(sum((seed) => pot(68, start, 0, seed).seeds)).toBeLessThan(good * 0.6);
    }
  });

  it("o secetă scurtă la înflorire costă păstăi, dar planta își revine", () => {
    const dry = [1, 2, 3, 4].map((seed) => pot(62, {}, 4, seed));
    expect(dry.every((p) => p.plant.status === "mature")).toBe(true);
    expect(dry.reduce((n, p) => n + p.pods, 0)).toBeLessThan(sum((seed) => pot(62, {}, 0, seed).pods) * 0.85);
  });

  it("o plantă moartă nu mai are flori deschise", () => {
    const dead = pot(60, {}, 6);
    expect(dead.plant.status).toBe("dead");
    expect(dead.flowers).toBe(0);
  });

  it("păstăile vecine nu cresc una prin alta și rar trec printr-o frunză", () => {
    let pods = 0;
    let crossings = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { plant, structure, env } = pot(68, {}, 0, seed);
      const parts = plantShape(structure, plant, leafLightAt(env, 68 * 24)).parts.filter((p) => !p.fallen && p.scale > 0.012 && p.part !== "part_cotyledon");
      pods += parts.filter((p) => p.part === "part_pod").length;
      const pairs = crossingParts(parts).map((pair) => pair.split(" × ").map((key) => key.split(":")[0]));
      expect(pairs.filter(([a, b]) => a === b)).toEqual([]);
      crossings += pairs.length;
    }
    expect(crossings / pods).toBeLessThan(0.25);
  });

  it("aceeași sămânță dă aceleași flori", () => {
    expect(pot(60).blooms).toEqual(pot(60).blooms);
  });
});
