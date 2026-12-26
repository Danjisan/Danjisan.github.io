import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { INTRO_END, INTRO_FRAMES, LEAVES_FIELD, along, beanCover, beanDrop, fieldGrowth, frameAt, podDry, podOpen, podSize } from "../introTimeline";

describe("intro-ul fasolei", () => {
  it("ține cel mult 25 de secunde, cu cadrele în ordine și timp de citit", () => {
    expect(INTRO_END).toBeLessThanOrEqual(25);
    const starts = [...INTRO_FRAMES.map((f) => f.start), INTRO_END];
    for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(3);
  });

  it("găsește cadrul după timp", () => {
    expect(frameAt(-1)).toBe(0);
    INTRO_FRAMES.forEach((f, i) => expect(frameAt(f.start)).toBe(i));
    expect(frameAt(INTRO_END + 5)).toBe(INTRO_FRAMES.length - 1);
  });

  it("bobul cade, apoi e acoperit, apoi crește grădina", () => {
    expect(beanDrop(1.9)).toBe(1);
    expect(beanCover(1.7)).toBe(0);
    expect(beanCover(3.8)).toBe(1);
    expect(fieldGrowth(3.8)).toBe(0);
    expect(fieldGrowth(INTRO_FRAMES[2].start)).toBe(1);
  });

  it("păstaia se desface după ce s-a uscat aproape de tot și înainte să plece camera", () => {
    expect(podSize(INTRO_FRAMES[2].start)).toBe(1);
    expect(podOpen(INTRO_FRAMES[2].start)).toBe(0);
    expect(podDry(13.3)).toBeGreaterThan(0.9);
    expect(podOpen(LEAVES_FIELD - 0.5)).toBe(1);
  });

  it("camera trece prin puncte, fără salturi", () => {
    const at = (x: number) => new Vector3(x, 0, 0);
    const keys = [0, 1, 4, 5].map((time, i) => ({ time, position: at([0, 1, 2, 0][i]), gaze: at(0) }));
    const x = (time: number) => along(keys, time, "position", new Vector3()).x;
    for (const k of keys) expect(x(k.time)).toBeCloseTo(k.position.x, 6);
    for (let t = 0; t < 5; t += 0.01) expect(Math.abs(x(t + 0.01) - x(t))).toBeLessThan(0.05);
  });
});
