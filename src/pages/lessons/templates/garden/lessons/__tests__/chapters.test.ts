import { describe, expect, it } from "vitest";
import { CHAPTER_FASOLE } from "../../../../../../content/garden/chapters";
import type { ExperimentStep, GardenCondition, GardenStep } from "../../../../../../content/garden/chapters/types";
import type { PlaceId } from "../../engine/environment";
import { microZonesFor } from "../../lab/labModels";
import { withChange } from "../../lab/potTimeline";
import { LAB_MAX_DAYS } from "../../lab/useLabClock";
import { checkConditions, dayToHour, failFeedback, plantsAt, setupToPots } from "../labSetup";

/**
 * Conținutul lecțiilor e verificat prin simulare: dacă recalibrăm motorul,
 * aflăm aici dacă o predicție sau un experiment nu mai iese cum spune textul.
 */

function conditionPots(c: GardenCondition): string[] {
  return c.is === "taller" ? [c.a, c.b] : [c.pot];
}

function experimentPlants(step: ExperimentStep, move?: { day: number; place: PlaceId }) {
  const pots = setupToPots(step.lab).map((pot) =>
    move && pot.id === step.move.pot ? withChange(pot, { place: move.place }, dayToHour(move.day)) : pot,
  );
  return plantsAt(pots, dayToHour(step.run_to_day));
}

const steps: [string, GardenStep][] = CHAPTER_FASOLE.lessons.flatMap((l) =>
  l.steps.map((s) => [`${l.id} / ${s.id}`, s] as [string, GardenStep]),
);

describe("capitolul fasole — structură", () => {
  it("id-urile mini-lecțiilor și ale pașilor sunt unice", () => {
    const lessonIds = CHAPTER_FASOLE.lessons.map((l) => l.id);
    expect(new Set(lessonIds).size).toBe(lessonIds.length);
    for (const l of CHAPTER_FASOLE.lessons) {
      const stepIds = l.steps.map((s) => s.id);
      expect(new Set(stepIds).size, l.id).toBe(stepIds.length);
    }
  });

  it.each(steps)("%s: ghivecele și condițiile se potrivesc", (_, step) => {
    if (!step.lab) return;
    const ids = step.lab.pots.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const conditions: GardenCondition[] =
      step.kind === "predict" || step.kind === "microscope"
        ? step.truth
        : step.kind === "experiment"
          ? [...step.win, ...(step.fail_feedback ?? []).flatMap((f) => f.when)]
          : [];
    for (const c of conditions) for (const pot of conditionPots(c)) expect(ids).toContain(pot);
    if (step.kind === "predict" || step.kind === "experiment") {
      expect(step.run_to_day).toBeGreaterThan(step.lab.day);
      expect(step.run_to_day).toBeLessThanOrEqual(LAB_MAX_DAYS);
    }
  });
});

describe("capitolul fasole — simulare", () => {
  for (const [name, step] of steps) {
    if (step.kind === "predict") {
      it(`${name}: varianta corectă chiar se întâmplă`, () => {
        expect(step.options.filter((o) => o.correct)).toHaveLength(1);
        const plants = plantsAt(setupToPots(step.lab), dayToHour(step.run_to_day));
        expect(checkConditions(step.truth, plants)).toBe(true);
      });
    }
    if (step.kind === "microscope") {
      it(`${name}: zona se vede la ghivecele cerute, iar imaginea arată răspunsul corect`, () => {
        expect(step.options.filter((o) => o.correct)).toHaveLength(1);
        const plants = plantsAt(setupToPots(step.lab), dayToHour(step.lab.day));
        for (const id of step.look_at) {
          expect(plants[id], id).toBeDefined();
          expect(microZonesFor(plants[id]), id).toContain(step.zone);
        }
        expect(checkConditions(step.truth, plants)).toBe(true);
      });
    }
    if (step.kind === "experiment") {
      it(`${name}: soluția câștigă, iar „nu fac nimic” pierde`, () => {
        expect(step.lab.pots.map((p) => p.id)).toContain(step.move.pot);
        expect(step.move.places).toContain(step.solution.place);
        expect(step.solution.day).toBeGreaterThanOrEqual(step.lab.day);
        expect(checkConditions(step.win, experimentPlants(step, step.solution))).toBe(true);
        expect(checkConditions(step.win, experimentPlants(step))).toBe(false);
      });
    }
  }
});

describe("Lumina — salvarea plantei din dulap", () => {
  const step = CHAPTER_FASOLE.lessons
    .find((l) => l.id === "fasole-lumina")!
    .steps.find((s): s is ExperimentStep => s.kind === "experiment")!;

  it("rămasă în dulap moare, iar mesajul spune de ce", () => {
    const plants = experimentPlants(step);
    expect(plants.A.status).toBe("dead");
    expect(failFeedback(step, plants)).toMatch(/murit/);
  });

  it("în mijlocul camerei trăiește, dar rămâne gălbuie: lumina e prea puțină", () => {
    const plants = experimentPlants(step, { day: 14, place: "camera" });
    expect(plants.A.status).not.toBe("dead");
    expect(checkConditions(step.win, plants)).toBe(false);
    expect(failFeedback(step, plants)).toMatch(/gălbuie/);
  });

  it("mutată pe pervaz chiar și mai târziu (ziua 21) se salvează", () => {
    expect(checkConditions(step.win, experimentPlants(step, { day: 21, place: "pervaz" }))).toBe(true);
  });
});
