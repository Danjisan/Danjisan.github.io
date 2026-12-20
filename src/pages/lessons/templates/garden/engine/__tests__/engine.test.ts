import { describe, expect, it } from "vitest";
import { FASOLE_CURVES } from "../fasoleCurves";
import { makeEnvironment } from "../environment";
import { runPot, type PotEvent } from "../run";
import { initialPlant } from "../step";
import type { Environment, PlantState } from "../types";

const day = (n: number) => n * 24;

function grow(env: Environment, days: number, opts: { plant?: PlantState; events?: PotEvent[] } = {}) {
  return runPot({ curves: FASOLE_CURVES, env, toHour: day(days), ...opts }).plant;
}

/** Prima oră la care `done` e adevărat, sau null dacă nu se întâmplă în `maxDays`. */
function hoursUntil(env: Environment, done: (p: PlantState) => boolean, maxDays: number): number | null {
  let run = { plant: initialPlant(), env };
  for (let hour = 0; hour < day(maxDays); hour++) {
    run = runPot({ curves: FASOLE_CURVES, env: run.env, plant: run.plant, fromHour: hour, toHour: hour + 1 });
    if (done(run.plant)) return hour + 1;
  }
  return null;
}

const germinated = (p: PlantState) => p.germination >= 1;

describe("germinarea", () => {
  it("nu germinează în sol rece, iar sămânța udă putrezește", () => {
    const p = grow(makeEnvironment("pervaz", { soilTempC: 8, airTempC: 12 }), 20);
    expect(p.germination).toBe(0);
    expect(p.health).toBeLessThan(0.5);
    expect(p.status).toBe("stressed");
  });

  it("germinează mai repede în sol cald decât în sol răcoros", () => {
    const warm = hoursUntil(makeEnvironment("pervaz", { soilTempC: 25 }), germinated, 30);
    const cool = hoursUntil(makeEnvironment("pervaz", { soilTempC: 14 }), germinated, 30);
    expect(warm).not.toBeNull();
    expect(cool).not.toBeNull();
    expect(warm!).toBeLessThan(day(5));
    expect(cool!).toBeGreaterThan(warm! * 2);
  });

  it("germinează și la întuneric", () => {
    expect(grow(makeEnvironment("dulap"), 6).germination).toBe(1);
  });

  it("sămânța uscată nu germinează și nici nu pățește nimic", () => {
    const p = grow(makeEnvironment("pervaz", { watering: "manual" }), 10, { plant: initialPlant(0.1) });
    expect(p.germination).toBe(0);
    expect(p.health).toBe(1);
  });
});

describe("lumina", () => {
  it("la întuneric crește mai înaltă, dar palidă", () => {
    const dark = grow(makeEnvironment("dulap"), 15);
    const light = grow(makeEnvironment("pervaz"), 15);
    expect(dark.heightCm).toBeGreaterThan(light.heightCm);
    expect(dark.chlorophyll).toBeLessThan(0.05);
    expect(light.chlorophyll).toBeGreaterThan(0.8);
    expect(dark.etiolation).toBeGreaterThan(0.7);
    expect(light.etiolation).toBe(0);
  });

  it("la întuneric moare după ce termină rezerva din sămânță", () => {
    const p = grow(makeEnvironment("dulap"), 35);
    expect(p.starchReserve).toBe(0);
    expect(p.status).toBe("dead");
  });

  it("în mijlocul camerei crește mult mai încet decât pe pervaz", () => {
    const room = grow(makeEnvironment("camera"), 40);
    const sill = grow(makeEnvironment("pervaz"), 40);
    expect(sill.stage).toBeGreaterThan(room.stage + 0.25);
    expect(room.etiolation).toBeGreaterThan(0.2);
    expect(room.status).not.toBe("dead");
  });
});

