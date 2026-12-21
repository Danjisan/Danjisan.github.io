import { Color, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { makeEnvironment } from "../../engine/environment";
import { FASOLE_CURVES } from "../../engine/fasoleCurves";
import { runPot, type PotEvent, type PotRun } from "../../engine/run";
import { EMERGED_STAGE } from "../../engine/step";
import { initialStructure } from "../../engine/structure";
import { plantShape, rootShape, type PlantShape } from "../plantShape";
import { leafLightAt } from "../potTimeline";
import { crossingParts } from "./leafOverlap";

const day = (n: number) => n * 24;

function shapes(events: PotEvent[], place: "pervaz" | "dulap", days: number, seed = 1, fromStage = EMERGED_STAGE): PlantShape[] {
  const out: PlantShape[] = [];
  let run: PotRun = { plant: undefined!, env: makeEnvironment(place), structure: initialStructure(seed) };
  for (let hour = 0; hour < day(days); hour++) {
    run = runPot({ curves: FASOLE_CURVES, env: run.env, plant: run.plant, structure: run.structure, events, fromHour: hour, toHour: hour + 1 });
    if (run.plant.status === "dead") break;
    if (run.plant.stage >= fromStage) out.push(plantShape(run.structure!, run.plant, leafLightAt(run.env, hour)));
  }
  return out;
}

/** Cel mai mare drum făcut într-o oră de un vârf de frunză (m). */
function biggestJump(list: PlantShape[]): number {
  const tips = (s: PlantShape) =>
    // Frunzele care cad au voie să se miște repede
    new Map(s.parts.filter((p) => !p.fallen).map((p) => [p.key, new Vector3(p.scale, 0, 0).applyQuaternion(p.quaternion).add(p.position)]));
  let max = 0;
  for (let i = 1; i < list.length; i++) {
    const before = tips(list[i - 1]);
    for (const [key, tip] of tips(list[i])) {
      const old = before.get(key);
      if (old) max = Math.max(max, old.distanceTo(tip));
    }
  }
  return max;
}

describe("forma plantei pe noduri", () => {
  it.each([1, 2, 3, 4, 5, 6])("frunzele desfăcute nu stau una prin alta (sămânța %i)", (seed) => {
    // Mugurii mici se pot atinge. La lumină, două frunze mari se pot atinge câteva ore, cât se întorc după soare.
    const share = (place: "pervaz" | "dulap") => {
      const list = shapes([], place, place === "dulap" ? 26 : 50, seed).filter((_, i) => i % 7 === 0);
      const bad = list.filter((s) => crossingParts(s.parts.filter((p) => !p.fallen && p.scale > 0.02 && p.part.startsWith("part_leaf"))).length > 0);
      return bad.length / list.length;
    };
    expect(share("dulap")).toBe(0);
    expect(share("pervaz")).toBeLessThan(0.06);
  }, 20000);

  it("frunzele fac loc păstăilor: rar trece una printr-o frunză", () => {
    let pods = 0;
    const touching = new Set<string>();
    for (const seed of [348, 225, 1, 2, 3, 4]) {
      for (const d of [50, 56, 62]) {
        const run = runPot({ curves: FASOLE_CURVES, env: makeEnvironment("pervaz"), structure: initialStructure(seed), toHour: day(d) + 4 });
        const parts = plantShape(run.structure!, run.plant, leafLightAt(run.env, day(d) + 4)).parts.filter(
          (p) => !p.fallen && p.scale > 0.02 && (p.part === "part_pod" || p.part.startsWith("part_leaf")),
        );
        pods += parts.filter((p) => p.part === "part_pod").length;
        for (const pair of crossingParts(parts)) {
          const podsInPair = pair.split(" × ").filter((key) => key.startsWith("p"));
          if (podsInPair.length === 1) touching.add(`${seed}@${d} ${podsInPair[0]}`);
        }
      }
    }
    // Fără să se dea la o parte, ar fi în jur de 14%.
    expect(pods).toBeGreaterThan(100);
    expect(touching.size / pods).toBeLessThan(0.08);
  }, 20000);

  it.each([348, 225])("cât cresc păstăile, frunzele se dau la o parte treptat (sămânța %i)", (seed) => {
    expect(biggestJump(shapes([], "pervaz", 66, seed, 0.6))).toBeLessThan(0.025);
  }, 20000);

  it("frunzele urmează soarele de la o parte la alta, iar noaptea se lasă", () => {
    const env = makeEnvironment("pervaz");
    // Ora 0 a experimentului e 8 dimineața
    const [morning, evening, midnight] = [1, 10, 16].map((h) => leafLightAt(env, h));
    expect(morning.dir[0]).toBeLessThan(-0.2);
    expect(evening.dir[0]).toBeGreaterThan(0.2);
    expect(morning.night).toBe(0);
    expect(midnight.night).toBeGreaterThan(0.8);
    expect(leafLightAt(makeEnvironment("dulap"), 1).dir).toEqual([0, 1, 0]);
  });

  it.each(["pervaz", "dulap"] as const)("crește fără salturi, de la sămânță încolo (%s)", (place) => {
    const list = shapes([], place, place === "dulap" ? 26 : 60, 1, 0);
    expect(biggestJump(list)).toBeLessThan(0.025);
    for (let i = 1; i < list.length; i++) {
      expect(list[i].tip.distanceTo(list[i - 1].tip)).toBeLessThan(0.006);
      const [now, before] = [list[i].coat, list[i - 1].coat];
      if (now && before) expect(now.position.distanceTo(before.position)).toBeLessThan(0.001);
    }
  });

  it("sămânța se ridică din coajă, iar coaja rămâne în pământ", () => {
    const list = shapes([], "pervaz", 25, 1, 0);
    expect(list[0].stem).toBeNull();
    expect(list[0].coat!.position.y).toBeLessThan(-0.015);
    const last = list[list.length - 1];
    expect(last.coat!.position.y).toBeLessThan(-0.01);
    expect(last.parts.find((p) => p.part === "part_cotyledon")!.position.y).toBeGreaterThan(0.02);
  });

  it("tulpina și rădăcina se întâlnesc la colet cu aceeași grosime", () => {
    for (const d of [8, 12, 20, 45]) {
      const run = runPot({ curves: FASOLE_CURVES, env: makeEnvironment("pervaz"), structure: initialStructure(3), toHour: day(d) });
      const { stem } = plantShape(run.structure!, run.plant, leafLightAt(run.env, day(d)));
      const { tap } = rootShape(run.structure!, run.plant, new Color());
      expect(tap!.points[0].distanceTo(stem!.points[0])).toBeLessThan(1e-6);
      expect(tap!.radii[0]).toBeCloseTo(stem!.radii[0], 4);
    }
  });

  it("două semințe dau plante diferite, aceeași sămânță dă aceeași plantă", () => {
    const at = (seed: number) => shapes([], "pervaz", 30, seed).pop()!;
    const tips = (s: PlantShape) => s.parts.map((p) => p.position.toArray());
    expect(tips(at(1))).toEqual(tips(at(1)));
    expect(tips(at(1))).not.toEqual(tips(at(2)));
  });

  it("mutată din dulap la lumină și apoi uscată, frunzele se mișcă treptat", () => {
    const events: PotEvent[] = [
      { at: day(14), kind: "env", env: makeEnvironment("pervaz") },
      { at: day(30), kind: "env", env: { watering: "manual" } },
      { at: day(34), kind: "water" },
    ];
    // Udarea după secetă ridică frunzele repede, dar tot în câteva ore.
    expect(biggestJump(shapes(events, "dulap", 40))).toBeLessThan(0.03);
  });

  it("are numai coordonate valide", () => {
    for (const shape of shapes([], "dulap", 20, 1, 0)) {
      for (const p of shape.parts) expect([...p.position.toArray(), ...p.quaternion.toArray(), p.scale].every(Number.isFinite)).toBe(true);
      for (const t of [...shape.petioles, ...(shape.stem ? [shape.stem] : [])]) expect(t.points.every((v) => v.toArray().every(Number.isFinite))).toBe(true);
    }
  });
});
