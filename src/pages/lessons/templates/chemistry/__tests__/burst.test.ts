import { describe, expect, it } from "vitest";
import { BURST_BEATS, BURST_END, BURST_SODIUM, BURST_WATERS, burstCounts, burstLabTime, newBurstPlaces, placeBurst } from "../burst";
import { SHOW } from "../labSteps";
import { timelineOf } from "../sodiumModel";

const from = (beat: string) => BURST_BEATS.find((b) => b.beat === beat)!.from;

describe("explozia atomilor", () => {
  it("se mișcă lin și trece prin aceleași locuri înapoi", () => {
    const flat = (s: number) => {
      const p = placeBurst(s, newBurstPlaces());
      return [...p.na, ...p.oxygen, ...p.hydrogen.flat(), ...p.electrons];
    };
    let before = flat(0);
    let farthest = 0;
    for (let s = 0.01; s <= BURST_END; s += 0.01) {
      const now = flat(s);
      for (let i = 0; i < now.length; i++) farthest = Math.max(farthest, now[i].distanceTo(before[i]));
      before = now;
    }
    expect(farthest).toBeLessThan(0.25);
    expect(flat(30)).toEqual(flat(30));
  });
  it("nu se pierde nimic, iar electronii pleacă din ce în ce mai des", () => {
    for (let s = 0; s <= BURST_END; s += 0.25) {
      const n = burstCounts(s);
      expect(n.sodium + n.ions).toBe(BURST_SODIUM);
      expect(n.water + n.hydroxide).toBe(BURST_WATERS);
    }
    expect(burstCounts(from("repel")).ions).toBe(7);
    const [start, middle, end] = [from("chain"), (from("chain") + from("boom")) / 2, from("boom") + 1].map((s) => burstCounts(s).ions);
    expect(end - middle).toBeGreaterThan(middle - start);
    expect(burstCounts(BURST_END)).toEqual({ sodium: 0, ions: 28, water: 2, hydroxide: 28, hydrogen: 14 });
  });
  it("țepii intră în apă, iar atomii de sodiu nu se suprapun până la explozie", () => {
    const p = placeBurst(from("chain"), newBurstPlaces());
    expect(Math.min(...p.na.map((at) => at.y))).toBeLessThan(-6);
    for (let s = 0; s < from("boom"); s += 0.5) {
      const { na } = placeBurst(s, newBurstPlaces());
      const near = Math.min(...na.flatMap((a, i) => na.slice(0, i).map((b) => a.distanceTo(b))));
      expect(near).toBeGreaterThan(2);
    }
  });
  it("explozia pică odată cu cea din pahar, iar ora merge doar înainte", () => {
    const { burst } = timelineOf(SHOW);
    expect(Math.abs(burstLabTime(SHOW, from("boom")) - burst!)).toBeLessThan(0.05);
    let before = 0;
    for (let s = 0; s <= BURST_END; s += 0.1) {
      const t = burstLabTime(SHOW, s);
      expect(t).toBeGreaterThanOrEqual(before);
      before = t;
    }
  });
});