describe("apa", () => {
  it("fără apă se ofilește, iar după udare își revine", () => {
    const env = makeEnvironment("pervaz");
    const stopWatering: PotEvent = { at: day(20), kind: "env", env: { watering: "manual" } };
    const dry = grow(env, 24, { events: [stopWatering] });
    expect(dry.turgor).toBeLessThan(0.4);
    expect(dry.status).toBe("stressed");

    const rescued = grow(env, 25, { events: [stopWatering, { at: day(24), kind: "water" }] });
    expect(rescued.turgor).toBeGreaterThan(0.8);
  });

  it("cu puțină apă rămâne mai mică și puțin ofilită", () => {
    const low = grow(makeEnvironment("pervaz", { watering: "low" }), 40);
    const normal = grow(makeEnvironment("pervaz"), 40);
    expect(low.stage).toBeLessThan(normal.stage - 0.15);
    expect(low.turgor).toBeLessThan(0.8);
    expect(low.status).not.toBe("dead");
  });

  it("prea multă apă sufocă rădăcinile", () => {
    const p = grow(makeEnvironment("pervaz", { watering: "high" }), 40);
    expect(p.rootVigor).toBeLessThan(0.4);
    expect(p.nodulation).toBeLessThan(0.1);
    expect(p.status).toBe("dead");
  });
});

describe("solul", () => {
  it("în sol acid apar puține nodozități, iar frunzele se îngălbenesc", () => {
    const acid = grow(makeEnvironment("pervaz", { soilPH: 5 }), 40);
    const neutral = grow(makeEnvironment("pervaz"), 40);
    expect(acid.nodulation).toBeLessThan(0.4);
    expect(neutral.nodulation).toBeGreaterThan(0.9);
    expect(acid.chlorophyll).toBeLessThan(0.65);
    expect(neutral.chlorophyll).toBeGreaterThan(0.9);
    expect(acid.stage).toBeLessThan(neutral.stage);
  });
});

describe("ciclul complet", () => {
  it("în condiții bune ajunge la maturitate în ~8 săptămâni", () => {
    const env = makeEnvironment("pervaz");
    const hours = hoursUntil(env, (p) => p.status === "mature", 70);
    expect(hours).not.toBeNull();
    expect(hours!).toBeGreaterThan(day(50));
    expect(hours!).toBeLessThan(day(60));

    const p = grow(env, 62);
    expect(p.stage).toBe(1);
    expect(p.heightCm).toBeCloseTo(FASOLE_CURVES.maxHeightCm, 0);
    expect(p.health).toBeGreaterThan(0.9);
  });

  it("o plantă moartă rămâne moartă, chiar dacă o uzi", () => {
    const dead = grow(makeEnvironment("dulap"), 35);
    const later = runPot({
      curves: FASOLE_CURVES,
      env: makeEnvironment("pervaz"),
      plant: dead,
      events: [{ at: day(36), kind: "water" }],
      fromHour: day(35),
      toHour: day(40),
    }).plant;
    expect(later).toEqual(dead);
  });
});

describe("timpul", () => {
  it("rulat pe bucăți dă același rezultat ca dintr-o bucată", () => {
    const env = makeEnvironment("pervaz", { watering: "manual" });
    const events: PotEvent[] = [
      { at: 30, kind: "water" },
      { at: 100.5, kind: "water", amount: 0.2 },
      { at: day(6), kind: "env", env: { watering: "normal", light: 0.9 } },
      { at: day(12), kind: "env", env: { soilPH: 5.5 } },
    ];
    const whole = runPot({ curves: FASOLE_CURVES, env, events, toHour: day(20) });

    const first = runPot({ curves: FASOLE_CURVES, env, events, toHour: 137 });
    const second = runPot({ ...first, curves: FASOLE_CURVES, events, fromHour: 137, toHour: day(9) });
    const third = runPot({ ...second, curves: FASOLE_CURVES, events, fromHour: day(9), toHour: day(20) });

    expect(third).toEqual(whole);
  });
});
