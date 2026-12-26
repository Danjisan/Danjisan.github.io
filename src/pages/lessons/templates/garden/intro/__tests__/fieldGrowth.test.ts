import { Color, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { PIECE_STRIDE, TUBE_POINTS, TUBE_STRIDE, growPlant, pieceAt } from "../fieldGrowth";

const out = { position: new Vector3(), quaternion: new Quaternion(), color: new Color() };

describe("growPlant", () => {
  for (const seed of [1, 7, 21, 34]) {
    const plant = growPlant(seed);

    it(`sămânța ${seed} ajunge la frunze și păstăi`, () => {
      const shown = (part: string) =>
        plant.pieces.filter((p) => p.part.startsWith(part) && pieceAt(p, plant.frames, 1, out) > 0.02).length;
      expect(shown("part_leaf")).toBeGreaterThan(10);
      expect(shown("part_pod")).toBeGreaterThan(2);
      expect(plant.pieces.every((p) => pieceAt(p, plant.frames, 0, out) === 0)).toBe(true);
    });

    it(`sămânța ${seed} crește fără salturi și fără valori stricate`, () => {
      for (const { values } of [...plant.pieces, ...plant.tubes]) expect(values.every(Number.isFinite)).toBe(true);
      for (const { values } of plant.pieces) {
        for (let f = 1; f < plant.frames; f++) {
          const [a, b] = [f - 1, f].map((i) => new Vector3().fromArray(values, i * PIECE_STRIDE));
          expect(a.distanceTo(b)).toBeLessThan(0.12);
        }
      }
    });

    it(`tulpina ${seed} pornește din pământ și ajunge la înălțime de plantă`, () => {
      const stem = plant.tubes[0].values;
      const last = (plant.frames - 1) * TUBE_STRIDE;
      expect(stem[last + 1]).toBeLessThan(0);
      expect(stem[last + (TUBE_POINTS - 1) * 4 + 1]).toBeGreaterThan(0.15);
    });
  }
});
