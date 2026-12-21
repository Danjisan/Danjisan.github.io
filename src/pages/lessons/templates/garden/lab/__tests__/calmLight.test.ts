import { describe, expect, it } from "vitest";
import { LAB_SPEEDS } from "../useLabClock";
import { NIGHT_LIGHT, calmMoisture, glide, isSteady, potLight, sceneDaylight } from "../calmLight";
import { simulatePot, type PotTimeline } from "../potTimeline";

const day = Array.from({ length: 24 }, (_, h) => h);
const pot: PotTimeline = { id: "A", seed: 1, start: { place: "pervaz", soil: "neutru", watering: "normal" }, changes: [] };
const still = { playing: false, speed: 1, scrubbing: false };

describe("lumina scenei nu clipește (epilepsie fotosensibilă)", () => {
  it.each(LAB_SPEEDS.filter((s) => s > 1))("la ×%i lumina rămâne constantă toată ziua", (speed) => {
    const steady = isSteady({ playing: true, speed, scrubbing: false });
    expect(new Set(day.map((h) => sceneDaylight(h, steady))).size).toBe(1);
    expect(new Set(day.map((h) => potLight(pot, h, steady))).size).toBe(1);
  });

  it("rămâne constantă și cât tragi de timp, sau dacă utilizatorul cere mai puțină mișcare", () => {
    expect(isSteady({ ...still, scrubbing: true })).toBe(true);
    expect(isSteady({ ...still, playing: true, reducedMotion: true })).toBe(true);
  });

  it("pe pauză și la ×1 se vede noaptea, dar niciodată neagră", () => {
    expect(isSteady(still)).toBe(false);
    expect(isSteady({ ...still, playing: true })).toBe(false);
    expect(Math.min(...day.map((h) => sceneDaylight(h, false)))).toBeCloseTo(NIGHT_LIGHT);
  });

  it("oricât de brusc s-ar schimba ținta, lumina nu poate clipi: zi–noapte–zi durează peste 2 secunde", () => {
    let value = 1;
    let seconds = 0;
    for (const target of [NIGHT_LIGHT, 1]) {
      while (value !== target) {
        value = glide(value, target, 1 / 60);
        seconds += 1 / 60;
      }
    }
    expect(seconds).toBeGreaterThan(2);
    // Un cadru întârziat nu are voie să sară peste trecere
    expect(glide(1, 0, 5)).toBeGreaterThan(0.9);
  });
});

describe("pământul nu clipește la fiecare udare", () => {
  const shownOver = (watering: "low" | "normal" | "high", fromDay: number, toDay: number) => {
    let shown = simulatePot({ ...pot, start: { ...pot.start, watering } }, 0).plant.soilMoisture;
    const list: number[] = [];
    for (let hour = 0; hour < toDay * 24; hour++) {
      shown = calmMoisture(shown, simulatePot({ ...pot, start: { ...pot.start, watering } }, hour).plant.soilMoisture);
      if (hour >= fromDay * 24) list.push(shown);
    }
    return list;
  };

  it.each(["low", "normal", "high"] as const)("udare „%s”: aceeași culoare zi de zi, deși umiditatea urcă și coboară", (watering) => {
    const list = shownOver(watering, 5, 40);
    // Când crește planta bea mai mult, deci culoarea poate aluneca într-o singură direcție, dar nu se întoarce.
    let turns = 0;
    let last = 0;
    for (let i = 1; i < list.length; i++) {
      const d = Math.sign(list[i] - list[i - 1]);
      if (d !== 0 && last !== 0 && d !== last) turns++;
      if (d !== 0) last = d;
    }
    expect(turns).toBeLessThanOrEqual(1);
  });

  it("dar uscarea adevărată se vede", () => {
    expect(calmMoisture(0.55, 0.05)).toBeLessThan(0.15);
  });
});
