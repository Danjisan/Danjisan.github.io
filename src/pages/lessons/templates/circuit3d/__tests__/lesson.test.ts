import { describe, expect, it } from "vitest";
import { CHAPTER_01 } from "../../../../../content/circuits/chapters/01-primul-circuit";
import type { CircuitEdge } from "../../circuit/types";
import { terminalKey } from "../layout";
import { FIXED_WIRES, LAST_WIRE, LED_MAX_A, LESSON_TERMINALS, runLesson } from "../lesson/lessonBoard";
import { canConnect } from "../wires";

const pairs = (edges: CircuitEdge[]) => edges.map((e) => [terminalKey(e.from), terminalKey(e.to)]);
const lesson = CHAPTER_01.lessons.find((l) => l.id === "c1-bateria")!;
const attempt = lesson.steps.find((s) => s.kind === "try")!;

describe("lecția „Ce face bateria” în 3D", () => {
  it("are aceleași fire ca lecția de acum", () => {
    expect(pairs(FIXED_WIRES)).toEqual(attempt.board!.wires);
    expect(attempt.kind === "try" && attempt.solution.wires).toEqual(pairs([...FIXED_WIRES, LAST_WIRE]));
  });

  it("fără ultimul fir nu curge nimic; cu el, LED-ul luminează în limită", () => {
    const open = runLesson(FIXED_WIRES);
    expect(open.lit).toBe(false);
    expect([...open.wires.values()].every((a) => Math.abs(a) < 1e-6)).toBe(true);
    const closed = runLesson([...FIXED_WIRES, LAST_WIRE]);
    expect(closed.lit).toBe(true);
    expect(closed.ledCurrent).toBeLessThanOrEqual(LED_MAX_A);
    expect(closed.batteryCurrent).toBeCloseTo(closed.ledCurrent);
  });

  it("dintre toate firele posibile, doar cel care lipsește aprinde LED-ul", () => {
    const good = new Set([terminalKey(LAST_WIRE.from), terminalKey(LAST_WIRE.to)]);
    for (const [i, a] of LESSON_TERMINALS.entries()) {
      for (const b of LESSON_TERMINALS.slice(i + 1)) {
        if (!canConnect(FIXED_WIRES, a, b)) continue;
        const { lit } = runLesson([...FIXED_WIRES, { id: "w3", from: a, to: b }]);
        expect(lit, `${terminalKey(a)} – ${terminalKey(b)}`).toBe(good.has(terminalKey(a)) && good.has(terminalKey(b)));
      }
    }
  });
});
