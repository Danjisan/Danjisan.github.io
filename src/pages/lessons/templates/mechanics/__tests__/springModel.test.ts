import { describe, expect, it } from "vitest";
import { RELEASE_CM, SPRINGS, gramsOf, hungWith, lengthOf, motionAt, periodOf, reachOf, type Motion } from "../springModel";

describe("lungimea resortului", () => {
  it("e cea din tabelul planului", () => {
    const row = (id: "A" | "B" | "C") => [0, 100, 200, 300, 400, SPRINGS[id].parcel].map((g) => Number(lengthOf(SPRINGS[id], g).toFixed(6)));
    expect(row("A")).toEqual([5.4, 7.4, 9.4, 11.4, 13.4, 10.4]);
    expect(row("B")).toEqual([4.7, 6.3, 7.9, 9.5, 11.1, 10.3]);
    expect(row("C")).toEqual([4.8, 6.9, 9, 11.1, 13.2, 7.95]);
  });
});

describe("oscilația", () => {
  const hang: Motion = { spring: SPRINGS.A, from: 5.4, grams: 200, calm: false };
  const samples = (motion: Motion, until = 6) =>
    Array.from({ length: until * 200 }, (_, i) => ({ t: i / 200, ...motionAt(motion, i / 200) }));

  it("are perioada reală: cam 0,4 s la resortul A cu 200 g", () => {
    expect(periodOf(SPRINGS.A, 200)).toBeCloseTo(0.4, 2);
    // Măsurată din mișcare: de două ori timpul dintre două treceri prin poziția de repaus
    const crossings = samples(hang).filter(({ length }, i, all) => i > 0 && (length - 9.4) * (all[i - 1].length - 9.4) < 0).map(({ t }) => t);
    expect((crossings[4] - crossings[0]) / 2).toBeCloseTo(0.4, 1);
  });

  it("pornește de unde era resortul, trece de repaus și se liniștește în câteva secunde", () => {
    const all = samples(hang);
    expect(all[0].length).toBeCloseTo(5.4);
    expect(Math.max(...all.map(({ length }) => length))).toBeGreaterThan(9.4 + RELEASE_CM / 2);
    const still = all.find((s) => s.still)!;
    expect(still.length).toBeCloseTo(9.4, 10);
    expect(still.t).toBeGreaterThan(2);
    expect(still.t).toBeLessThan(5);
  });

  it("nu sare și nu trece de punctul cel mai jos calculat", () => {
    for (const spring of Object.values(SPRINGS)) {
      for (const grams of [50, 100, 200, 400]) {
        const all = samples({ spring, from: spring.rest, grams, calm: false });
        expect(Math.max(...all.map(({ length }) => length))).toBeLessThanOrEqual(reachOf(spring, grams) + 0.01);
        for (let i = 1; i < all.length; i++) expect(Math.abs(all[i].length - all[i - 1].length)).toBeLessThan(0.3);
      }
    }
  });

  it("se așază lin, fără să treacă de repaus, cu animațiile reduse sau când rămâne gol", () => {
    for (const motion of [{ ...hang, calm: true }, { ...hang, from: 9.4, grams: 0 }]) {
      const to = lengthOf(motion.spring, motion.grams);
      const gaps = samples(motion, 2).map(({ length }) => Math.abs(length - to));
      for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeLessThanOrEqual(gaps[i - 1] + 1e-9);
      expect(motionAt(motion, 1)).toEqual({ length: to, still: true });
    }
  });
});

describe("cârligul", () => {
  it("ține cel mult 400 g, iar pachetul stă singur", () => {
    expect(hungWith(["m200a"], "m200b")).toEqual(["m200a", "m200b"]);
    expect(hungWith(["m200a", "m200b"], "m100")).toBeNull();
    expect(hungWith(["m100", "m200a"], "parcel")).toEqual(["parcel"]);
    expect(hungWith(["parcel"], "m100")).toEqual(["m100"]);
    expect(gramsOf(["parcel"], SPRINGS.B)).toBe(350);
  });
});
