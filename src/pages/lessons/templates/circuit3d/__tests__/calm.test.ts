import { describe, expect, it } from "vitest";
import { REST_MS, switchSpeed } from "../calm";

/** Cât ține o trecere completă, în secunde */
const seconds = (sinceLastMs: number, calm = false) => 1 / switchSpeed(sinceLastMs, calm);

describe("aprinsul și stinsul", () => {
  it("o apăsare obișnuită schimbă lumina pe loc", () => {
    expect(seconds(Infinity)).toBeLessThan(0.1);
    expect(seconds(REST_MS)).toBeLessThan(0.1);
  });

  it("apăsările repezi nu fac ecranul să clipească", () => {
    expect(seconds(REST_MS - 1)).toBeGreaterThan(0.6);
    // Cel mult două schimbări bruște pe secundă, adică o clipire
    expect(1000 / REST_MS).toBeLessThanOrEqual(2);
  });

  it("cine cere mai puțină mișcare primește mereu trecerea lină", () => {
    expect(seconds(Infinity, true)).toBeGreaterThan(0.6);
  });
});
