import { describe, expect, it } from "vitest";
import { MAX_VARIANT } from "../../bench/measure/variant";
import { MARK_IDS, MAX_NEWTONS, missing, needleAt, offBy, readingAt, scaleOf, taskOf, ticksOf, worstOf } from "../dynamoModel";

describe("dinamometrul făcut de elev", () => {
  const task = { cmPerN: 2, weight: 2.4 };
  const good = { 0: needleAt(task, 0), 1: needleAt(task, 1), 2: needleAt(task, 2), 3: needleAt(task, 3) };

  it("în orice variantă corpul stă între semne, iar acul rămâne deasupra tabelului", () => {
    for (let i = 1; i <= MAX_VARIANT; i++) {
      const t = taskOf(i);
      expect(t.weight % 1).toBeGreaterThan(0.15);
      expect(t.weight % 1).toBeLessThan(0.85);
      expect(t.weight).toBeLessThan(MAX_NEWTONS - 1);
      expect(needleAt(t, 3) + 14 + 3 * 26).toBeLessThan(290);
      expect(needleAt(t, t.weight) + 14 + 44).toBeLessThan(290);
    }
  });

  it("cu semnele la ac, arată greutatea adevărată", () => {
    expect(readingAt(scaleOf(good), needleAt(task, 2.4))).toBeCloseTo(2.4);
    expect(readingAt(scaleOf(good), needleAt(task, 4.3))).toBeCloseTo(4.3);
  });

  it("un semn strâmb strică citirea de lângă el și e cel arătat pentru corectat", () => {
    const crooked = { ...good, 2: good[2] + 9 };
    expect(readingAt(scaleOf(crooked), needleAt(task, 2.4))).toBeCloseTo(2.2, 1);
    expect(worstOf(task, crooked)).toBe(2);
    expect(offBy(task, 2, crooked[2])).toBeCloseTo(0.25);
  });

  it("liniuțele merg din 0,1 în 0,1 N până la capătul scalei", () => {
    const ticks = ticksOf(scaleOf(good));
    expect(ticks).toHaveLength(MAX_NEWTONS * 10 + 1);
    expect(ticks[24].y).toBeCloseTo(needleAt(task, 2.4));
  });

  it("semnele se pot pune în orice ordine", () => {
    expect(missing({ 0: 60, 2: 130 })).toBe(1);
    expect(missing(good)).toBeUndefined();
    expect(MARK_IDS).toHaveLength(4);
  });
});
