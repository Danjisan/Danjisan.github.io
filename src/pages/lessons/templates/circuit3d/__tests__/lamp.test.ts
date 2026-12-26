import { describe, expect, it } from "vitest";
import { CHAPTER_01 } from "../../../../../content/circuits/chapters/01-primul-circuit";
import { BYPASS, GAP_IDS, LED_MAX_A, LOOP_WIRES, conducts, runGap, runLamp } from "../lamp/lampCircuit";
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
