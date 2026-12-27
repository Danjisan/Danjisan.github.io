import { describe, expect, it } from "vitest";
import { BURST_BEATS, BURST_END } from "../burst";
import { burstSchemeAt } from "../burstScheme";
import { FRAME } from "../scheme";

const from = (beat: string) => BURST_BEATS.find((b) => b.beat === beat)!.from;

describe("explozia ca schemă", () => {
  it("nu se pierde nimic: 4 atomi de sodiu, 3 molecule de apă, 74 de electroni", () => {
    for (let s = 0; s <= BURST_END; s += 0.25) {
      const { cores, electrons } = burstSchemeAt(s);
      expect(cores).toHaveLength(13);
      expect(electrons).toHaveLength(74);
      expect(electrons.filter((e) => e.from === "sodium")).toHaveLength(4);
      expect(electrons.filter((e) => e.from === "hydrogen")).toHaveLength(6);
    }
  });
  it("cât se resping, fiecare din cei trei are 10 electroni și un plus", () => {
    const { cores, electrons, charges } = burstSchemeAt(from("repel") + 5);
    for (const na of cores.filter((c) => c.kind === "na").slice(0, 3)) expect(electrons.filter((e) => e.alpha !== 0 && Math.hypot(e.x - na.x, e.y - na.y) < 2.5)).toHaveLength(10);
    expect(charges.filter((c) => c.alpha === 1)).toHaveLength(3);
  });
  it("până la explozie totul încape, atomii nu se suprapun și nimic nu sare", () => {
    const most = { x: 0, y: 0, jump: 0 };
    let near = 99;
    let before = burstSchemeAt(0);
    for (let s = 0; s <= BURST_END; s += 0.02) {
      const now = burstSchemeAt(s);
      now.electrons.forEach((e, i) => (most.jump = Math.max(most.jump, Math.hypot(e.x - before.electrons[i].x, e.y - before.electrons[i].y))));
      before = now;
      if (s >= from("boom")) continue;
      const seen = now.cores.filter((c) => c.alpha !== 0).map((c) => ({ ...c, r: Math.max(...c.shells.filter((x) => x.alpha > 0.5).map((x) => x.r), 0) }));
      for (const c of seen) {
        most.x = Math.max(most.x, Math.abs(c.x) + c.r);
        most.y = Math.max(most.y, Math.abs(c.y) + c.r);
        if (c.kind === "na") for (const o of seen) if (o !== c) near = Math.min(near, Math.hypot(o.x - c.x, o.y - c.y) - o.r - c.r);
      }
    }
    expect(most.x).toBeLessThanOrEqual(FRAME.width / 2 / 0.78);
    expect(most.y).toBeLessThanOrEqual(FRAME.height / 2 / 0.78);
    expect(near).toBeGreaterThan(-0.1);
    expect(most.jump).toBeLessThan(0.25);
  });
});
