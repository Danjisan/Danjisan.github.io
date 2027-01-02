import { describe, expect, it } from "vitest";
import { MAX_VARIANT } from "../../bench/measure/variant";
import {
  LEVELS, MARK_TIMES, MOVER_IDS, STORIES, TIME_MAX, TRACK_MAX, WATCHED, exerciseOf, forgotStart, judgeSlope, lessonOf, mistakeIn, positionAt, readLevel, type Exercise,
} from "../arriveModel";

const VARIANTS = Array.from({ length: MAX_VARIANT }, (_, i) => i + 1);

describe("experiența", () => {
  it("are date curate la toate numerele de variantă", () => {
    for (const variant of VARIANTS) {
      const motion = lessonOf(variant);
      expect(positionAt(motion, motion.arrives)).toBe(motion.goal);
      expect(motion.goal % 10).toBe(0);
      expect(motion.goal).toBeLessThan(TRACK_MAX);
      expect(motion.start).toBeGreaterThan(0);
      expect(motion.arrives).toBeLessThan(TIME_MAX);
      // Se oprește cu mult înainte de linie: altfel nu ar fi nimic de prezis
      expect(motion.arrives - WATCHED).toBeGreaterThanOrEqual(4);
      for (const time of MARK_TIMES) expect(Number.isInteger(positionAt(motion, time))).toBe(true);
    }
  });
  it("are destule seturi de date", () => {
    expect(new Set(VARIANTS.map((v) => JSON.stringify(lessonOf(v)))).size).toBeGreaterThan(20);
  });
  it("judecă dreapta și recunoaște locul de pornire uitat", () => {
    const motion = { start: 10, speed: 4, goal: 70, arrives: 15 };
    expect(judgeSlope(4.2, motion)).toBe("good");
    expect(judgeSlope(3, motion)).toBe("low");
    expect(judgeSlope(5, motion)).toBe("high");
    expect(forgotStart(16, motion)).toBe(false);
    expect(forgotStart(17, motion)).toBe(true);
    expect(forgotStart(15, motion)).toBe(false);
  });
});

describe("exercițiile", () => {
  it.each(LEVELS)("nivelul %i: date curate la toate numerele", (level) => {
    const seen = new Set<string>();
    for (const variant of VARIANTS) {
      const exercise = exerciseOf(variant, level);
      const { mover, start, goal, arrives, speed, times } = exercise;
      seen.add(JSON.stringify(exercise));
      expect(positionAt(exercise, arrives)).toBe(goal);
      expect(goal).toBeLessThanOrEqual(STORIES[mover].max);
      expect(arrives).toBeGreaterThan(times[3]);
      expect(arrives).toBeLessThanOrEqual(TIME_MAX);
      expect(level === 1 ? start === 0 : start > 0).toBe(true);
      expect(mistakeIn(exercise, { speed, time: arrives })).toBeNull();
      // Răspunsul pripit nu iese niciodată corect din întâmplare
      if (level === 2) expect(mistakeIn(exercise, { speed, time: Math.round((goal / speed) * 100) / 100 })).toBe("time-start");
    }
    expect(seen.size).toBeGreaterThan(80);
  });
  it.each(LEVELS)("nivelul %i: fiecare personaj apare", (level) => {
    expect(new Set(VARIANTS.map((v) => exerciseOf(v, level).mover)).size).toBe(MOVER_IDS.length);
  });
  it("recunoaște greșelile frecvente", () => {
    const exercise: Exercise = { mover: "car", start: 10, speed: 4, goal: 70, arrives: 15, times: [0, 2, 4, 6] };
    const at = (speed: number, time: number) => mistakeIn(exercise, { speed, time });
    expect(at(8, 15)).toBe("speed-step");
    expect(at(0.25, 15)).toBe("speed-inverted");
    expect(at(5.67, 15)).toBe("speed-start");
    expect(at(7, 15)).toBe("speed");
    expect(at(4, 17.5)).toBe("time-start");
    expect(at(4, 9)).toBe("time-from-last");
    expect(at(4, 7.5)).toBe("time-steps");
    expect(at(4, 20)).toBe("time");
  });
  it("citește nivelul din link", () => {
    expect([readLevel("1"), readLevel("2"), readLevel("3"), readLevel(null)]).toEqual([1, 2, null, null]);
  });
});
