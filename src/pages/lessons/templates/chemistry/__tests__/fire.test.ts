import { describe, expect, it } from "vitest";
import { FIRE_BEATS, FIRE_END, FIRE_SETUP, fireAt, fireLabTime } from "../fire";
import { FRAME } from "../scheme";
import { flameAt, timelineOf } from "../sodiumModel";

const heatEnd = FIRE_BEATS.find((b) => b.beat === "heat")!.to;
const near = (s: number, core: { x: number; y: number }, r: number) => fireAt(s).electrons.filter((e) => Math.hypot(e.x - core.x, e.y - core.y) < r);

describe("focul", () => {
  it("nu se pierde nimic: 2 oxigeni, 4 hidrogeni, 20 de electroni", () => {
    for (let s = 0; s < heatEnd; s += 0.2) {
      const { cores, electrons } = fireAt(s);
      expect(cores.map((c) => c.kind).sort().join("")).toBe("hhhhoo");
      expect(electrons).toHaveLength(20);
      expect(electrons.filter((e) => e.from === "hydrogen")).toHaveLength(4);
    }
  });
  it("la început și la sfârșit oxigenul are 8 pe margine și hidrogenul 2, între ele au locuri goale", () => {
    for (const s of [heatEnd - 0.01]) {
      const { cores, gaps } = fireAt(s);
      for (const c of cores) expect(near(s, c, c.kind === "o" ? 1.95 : 1.2)).toHaveLength(c.kind === "o" ? 10 : 2);
      expect(gaps.every((g) => g.alpha === 0)).toBe(true);
    }
    const alone = FIRE_BEATS.find((b) => b.beat === "break")!.to;
    for (const c of fireAt(alone).cores) expect(near(alone, c, c.kind === "o" ? 1.95 : 1.2)).toHaveLength(c.kind === "o" ? 8 : 1);
    expect(fireAt(alone).gaps.filter((g) => g.alpha === 1)).toHaveLength(8);
  });
  it("totul încape și se mișcă fără sărituri", () => {
    const most = { x: 0, y: 0, jump: 0 };
    let before = fireAt(0);
    for (let s = 0; s <= FIRE_END; s += 0.02) {
      const now = fireAt(s);
      for (const { x, y, shells } of now.cores) {
        const r = Math.max(...shells.map((shell) => shell.r));
        most.x = Math.max(most.x, Math.abs(x) + r);
        most.y = Math.max(most.y, Math.abs(y) + r);
      }
      if (now.electrons.length === before.electrons.length) now.electrons.forEach((e, i) => (most.jump = Math.max(most.jump, Math.hypot(e.x - before.electrons[i].x, e.y - before.electrons[i].y))));
      else expect(now.alpha).toBeLessThan(0.01);
      before = now;
    }
    expect(most.x).toBeLessThanOrEqual(FRAME.width / 2);
    expect(most.y).toBeLessThanOrEqual(FRAME.height / 2);
    expect(most.jump).toBeLessThan(0.25);
  });
  it("paharul din exemplu ia foc fără să explodeze, iar timpul lui merge doar înainte", () => {
    const { ignite, burst } = timelineOf(FIRE_SETUP);
    expect(ignite).not.toBeNull();
    expect(burst).toBeNull();
    let before = -1;
    for (let s = 0; s <= FIRE_END; s += 0.1) {
      const t = fireLabTime(FIRE_SETUP, s);
      expect(t).toBeGreaterThanOrEqual(before);
      before = t;
    }
    expect(flameAt(FIRE_SETUP, fireLabTime(FIRE_SETUP, 0))).toBe(0);
    expect(flameAt(FIRE_SETUP, fireLabTime(FIRE_SETUP, heatEnd))).toBeGreaterThan(1);
  });
});
