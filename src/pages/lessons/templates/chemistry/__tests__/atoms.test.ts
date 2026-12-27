import { describe, expect, it } from "vitest";
import { newPlaces, placeAtoms } from "../atomPlaces";
import { SODIUM, WATERS, beatAt, countsAt, labTimeAt, storyOf } from "../atomStory";
import { SHOW } from "../labSteps";
import { chancesOf, timelineOf, type Setup } from "../sodiumModel";

const quiet: Setup = { edgeMm: 5, waterMl: 100, paper: false, seed: 3 };
const loud = Array.from({ length: 60 }, (_, seed): Setup => ({ edgeMm: 14, waterMl: 60, paper: false, seed: seed + 1 })).find((setup) => timelineOf(setup).burst !== null)!;
const setups = [quiet, loud, SHOW];

describe("povestea atomilor", () => {
  it("ora din pahar merge doar înainte, de la început până la sfârșit", () => {
    expect(chancesOf(loud).burst).toBeGreaterThan(0.5);
    for (const setup of setups) {
      const story = storyOf(setup);
      let before = 0;
      for (let s = 0; s <= story.end; s += 0.1) {
        const t = labTimeAt(story, s);
        expect(t).toBeGreaterThanOrEqual(before);
        before = t;
      }
      expect(labTimeAt(story, 0)).toBe(0);
      const { burst, end } = timelineOf(setup);
      // Dacă experimentul explodează, aici paharul se oprește înainte: explozia are povestea ei
      expect(labTimeAt(story, story.end)).toBeCloseTo(burst === null ? end : burst - 0.05);
    }
  });
  it("nu se pierde niciun atom și nicio sarcină", () => {
    for (const setup of setups) {
      const story = storyOf(setup);
      for (let s = 0; s <= story.end; s += 0.25) {
        const n = countsAt(story, s);
        expect(n.sodium + n.ions).toBe(SODIUM);
        expect(n.water + n.hydroxide).toBe(WATERS);
      }
      expect(countsAt(story, 0)).toEqual({ sodium: 8, water: 12, ions: 0, hydroxide: 0, hydrogen: 0 });
      expect(countsAt(story, story.end)).toEqual({ sodium: 0, water: 4, ions: 8, hydroxide: 8, hydrogen: 4 });
      expect(beatAt(story, story.end)).toBe("done");
    }
  });
});

describe("locurile atomilor", () => {
  it("se mișcă lin, fără sărituri, și înapoi trec prin aceleași locuri", () => {
    for (const setup of setups) {
      const story = storyOf(setup);
      const flat = (s: number) => {
        const p = placeAtoms(setup, s, newPlaces());
        return [...p.na, ...p.oxygen, ...p.hydrogen.flat(), ...p.electrons, ...p.shared].map((at) => at.clone());
      };
      let before = flat(0);
      let farthest = 0;
      for (let s = 0.01; s <= story.end; s += 0.01) {
        const now = flat(s);
        now.forEach((at, i) => (farthest = Math.max(farthest, at.distanceTo(before[i]))));
        before = now;
      }
      expect(farthest).toBeLessThan(0.25);
      expect(flat(20)).toEqual(flat(20));
    }
  });
  it("atomii nu intră unul în altul la început și la sfârșit", () => {
    for (const setup of setups) {
      for (const s of [0, storyOf(setup).end]) {
        const { na, oxygen } = placeAtoms(setup, s, newPlaces());
        const all = [...na, ...oxygen];
        all.forEach((a, i) => all.slice(0, i).forEach((b) => expect(a.distanceTo(b)).toBeGreaterThan(2)));
      }
    }
  });
  it("apa are unghiul și legăturile ei, iar H₂ la fel", () => {
    for (const setup of setups) {
      const story = storyOf(setup);
      const start = placeAtoms(setup, 0, newPlaces());
      start.oxygen.forEach((o, i) => {
        const [a, b] = start.hydrogen[i].map((at) => at.clone().sub(o));
        expect(a.length()).toBeCloseTo(0.96);
        expect(b.length()).toBeCloseTo(0.96);
        expect((a.angleTo(b) * 180) / Math.PI).toBeCloseTo(104.5);
      });
      const last = placeAtoms(setup, story.end, newPlaces());
      for (let k = 0; k < 4; k++) {
        const [a, b] = [last.hydrogen[k * 2][0], last.hydrogen[k * 2 + 1][0]];
        expect(a.distanceTo(b)).toBeCloseTo(0.74);
        // Electronii din sodiu au rămas la oxigen, iar cei ai hidrogenilor sunt puși în comun
        for (const id of [k * 2, k * 2 + 1]) expect(last.electrons[id].distanceTo(last.oxygen[id])).toBeLessThan(1.3);
        for (const e of [last.shared[k * 2], last.shared[k * 2 + 1]]) expect(e.distanceTo(a.clone().add(b).multiplyScalar(0.5))).toBeLessThan(0.63);
      }
    }
  });
});
