import { describe, expect, it } from "vitest";
import { fromScheme, schemeEnd, storyOf, toScheme } from "../atomStory";
import { SHOW } from "../labSteps";
import { FRAME, schemeAt } from "../scheme";

const story = storyOf(SHOW);
const end = schemeEnd(story);

describe("schema ca în manual", () => {
  it("are mereu 42 de electroni și 8 nuclee, iar 2 electroni sunt din sodiu", () => {
    for (let s = 0; s <= end; s += 0.2) {
      const { electrons, cores } = schemeAt(story, s);
      // 2 × 11 de la sodiu, 2 × 10 de la apă
      expect(electrons).toHaveLength(42);
      expect(electrons.filter((e) => e.from === "sodium")).toHaveLength(2);
      expect(electrons.filter((e) => e.from === "hydrogen")).toHaveLength(4);
      expect(cores).toHaveLength(8);
    }
  });
  it("totul încape pe ecran și se mișcă fără sărituri", () => {
    let before = schemeAt(story, 0);
    const most = { x: 0, y: 0, jump: 0 };
    for (let s = 0; s <= end; s += 0.02) {
      const now = schemeAt(story, s);
      for (const { x, y, shells } of now.cores) {
        const r = Math.max(...shells.filter((shell) => shell.alpha > 0).map((shell) => shell.r));
        most.x = Math.max(most.x, Math.abs(x) + r);
        most.y = Math.max(most.y, Math.abs(y) + r);
      }
      now.electrons.forEach((e, i) => (most.jump = Math.max(most.jump, Math.hypot(e.x - before.electrons[i].x, e.y - before.electrons[i].y))));
      before = now;
    }
    expect(most.x).toBeLessThanOrEqual(FRAME.width / 2);
    expect(most.y).toBeLessThanOrEqual(FRAME.height / 2);
    expect(most.jump).toBeLessThan(0.25);
  });
  it("la sfârșit oxigenul are 8 electroni pe margine, unul de la sodiu, iar H₂ are doi în comun", () => {
    const { cores, electrons, names } = schemeAt(story, end);
    const near = (core: { x: number; y: number }, r: number) => electrons.filter((e) => Math.hypot(e.x - core.x, e.y - core.y) < r);
    for (const o of cores.filter((c) => c.kind === "o")) {
      expect(near(o, 1.95)).toHaveLength(10);
      expect(near(o, 1.95).filter((e) => e.from === "sodium")).toHaveLength(1);
    }
    for (const na of cores.filter((c) => c.kind === "na")) expect(near(na, 2.15)).toHaveLength(10);
    const pair = cores.filter((c) => c.kind === "h").map((h) => near(h, 1.1)).filter((list) => list.length === 2 && list.every((e) => e.from === "hydrogen"));
    expect(pair).toHaveLength(2);
    expect(pair[0]).toEqual(pair[1]);
    expect(names.filter((n) => n.alpha > 0).map((n) => n.text).sort()).toEqual(["2 NaOH", "HO⁻", "HO⁻", "Na⁺", "Na⁺"].sort());
  });
  it("la sfârșit ionii se atrag, dar nu se ating", () => {
    const { cores, charges, pulls } = schemeAt(story, end);
    const [na, o] = [cores.find((c) => c.kind === "na")!, cores.find((c) => c.kind === "o")!];
    expect(o.x - 1.9 - (na.x + 2.1)).toBeGreaterThan(1.2);
    expect(charges.map((c) => c.sign).join("")).toBe("+−+−");
    for (const { alpha } of [...charges, ...pulls]) expect(alpha).toBe(1);
    for (const { alpha } of [...schemeAt(story, 0).charges, ...schemeAt(story, 0).pulls]) expect(alpha).toBe(0);
  });
  it("electronii verzi stau mereu pe cercul hidrogenului lor, nu peste nucleu", () => {
    let closest = 9;
    for (let s = 0; s <= end; s += 0.05) {
      const { cores, electrons } = schemeAt(story, s);
      const green = electrons.filter((e) => e.from === "hydrogen");
      for (const h of cores.filter((c) => c.kind === "h")) for (const e of green) closest = Math.min(closest, Math.hypot(e.x - h.x, e.y - h.y));
    }
    expect(closest).toBeGreaterThan(0.85);
  });
  it("hidrogenii singuri au nume cât nu sunt nici în apă, nici în H₂", () => {
    const alone = (s: number) => schemeAt(story, s).names.filter((n) => n.text === "H" && n.alpha > 0.9).length;
    const { split } = story.pairs[0];
    expect([alone(0), alone(split[1]), alone(end)]).toEqual([0, 2, 0]);
  });
  it("electronul fiecărui hidrogen ajunge în locul gol al celuilalt", () => {
    const { split, join } = story.pairs[0];
    const holes = (s: number) => schemeAt(story, s).gaps.filter((gap) => gap.of === "hydrogen");
    expect(holes(0).map((gap) => gap.alpha)).toEqual([0, 0]);
    expect(holes(split[1]).map((gap) => gap.alpha)).toEqual([1, 1]);
    expect(holes(join[1]).map((gap) => gap.alpha)).toEqual([0, 0]);
    const green = schemeAt(story, join[1]).electrons.filter((e) => e.from === "hydrogen");
    for (const hole of holes(join[1])) expect(Math.min(...green.map((e) => Math.hypot(e.x - hole.x, e.y - hole.y)))).toBeLessThan(0.01);
  });
  it("H₂ urcă și nu se mai vede la sfârșit", () => {
    const gas = (s: number) => schemeAt(story, s).names.find((n) => n.text === "H₂")!;
    const formed = gas(story.pairs[0].join[1]);
    expect(formed.alpha).toBe(1);
    expect(gas(end).alpha).toBe(0);
    expect(gas(end).y).toBeLessThan(formed.y - 6);
    expect(schemeAt(story, end).cores.filter((c) => c.alpha === 0)).toHaveLength(2);
  });
  it("trecerea la 3D și înapoi păstrează clipa", () => {
    for (let s = 0; s <= story.end; s += 0.5) expect(fromScheme(story, toScheme(story, s))).toBeCloseTo(s);
    expect(toScheme(story, story.end)).toBeCloseTo(end);
  });
});
