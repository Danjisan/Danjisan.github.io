import { describe, expect, it } from "vitest";
import { KEYS_SPACE, LENS_RIM, LOADS, TRAY, benchLayout, isAtHook, isAtSpring, lensYAt, stackHeight, stackOffsets } from "../benchLayout";
import { LENS_PX_PER_MM, LENS_RADIUS, RULER_CM, RULER_PAD, RULER_WIDTH, lensMarks } from "../rulerScale";
import { SPRINGS, gramsOf, lengthOf, reachOf } from "../springModel";

const TOP = 126;
const phones = [[360, 640], [375, 812], [412, 915]] as const;

describe("scara riglei", () => {
  it("crește cu înălțimea: cam 13 px pe centimetru la 640 px, cam 26 la 812", () => {
    const scale = (width: number, height: number) => benchLayout({ width, height, top: TOP }).pxPerCm;
    expect(scale(360, 640)).toBeGreaterThan(12);
    expect(scale(360, 640)).toBeLessThan(15);
    expect(scale(375, 812)).toBeGreaterThan(23);
    expect(scale(375, 812)).toBeLessThan(29);
  });

  it("spune când telefonul e culcat", () => {
    expect(benchLayout({ width: 740, height: 360, top: TOP }).cramped).toBe(true);
    // Telefon mic, ținut în picioare, cu bara browserului la vedere
    expect(benchLayout({ width: 360, height: 560, top: 116 }).cramped).toBe(false);
  });

  it.each(phones)("la %i×%i totul încape, orice ai agăța", (width, height) => {
    const bench = benchLayout({ width, height, top: TOP });
    for (const ids of LOADS) {
      for (const spring of Object.values(SPRINGS)) {
        const lowest = bench.top.y + reachOf(spring, gramsOf(ids, spring)) * bench.pxPerCm + stackHeight(ids);
        expect(lowest).toBeLessThanOrEqual(bench.tableY + 0.001);
        expect(lengthOf(spring, gramsOf(ids, spring))).toBeLessThan(RULER_CM);
      }
    }
    expect(bench.ruler.y + RULER_PAD).toBe(bench.top.y);
    expect(bench.ruler.y + bench.rulerHeight).toBeLessThanOrEqual(bench.tableY);
    // Lupa nu atinge rigla și nici marginea ecranului
    expect(bench.lensX - LENS_RADIUS - LENS_RIM).toBeGreaterThan(bench.ruler.x + RULER_WIDTH);
    expect(bench.lensX + LENS_RADIUS + LENS_RIM).toBeLessThanOrEqual(width);
    expect(bench.parked.y).toBeGreaterThan(TOP);
    expect(TRAY.height + TRAY.bottom).toBeLessThan(KEYS_SPACE);
  });
});

describe("lupa", () => {
  const readings = Object.values(SPRINGS).flatMap((spring) => [0, 100, 200, 300, 400].map((g) => lengthOf(spring, g)));

  it("arată la fiecare citire o liniuță exact în dreptul acului", () => {
    for (const cm of readings) {
      const hit = lensMarks(cm).find(({ y }) => Math.abs(y) < 0.001);
      expect(hit?.mm).toBe(Math.round(cm * 10));
    }
  });

  it("are liniuțele la 7,6 px și mereu măcar o cifră întreagă", () => {
    for (let cm = 4; cm < 14.5; cm += 0.03) {
      const marks = lensMarks(cm);
      expect(marks[1].y - marks[0].y).toBeCloseTo(LENS_PX_PER_MM);
      expect(marks.some(({ label }) => label !== null)).toBe(true);
    }
  });

  it("stă în dreptul acului la toate citirile, și pe telefonul mic", () => {
    for (const [width, height] of phones) {
      const bench = benchLayout({ width, height, top: TOP });
      for (const cm of readings) {
        const needleY = bench.top.y + cm * bench.pxPerCm;
        expect(lensYAt(bench, needleY)).toBe(needleY);
      }
    }
  });
});

describe("prinsul", () => {
  const bench = benchLayout({ width: 360, height: 640, top: TOP });
  const needleY = bench.top.y + 5.4 * bench.pxPerCm;

  it("masa se agață lângă cârlig, nu și din tavă", () => {
    expect(isAtHook(bench, needleY, [], { x: bench.top.x + 20, y: needleY + 30 })).toBe(true);
    expect(isAtHook(bench, needleY, [], { x: 280, y: needleY })).toBe(false);
    expect(isAtHook(bench, needleY, [], { x: bench.top.x, y: bench.tray.top + 30 })).toBe(false);
  });

  it("rigla se prinde lângă resort, nu și unde stă sprijinită", () => {
    expect(isAtSpring(bench, { x: bench.ruler.x + 40, y: bench.ruler.y + 50 })).toBe(true);
    expect(isAtSpring(bench, bench.parked)).toBe(false);
  });

  it("masele stau una sub alta, fără să se atingă", () => {
    const [first, second] = stackOffsets(["m200a", "m200b"]);
    expect(second - first).toBeGreaterThan(26);
  });
});
