import { describe, expect, it } from "vitest";
import { makeEnvironment } from "../environment";
import { FASOLE_CURVES } from "../fasoleCurves";
import { runPot, type PotEvent, type PotRun } from "../run";
import { initialStructure, type PlantStructure } from "../structure";
import type { Environment } from "../types";

const day = (n: number) => n * 24;

function grow(env: Environment, days: number, events: PotEvent[] = []) {
  const run = runPot({ curves: FASOLE_CURVES, env, events, structure: initialStructure(), toHour: day(days) });
  return { plant: run.plant, structure: run.structure! };
}

const length = (s: PlantStructure) => s.nodes.reduce((sum, n) => sum + n.internodeCm, 0);

describe("planta pe noduri", () => {
  it("internodurile însumate dau înălțimea din simulare", () => {
    for (const place of ["dulap", "camera", "pervaz", "lampa"] as const) {
      for (const d of [12, 20, 35, 60]) {
        const { plant, structure } = grow(makeEnvironment(place), d);
        expect(length(structure)).toBeCloseTo(plant.heightCm, 6);
      }
    }
  });

  it("crește fără salturi de la o oră la alta", () => {
    let run: PotRun = { plant: undefined!, env: makeEnvironment("pervaz"), structure: initialStructure() };
    for (let hour = 0; hour < day(60); hour++) {
      const next = runPot({ curves: FASOLE_CURVES, env: run.env, plant: run.plant, structure: run.structure, fromHour: hour, toHour: hour + 1 });
      const old = run.structure!.nodes;
      next.structure!.nodes.forEach((n, i) => {
        const prev = old[i];
        if (!prev) {
          if (n.kind === "trifoliate") expect(n.leaf.size).toBeLessThan(0.01);
          return;
        }
        expect(n.leaf.size - prev.leaf.size).toBeLessThan(0.03);
        expect(n.internodeCm - prev.internodeCm).toBeLessThan(0.15);
        expect(Math.abs(n.leaf.open - prev.leaf.open)).toBeLessThan(0.05);
      });
      run = next;
    }
    expect(run.structure!.nodes.length).toBeGreaterThanOrEqual(10);
  });

  it("nu schimbă simularea plantei", () => {
    const env = makeEnvironment("camera");
    const plain = runPot({ curves: FASOLE_CURVES, env, toHour: day(30) });
    expect(grow(env, 30).plant).toEqual(plain.plant);
    expect(plain.structure).toBeUndefined();
  });

  it("internodul crescut la întuneric rămâne lung după mutarea la lumină", () => {
    const toWindow: PotEvent = { at: day(14), kind: "env", env: makeEnvironment("pervaz") };
    const moved = grow(makeEnvironment("dulap"), 35, [toWindow]).structure;
    const lit = grow(makeEnvironment("pervaz"), 35).structure;
    expect(moved.nodes[0].internodeCm).toBeGreaterThan(lit.nodes[0].internodeCm * 1.3);
    expect(moved.nodes[0].stretch).toBeGreaterThan(0.4);
    expect(moved.nodes[3].stretch).toBeLessThan(0.1);
  });

  it("frunzele crescute cu puțină apă rămân mai mici", () => {
    const dry = grow(makeEnvironment("pervaz", { watering: "low" }), 45).structure;
    const wet = grow(makeEnvironment("pervaz"), 45).structure;
    expect(dry.nodes[2].leaf.size).toBeLessThan(wet.nodes[2].leaf.size * 0.9);
  });

  it("fără azot, frunzele de jos se îngălbenesc primele", () => {
    const { nodes } = grow(makeEnvironment("pervaz", { soilPH: 5 }), 40).structure;
    expect(nodes[1].leaf.chlorophyll).toBeLessThan(nodes[nodes.length - 2].leaf.chlorophyll - 0.2);
  });

  it("se curbează spre fereastră, dar nu sub lampă și nici în dulap", () => {
    expect(grow(makeEnvironment("pervaz"), 25).structure.nodes[1].lean).toBeGreaterThan(0.4);
    expect(grow(makeEnvironment("lampa"), 25).structure.nodes[1].lean).toBe(0);
    expect(grow(makeEnvironment("dulap"), 20).structure.nodes[1].lean).toBe(0);
  });
});
