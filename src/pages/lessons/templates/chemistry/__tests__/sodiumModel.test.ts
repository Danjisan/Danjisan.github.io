import { describe, expect, it } from "vitest";
import { BALL, BEAKER, DYE_COUNT, EDGE_MM, WATER_ML, chancesOf, dyeAt, flameAt, levelAt, levelOf, momentAt, pieceAt, puddleAt, reactedAt, readingsAt, timelineOf, type Setup } from "../sodiumModel";

const make = (edgeMm: number, waterMl = 100, paper = false, seed = 1): Setup => ({ edgeMm, waterMl, paper, seed });
const EDGES = [EDGE_MM.min, 4, 6, 7.5, 9, 10, 12, 15, EDGE_MM.max];
const WATERS = [WATER_ML.min, 50, 100, WATER_ML.max];
/** Toate mărimile, fiecare cu mai multe trageri la sorți */
const ALL = EDGES.flatMap((edge) => WATERS.flatMap((water) => [false, true].flatMap((paper) => [0, 1, 2, 3, 4, 5].map((seed) => make(edge, water, paper, seed)))));
const steps = (setup: Setup, count = 120) => Array.from({ length: count }, (_, i) => (i / (count - 1)) * timelineOf(setup).end);
/** Cât de des se întâmplă ceva, din 400 de încercări */
const often = (test: (setup: Setup) => boolean, edgeMm: number, waterMl = 100) =>
  Array.from({ length: 400 }, (_, i) => test(make(edgeMm, waterMl, false, i + 1))).filter(Boolean).length / 400;
const bursts = (setup: Setup) => timelineOf(setup).burst !== null;
const shatters = (setup: Setup) => timelineOf(setup).shatters;

describe("sodiu + apă: cantitățile", () => {
  it("un cub de 4 mm în 100 ml: calculul de mână", () => {
    // 0,062 g = 2,69 mmol → 497 J, 32 ml hidrogen, 0,027 mol/l NaOH
    const end = readingsAt(make(4, 100, false, 0), 60);
    expect(end.celsius).toBeCloseTo(21.2, 1);
    expect(end.hydrogenMl).toBeCloseTo(32.3, 0);
    expect(end.ph).toBeCloseTo(12.43, 1);
  });

  it("apa de două ori mai multă se încălzește de două ori mai puțin", () => {
    const warm = (waterMl: number) => readingsAt(make(6, waterMl, false, 0), 60).celsius - 20;
    expect(warm(100)).toBeCloseTo(2 * warm(200), 5);
  });

  it("înainte de contact nu se schimbă nimic, iar apa nu trece de 100 °C", () => {
    for (const setup of ALL) {
      expect(readingsAt(setup, 0)).toEqual({ celsius: 20, ph: 7, hydrogenMl: 0 });
      const end = readingsAt(setup, 60);
      expect(end.celsius).toBeLessThanOrEqual(100);
      expect(end.ph).toBeLessThanOrEqual(14);
    }
  });
});

describe("sodiu + apă: șansele", () => {
  it("cresc cu fiecare jumătate de milimetru de sodiu", () => {
    for (const water of WATERS) {
      for (let edge = EDGE_MM.min; edge < EDGE_MM.max; edge += EDGE_MM.step) {
        const [a, b] = [chancesOf(make(edge, water)), chancesOf(make(edge + EDGE_MM.step, water))];
        expect(b.burst).toBeGreaterThanOrEqual(a.burst);
        expect(b.shatter).toBeGreaterThanOrEqual(a.shatter);
        expect(b.splash).toBeGreaterThan(a.splash);
        expect(a.shatter).toBeLessThanOrEqual(a.burst);
      }
    }
  });

  it("nimic nu e sigur la mijloc, iar capetele sunt aproape sigure", () => {
    expect(chancesOf(make(4)).burst).toBeLessThan(0.02);
    expect(chancesOf(make(10)).burst).toBeGreaterThan(0.4);
    expect(chancesOf(make(10)).burst).toBeLessThan(0.85);
    expect(chancesOf(make(20)).shatter).toBeGreaterThan(0.9);
  });

  it("paharul mai plin lasă mai ușor stropii să iasă", () => {
    expect(chancesOf(make(6, 200)).splash).toBeGreaterThan(chancesOf(make(6, 50)).splash);
  });

  it("din multe încercări, rezultatele ies cam cât spun șansele", () => {
    for (const edge of [6, 9, 10, 12, 14, 17]) {
      expect(Math.abs(often(bursts, edge) - chancesOf(make(edge)).burst)).toBeLessThan(0.08);
      expect(Math.abs(often(shatters, edge) - chancesOf(make(edge)).shatter)).toBeLessThan(0.08);
    }
  });

  it("aceeași încercare dă mereu aceeași reacție", () => {
    expect(timelineOf(make(10, 100, false, 77))).toEqual(timelineOf(make(10, 100, false, 77)));
  });

  it("până nu dai drumul, nu e hotărât nimic", () => {
    for (const edge of EDGES) expect(timelineOf(make(edge, 100, false, 0)).burst).toBeNull();
  });
});

