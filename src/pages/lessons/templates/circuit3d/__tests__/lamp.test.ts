import { describe, expect, it } from "vitest";
import { CHAPTER_01 } from "../../../../../content/circuits/chapters/01-primul-circuit";
import { BYPASS, GAP_IDS, LED_MAX_A, LOOP_WIRES, conducts, runGap, runHeadlight, runLamp } from "../lamp/lampCircuit";
import { stepCount } from "../lessonSteps";
import { canConnect } from "../wires";

describe("întrerupătorul făcut de tine", () => {
  it("cu golul liber nu curge nimic", () => {
    const { wires, ledCurrent } = runGap(null);
    expect(ledCurrent).toBe(0);
    expect([...wires.values()].every((a) => Math.abs(a) < 1e-6)).toBe(true);
  });

  it("doar obiectele de metal aprind LED-ul, în limita lui", () => {
    for (const id of GAP_IDS) {
      const { ledCurrent } = runGap(id);
      expect(ledCurrent > 0).toBe(id !== "eraser");
      expect(conducts(id)).toBe(id !== "eraser");
      expect(ledCurrent).toBeLessThanOrEqual(LED_MAX_A);
    }
  });
});

describe("lampa Anei", () => {
  it("cu firul care ocolește, luminează orice ar face întrerupătorul", () => {
    for (const on of [true, false]) {
      const { ledCurrent } = runLamp(on, true);
      expect(ledCurrent).toBeGreaterThan(0);
      expect(ledCurrent).toBeLessThanOrEqual(LED_MAX_A);
    }
  });

  it("cu întrerupătorul deschis, curentul trece doar prin firul care îl ocolește", () => {
    const { wires, ledCurrent } = runLamp(false, true);
    expect(wires.get(BYPASS.id)).toBeCloseTo(ledCurrent);
    expect(Math.abs(wires.get("w1") ?? 0)).toBeLessThan(1e-6);
    expect(Math.abs(wires.get("w2") ?? 0)).toBeLessThan(1e-6);
  });

  it("cu întrerupătorul închis, cele două drumuri își împart curentul", () => {
    const { wires, ledCurrent } = runLamp(true, true);
    expect(wires.get("w1")! + wires.get(BYPASS.id)!).toBeCloseTo(ledCurrent);
    expect(wires.get("w2")).toBeCloseTo(wires.get("w1")!);
    expect(wires.get("w3")).toBeCloseTo(ledCurrent);
  });

  it("fără firul acela, întrerupătorul o aprinde și o stinge", () => {
    expect(runLamp(true, false).ledCurrent).toBeGreaterThan(0);
    expect(runLamp(false, false).ledCurrent).toBe(0);
  });

  it("firul vinovat e unul care chiar se poate pune, iar lecția e cea din capitol", () => {
    expect(canConnect(LOOP_WIRES, BYPASS.from, BYPASS.to)).toBe(true);
    expect(CHAPTER_01.lessons.some((l) => l.id === "c1-intrerupator")).toBe(true);
  });
});

describe("farul bicicletei", () => {
  it("luminează doar cu LED-ul pus bine și butonul apăsat", () => {
    expect(runHeadlight(true, false).ledCurrent).toBeGreaterThan(0);
    expect(runHeadlight(true, false).ledCurrent).toBeLessThanOrEqual(LED_MAX_A);
    expect(runHeadlight(false, false).ledCurrent).toBe(0);
  });

  it("cu LED-ul invers nu curge nimic, prin niciun fir", () => {
    const { wires, ledCurrent } = runHeadlight(true, true);
    expect(ledCurrent).toBe(0);
    expect([...wires.values()].every((a) => Math.abs(a) < 1e-6)).toBe(true);
  });
});

describe("numărul de pași din lista capitolului", () => {
  it("e cel al lecției 3D, iar la lecțiile încă în 2D, cel din date", () => {
    const steps = Object.fromEntries(CHAPTER_01.lessons.map((l) => [l.id, stepCount(l)]));
    expect(steps).toMatchObject({ "c1-bateria": 3, "c1-inchis-deschis": 3, "c1-intrerupator": 3, "c1-led-sens": 3, "c1-rezistor": 3 });
    const old = CHAPTER_01.lessons.find((l) => l.id === "c1-singur")!;
    expect(steps["c1-singur"]).toBe(old.steps.length);
  });
});
