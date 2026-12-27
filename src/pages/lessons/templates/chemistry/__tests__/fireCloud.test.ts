import { describe, expect, it } from "vitest";
import { FIRE_BEATS, FIRE_END } from "../fire";
import { GROUPS, closeToFire, fireCounts, lampAt, newFirePlaces, placeFire } from "../fireCloud";

const from = (beat: string) => FIRE_BEATS.find((b) => b.beat === beat)!.from;
const YELLOW = from("yellow");

describe("focul în 3D", () => {
  it("se mișcă fără sărituri și moleculele din grupe diferite nu se ating", () => {
    let [jump, near, wide] = [0, 99, 0];
    let before = placeFire(0, newFirePlaces());
    for (let s = 0; s < YELLOW; s += 0.02) {
      const now = placeFire(s, newFirePlaces());
      const [a, b] = [[...now.oxygen, ...now.hydrogen], [...before.oxygen, ...before.hydrogen]];
      a.forEach((p, i) => {
        jump = Math.max(jump, p.distanceTo(b[i]));
        wide = Math.max(wide, Math.abs(p.x));
      });
      now.oxygen.forEach((o, i) => now.hydrogen.forEach((h, k) => {
        if (i >> 1 !== k >> 2) near = Math.min(near, o.distanceTo(h));
      }));
      before = now;
    }
    expect(jump).toBeLessThan(0.15);
    expect(near).toBeGreaterThan(1.3);
    expect(wide).toBeLessThan(7.9);
  });
  it("prima grupă arde întâi, iar până la lumina galbenă totul e apă", () => {
    expect(fireCounts(0)).toEqual({ hydrogen: GROUPS * 2, oxygen: GROUPS, water: 0 });
    expect(fireCounts(from("heat"))).toEqual({ hydrogen: (GROUPS - 1) * 2, oxygen: GROUPS - 1, water: 2 });
    expect(fireCounts(YELLOW)).toEqual({ hydrogen: 0, oxygen: 0, water: GROUPS * 2 });
  });
  it("în apă fiecare oxigen are doi hidrogeni la 96 pm", () => {
    const p = placeFire(YELLOW, newFirePlaces());
    for (const o of p.oxygen) expect(p.hydrogen.filter((h) => Math.abs(h.distanceTo(o) - 0.96) < 0.01)).toHaveLength(2);
  });
  it("camera și lumina sodiului se schimbă lin", () => {
    let [camera, light] = [0, 0];
    for (let s = 0.02; s <= FIRE_END; s += 0.02) {
      camera = Math.max(camera, Math.abs(closeToFire(s) - closeToFire(s - 0.02)));
      for (let i = 0; i < 5; i++) light = Math.max(light, Math.abs(lampAt(i, s).raised * lampAt(i, s).seen - lampAt(i, s - 0.02).raised * lampAt(i, s - 0.02).seen));
    }
    expect(camera).toBeLessThan(0.03);
    expect(light).toBeLessThan(0.12);
  });
});