describe("sodiu + apă: ce se vede", () => {
  it("se topește treptat, iar bucata mare mai încet", () => {
    const small = timelineOf(make(4, 100, false, 0));
    expect(small.melted - small.contact).toBeGreaterThan(2);
    expect(timelineOf(make(12, 100, false, 0)).melted).toBeGreaterThan(small.melted + 1.5);
    expect(pieceAt(make(4, 100, false, 0), 1).molten).toBeLessThan(0.2);
  });

  it("pe hârtie sau în apă puțină sodiul stă pe loc și ia foc", () => {
    for (const setup of [make(4, 100, true), make(4, 10)]) {
      expect(timelineOf(setup).ignite).not.toBeNull();
      expect(Math.hypot(pieceAt(setup, 5).x, pieceAt(setup, 5).z)).toBeLessThan(0.1);
    }
    expect(momentAt(make(4, 10), 0.8)).toBe("grounded");
  });

  it("bila rămâne în pahar, iar sodiul doar scade", () => {
    for (const setup of ALL) {
      let before = 0;
      for (const t of steps(setup)) {
        const { x, z, size } = pieceAt(setup, t);
        if (Math.hypot(x, z) + size * BALL > BEAKER.inner + 0.05) expect.fail(`iese din pahar: ${JSON.stringify(setup)} la ${t}`);
        const reacted = reactedAt(setup, t);
        if (reacted < before) expect.fail(`sodiul crește: ${JSON.stringify(setup)} la ${t}`);
        before = reacted;
      }
    }
  });

  it("bila nu sare dintr-un loc în altul", () => {
    for (const setup of ALL) {
      const { contact, gone } = timelineOf(setup);
      for (let t = contact; t < gone - 0.02; t += 0.016) {
        const a = pieceAt(setup, t);
        const b = pieceAt(setup, t + 0.016);
        if (Math.hypot(a.x - b.x, a.z - b.z) > 0.35) expect.fail(`salt: ${JSON.stringify(setup)} la ${t}`);
      }
    }
  });

  it("momentele vin în ordine, iar pocniturile nu se îngrămădesc", () => {
    for (const setup of ALL) {
      const { contact, ignite, stick, pops, burst, gone, end } = timelineOf(setup);
      if (ignite !== null) expect(ignite).toBeGreaterThan(contact);
      if (burst !== null) expect(ignite).toBeLessThan(burst);
      if (stick !== null) expect(stick).toBeLessThan(gone);
      expect(end).toBeGreaterThan(gone);
      pops.forEach(({ at, lands }, i) => {
        expect(at).toBeGreaterThan(contact);
        expect(lands).toBeLessThan(gone + 0.2);
        // Cel mult două-trei sclipiri pe secundă
        if (i) expect(at - pops[i - 1].at).toBeGreaterThan(0.34);
      });
    }
  });

  it("bucata mică pocnește de mai multe ori", () => {
    expect(timelineOf(make(4)).pops.length).toBeGreaterThan(2);
  });

  it("flacăra există doar între aprindere și sfârșit", () => {
    for (const setup of ALL) {
      const { ignite, gone } = timelineOf(setup);
      for (const t of steps(setup, 40)) if (ignite === null || t < ignite || t >= gone) expect(flameAt(setup, t)).toBe(0);
    }
  });

  it("urmele roz apar numai unde a trecut bila", () => {
    for (const setup of ALL) {
      expect(dyeAt(setup, 0, 0).amount).toBe(0);
      for (let i = 0; i < DYE_COUNT; i++) {
        const { x, z } = dyeAt(setup, timelineOf(setup).end, i);
        expect(Math.hypot(x, z)).toBeLessThan(BEAKER.inner);
      }
    }
  });

  it("după ce se sparge paharul, apa ajunge pe masă", () => {
    const setup = Array.from({ length: 50 }, (_, i) => make(20, 200, false, i + 1)).find(shatters)!;
    const { burst, end } = timelineOf(setup);
    expect(puddleAt(setup, burst! - 0.1)).toBe(0);
    expect(puddleAt(setup, end)).toBeGreaterThan(10);
    expect(levelAt(setup, end)).toBeLessThan(1);
    expect(momentAt(setup, end)).toBe("shattered");
  });

  it("apa încape în pahar", () => {
    expect(levelOf(WATER_ML.max)).toBeLessThan(BEAKER.height - 2);
  });
});
