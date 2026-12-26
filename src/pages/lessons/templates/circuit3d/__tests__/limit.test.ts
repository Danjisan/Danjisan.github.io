import { describe, expect, it } from "vitest";
import { LED_MAX_A, runDimmer, runLanternDimmer, runSwitch } from "../limit/limitCircuit";
import { ledLight } from "../pieces/ledSpec";

const AMOUNTS = [0, 0.25, 0.5, 0.75, 1];

describe("LED-ul fără rezistor", () => {
  it("primește prea mult curent, iar cu rezistor nu", () => {
    expect(runSwitch(true, false).tooMuch).toBe(true);
    expect(runSwitch(true, false).ledCurrent).toBeGreaterThan(LED_MAX_A);
    const safe = runSwitch(true, true);
    expect(safe.tooMuch).toBe(false);
    expect(safe.ledCurrent).toBeGreaterThan(0);
    expect(runSwitch(false, false).ledCurrent).toBe(0);
  });
});

describe("potențiometrul", () => {
  for (const [name, current] of [["pe masă", (a: number) => runDimmer(a).ledCurrent], ["în lanternă", (a: number) => runLanternDimmer(true, a)]] as const) {
    it(`${name}: cu cât învârți mai mult, cu atât luminează mai tare, fără să ardă LED-ul`, () => {
      const currents = AMOUNTS.map(current);
      currents.slice(1).forEach((c, i) => expect(c).toBeGreaterThan(currents[i]));
      expect(currents[0]).toBeGreaterThan(0);
      expect(currents.at(-1)).toBeLessThanOrEqual(LED_MAX_A);
      const light = (c: number) => ledLight(c, LED_MAX_A).level;
      expect(light(currents.at(-1)!) - light(currents[0])).toBeGreaterThan(0.4);
    });
  }
});
