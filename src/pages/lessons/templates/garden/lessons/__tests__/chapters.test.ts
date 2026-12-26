import { describe, expect, it } from "vitest";
import { CHAPTER_FASOLE } from "../../../../../../content/garden/chapters";
import type {
  DiagnoseStep,
  ExperimentStep,
  GardenCondition,
  GardenStep,
  MeasureStep,
} from "../../../../../../content/garden/chapters/types";
import { POT_WATER_ML } from "../../engine/step";
import { microZonesOf, plantShape } from "../../lab/plantShape";
import { leafLightAt, settingsAt, simulatePot, withChange, type PotTimeline } from "../../lab/potTimeline";
import { LAB_MAX_DAYS } from "../../lab/useLabClock";
import {
  bloomText,
  checkConditions,
  controlChange,
  dayToHour,
  failFeedback,
  luxmeterReading,
  moistureReading,
  phReading,
  plantsAt,
  setupToPots,
  thermometerReading,
} from "../labSetup";
import { readingLines } from "../scene/sceneSteps";
import { fertilisedOvules, sproutedPollen } from "../../microscope/flowerSlides";

/**
 * Conținutul lecțiilor e verificat prin simulare: dacă recalibrăm motorul,
 * aflăm aici dacă o predicție sau un experiment nu mai iese cum spune textul.
 */

function conditionPots(c: GardenCondition): string[] {
  return c.is === "taller" ? [c.a, c.b] : [c.pot];
}

function experimentPlants(
  step: ExperimentStep | DiagnoseStep,
  choice?: ExperimentStep["solution"],
  second?: ExperimentStep["solution"],
) {
  const apply = (pot: PotTimeline, control: ExperimentStep["control"] | undefined, pick?: ExperimentStep["solution"]) =>
    control && pick && pot.id === control.pot
      ? withChange(pot, controlChange(control, pick.option), dayToHour(pick.day))
      : pot;
  const secondControl = step.kind === "diagnose" ? step.second_control : undefined;
  const pots = setupToPots(step.lab).map((pot) => apply(apply(pot, step.control, choice), secondControl, second));
  return plantsAt(pots, dayToHour(step.run_to_day));
}

function microZonesAt(pot: PotTimeline, hour: number) {
  const { plant, structure, env } = simulatePot(pot, hour);
  return microZonesOf(structure, plant, plantShape(structure, plant, leafLightAt(env, hour)));
}

function lessonStep<K extends GardenStep["kind"]>(lessonId: string, kind: K) {
  return CHAPTER_FASOLE.lessons
    .find((l) => l.id === lessonId)!
    .steps.find((s): s is Extract<GardenStep, { kind: K }> => s.kind === kind)!;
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
    const ids = step.lab.pots.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const conditions: GardenCondition[] =
      step.kind === "predict" || step.kind === "microscope"
        ? step.truth
        : step.kind === "experiment" || step.kind === "diagnose"
          ? [...step.win, ...(step.kind === "diagnose" ? step.symptom : []), ...(step.fail_feedback ?? []).flatMap((f) => f.when)]
          : [];
    for (const c of conditions) for (const pot of conditionPots(c)) expect(ids).toContain(pot);
    if (step.kind === "predict" || step.kind === "experiment" || step.kind === "diagnose") {
      expect(step.run_to_day).toBeGreaterThan(step.lab.day);
      // Pașii se opresc la prânz, iar ceasul nu trece de începutul ultimei zile.
      expect(dayToHour(step.run_to_day)).toBeLessThanOrEqual(LAB_MAX_DAYS * 24);
    }
  });
});

describe("capitolul fasole — simulare", () => {
  it("în aceleași condiții, semințele din lecții cresc aproape la fel", () => {
    const pots = setupToPots({ pots: [{ id: "A", place: "pervaz" }, { id: "B", place: "pervaz" }], day: 0 });
    for (const day of [14, 28]) {
      const { A, B } = plantsAt(pots, dayToHour(day));
      expect(Math.abs(A.heightCm - B.heightCm) / B.heightCm, `ziua ${day}`).toBeLessThan(0.05);
    }
  });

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
        const pots = setupToPots(step.lab);
        const hour = dayToHour(step.lab.day);
        const plants = plantsAt(pots, hour);
        for (const id of step.look_at) {
          const pot = pots.find((p) => p.id === id)!;
          expect(pot, id).toBeDefined();
          expect(microZonesAt(pot, hour), id).toContain(step.zone);
        }
        expect(checkConditions(step.truth, plants)).toBe(true);
      });
    }
    if (step.kind === "diagnose") {
      it(`${name}: simptomul se vede, iar doar aparatul potrivit iese din ce scrie în carnet`, () => {
        const pots = setupToPots(step.lab);
        const hour = dayToHour(step.lab.day);
        expect(checkConditions(step.symptom, plantsAt(pots, hour))).toBe(true);
        const sick = pots.find((p) => p.id === step.pot)!;
        const s = settingsAt(sick, hour);
        const water = moistureReading(simulatePot(sick, hour).plant.soilMoisture).level;
        const levels = {
          light: luxmeterReading(s.place).level,
          dry: water,
          wet: water,
          acid: phReading(s.soil).level,
          cold: thermometerReading(s).level,
        };
        const causes: string[] = step.causes;
        for (const cause of step.causes) expect(levels[cause], cause).not.toBe("ok");
        for (const [cause, level] of Object.entries(levels)) {
          const sameMeter = (cause === "dry" && causes.includes("wet")) || (cause === "wet" && causes.includes("dry"));
          if (!causes.includes(cause) && !sameMeter) expect(level, cause).toBe("ok");
        }
        // Cu măsurătorile date încape măcar aparatul potrivit, la ghiveciul bolnav.
        expect(step.measurements).toBeGreaterThanOrEqual(1);
      });
    }
    if (step.kind === "experiment" || step.kind === "diagnose") {
      it(`${name}: soluția câștigă, iar „nu fac nimic” pierde`, () => {
        expect(step.lab.pots.map((p) => p.id)).toContain(step.control.pot);
        expect(step.control.options as unknown[]).toContain(step.solution.option);
        expect(step.solution.day).toBeGreaterThanOrEqual(step.lab.day);
        const second = step.kind === "diagnose" ? step.second_solution : undefined;
        expect(checkConditions(step.win, experimentPlants(step, step.solution, second))).toBe(true);
        expect(checkConditions(step.win, experimentPlants(step))).toBe(false);
      });
    }
  }
});

describe("Lumina — salvarea plantei din dulap", () => {
  const step = lessonStep("fasole-lumina", "experiment");

  it("rămasă în dulap moare, iar mesajul spune de ce", () => {
    const plants = experimentPlants(step);
    expect(plants.A.status).toBe("dead");
    expect(failFeedback(step, plants)).toMatch(/murit/);
  });

  it("în mijlocul camerei trăiește, dar rămâne gălbuie: lumina e prea puțină", () => {
    const plants = experimentPlants(step, { day: 14, option: "camera" });
    expect(plants.A.status).not.toBe("dead");
    expect(checkConditions(step.win, plants)).toBe(false);
    expect(failFeedback(step, plants)).toMatch(/gălbuie/);
  });

  it("mutată pe pervaz chiar și mai târziu (ziua 21) se salvează", () => {
    expect(checkConditions(step.win, experimentPlants(step, { day: 21, option: "pervaz" }))).toBe(true);
  });
});

describe("Apa — prea multă apă", () => {
  const step = lessonStep("fasole-apa", "experiment");

  it("la măsurare, A are pământul îmbibat, iar B potrivit", () => {
    const measure: MeasureStep = lessonStep("fasole-apa", "measure");
    const plants = plantsAt(setupToPots(measure.lab), dayToHour(measure.lab.day));
    expect(moistureReading(plants.A.soilMoisture).level).toBe("bad");
    expect(moistureReading(plants.B.soilMoisture).level).toBe("ok");
  });

  it("udată în continuare mult moare, iar mesajul spune de ce", () => {
    const plants = experimentPlants(step);
    expect(plants.A.status).toBe("dead");
    expect(failFeedback(step, plants)).toMatch(/aer/);
  });

  it("în pământ îmbibat planta se ofilește și se îngălbenește, apoi se vede că e uscată", () => {
    const [pot] = setupToPots(step.lab);
    const drowning = simulatePot(pot, dayToHour(24)).plant;
    expect(drowning.status).toBe("stressed");
    expect(drowning.turgor).toBeLessThan(0.65);
    expect(drowning.chlorophyll).toBeLessThan(0.6);
    const predict = lessonStep("fasole-apa", "predict");
    expect(simulatePot(pot, dayToHour(predict.run_to_day)).structure.dry).toBeGreaterThan(0.3);
  });

  it("cu udare puțină trăiește, dar crește prea puțin", () => {
    const plants = experimentPlants(step, { day: step.lab.day, option: "low" });
    expect(plants.A.status).not.toBe("dead");
    expect(checkConditions(step.win, plants)).toBe(false);
    expect(failFeedback(step, plants)).toMatch(/prea puțină apă/);
  });
});

describe("Solul — bacteriile din nodozități", () => {
  const step = lessonStep("fasole-solul", "experiment");

  it("pH-metrul arată care pământ e potrivit", () => {
    expect(phReading("acid").level).toBe("bad");
    expect(phReading("neutru").level).toBe("ok");
    expect(phReading("bazic").level).toBe("bad");
  });

  it.each(["acid", "bazic"] as const)("în pământ %s planta trăiește, dar rămâne gălbuie", (option) => {
    const plants = experimentPlants(step, { day: step.lab.day, option });
    expect(plants.A.status).not.toBe("dead");
    expect(checkConditions(step.win, plants)).toBe(false);
    expect(failFeedback(step, plants)).toMatch(/gălbuie/);
  });

  it("în pământ neutru nodozitățile se umplu din nou", () => {
    expect(experimentPlants(step, step.solution).A.nodulation).toBeGreaterThan(0.8);
  });
});

describe("Flori și păstăi — setea la înflorire", () => {
  const step = lessonStep("fasole-flori", "experiment");

  it("cu apă puțină trăiește, dar leagă puține boabe", () => {
    const plants = experimentPlants(step);
    expect(plants.A.status).not.toBe("dead");
    expect(plants.A.blooms.seeds).toBeLessThan(25);
    expect(failFeedback(step, plants)).toMatch(/puține boabe/);
  });

  it.each([[60, /de sete/], [300, /aer/]] as const)("cu %i ml pe zi moare, iar mesajul spune de ce", (option, reason) => {
    const plants = experimentPlants(step, { day: step.lab.day, option });
    expect(plants.A.status).toBe("dead");
    expect(failFeedback(step, plants)).toMatch(reason);
  });

  it("pământul pierde cam 150 ml pe zi, cum scrie în lecție", () => {
    const [, healthy] = setupToPots(step.lab);
    // De după udarea de dimineață până înaintea celei următoare
    const at = (hour: number) => simulatePot(healthy, step.lab.day * 24 + hour).plant.soilMoisture;
    expect(((at(0) - at(22)) * POT_WATER_ML * 24) / 22).toBeCloseTo(150, -1);
  });

  it("la microscop se văd mai puține tuburi și ovule fecundate la A", () => {
    const { lab } = lessonStep("fasole-flori", "microscope");
    const { A, B } = plantsAt(setupToPots(lab), dayToHour(lab.day));
    expect(sproutedPollen(A.flower)).toBeLessThanOrEqual(sproutedPollen(B.flower) - 3);
    expect(fertilisedOvules(A.flower)).toBeLessThan(fertilisedOvules(B.flower));
  });

  it("numărătoarea e scrisă corect în română", () => {
    expect(bloomText({ flowers: 1, pods: 1, seeds: 1 })).toBe("1 floare · 1 păstaie · 1 bob");
    expect(bloomText({ flowers: 0, pods: 12, seeds: 58 })).toBe("12 păstăi · 58 de boabe");
    expect(bloomText({ flowers: 0, pods: 0, seeds: 0 })).toBe("");
  });
});

describe("Sămânța — apa o trezește", () => {
  const step = lessonStep("fasole-samanta", "experiment");

  it("neudată, sămânța așteaptă fără să moară", () => {
    const plants = experimentPlants(step);
    expect(plants.A.status).toBe("growing");
    expect(plants.A.germination).toBe(0);
    expect(failFeedback(step, plants)).toMatch(/așteaptă/);
  });

  it.each([["low", /încet/], ["high", /putrezește/]] as const)("cu udarea „%s” nu ajunge la înălțime, iar mesajul spune de ce", (option, reason) => {
    const plants = experimentPlants(step, { day: step.lab.day, option });
    expect(checkConditions(step.win, plants)).toBe(false);
    expect(failFeedback(step, plants)).toMatch(reason);
  });
});

describe("Germinarea — căldura o trezește", () => {
  const step = lessonStep("fasole-germinarea", "experiment");

  it("termometrul arată că A e prea rece și B potrivit", () => {
    expect(thermometerReading({ place: "pervaz", soil: "neutru", watering: "normal", warmth: "rece" })).toMatchObject({ level: "bad", text: "9 °C · prea rece" });
    expect(thermometerReading({ place: "pervaz", soil: "neutru", watering: "normal" })).toMatchObject({ level: "ok", text: "21 °C · potrivit" });
    expect(thermometerReading({ place: "pervaz", soil: "neutru", watering: "normal", warmth: "cald" }).level).toBe("ok");
  });

  it("lăsată la rece, sămânța nu încolțește, iar mesajul spune de ce", () => {
    const plants = experimentPlants(step);
    expect(plants.A.germination).toBe(0);
    expect(plants.A.status).not.toBe("dead");
    expect(failFeedback(step, plants)).toMatch(/10 °C/);
  });

  it("încălzită, crește cel puțin la fel de repede ca în camera caldă", () => {
    const warm = experimentPlants(step, { day: step.lab.day, option: "cald" });
    expect(checkConditions(step.win, warm)).toBe(true);
    expect(warm.A.heightCm).toBeGreaterThanOrEqual(experimentPlants(step, step.solution).A.heightCm);
  });
});

describe("Detectivul de plante — citiri fără verdict", () => {
  it("aparatele arată doar cifra, iar carnetul are aceleași praguri ca simularea", () => {
    const figure = (reading: ReturnType<typeof phReading>) => readingLines(reading)[0].text;
    expect(figure(luxmeterReading("camera"))).toBe("800 lux");
    expect(figure(luxmeterReading("pervaz"))).toBe("12\u00a0000 lux");
    expect(figure(moistureReading(0.88))).toBe("88%");
    expect(figure(phReading("acid"))).toBe("pH 5");
    expect(figure(thermometerReading({ place: "pervaz", soil: "neutru", watering: "normal", warmth: "rece" }))).toBe("9 °C");
    const notebook = lessonStep("fasole-detectiv", "diagnose").notebook.map((n) => n.text).join(" ");
    expect(notebook).toContain("40–75%");
    expect(notebook).toContain("între 6 și 7,2");
    expect(notebook).toContain("Sub 10 °C");
  });
});

describe("Detectivul de plante — pământul prea ud", () => {
  const step = CHAPTER_FASOLE.lessons
    .find((l) => l.id === "fasole-detectiv")!
    .steps.find((s): s is DiagnoseStep => s.id === "cazul-frunzelor-ofilite")!;

  it.each([[0, /de sete/], [150, /prea ud/]] as const)("cu %i ml pe zi nu se vindecă, iar mesajul spune de ce", (option, reason) => {
    const plants = experimentPlants(step, { day: step.lab.day, option });
    expect(checkConditions(step.win, plants)).toBe(false);
    expect(failFeedback(step, plants)).toMatch(reason);
  });
});

describe("Detectivul de plante — cazul cu două cauze", () => {
  const step = CHAPTER_FASOLE.lessons
    .find((l) => l.id === "fasole-detectiv")!
    .steps.find((s): s is DiagnoseStep => s.kind === "diagnose" && s.causes.length > 1)!;

  it("dacă repari doar apa, la rece pământul nu se usucă destul, iar mesajul pomenește frigul", () => {
    const plants = experimentPlants(step, step.solution);
    expect(checkConditions(step.win, plants)).toBe(false);
    expect(failFeedback(step, plants)).toMatch(/La frig/);
  });

  it.each([[0, /sete/], [150, /putrezit/]] as const)("încălzită, dar cu %i ml pe zi, nu se vindecă", (option, reason) => {
    const plants = experimentPlants(step, { day: step.lab.day, option }, step.second_solution);
    expect(checkConditions(step.win, plants)).toBe(false);
    expect(failFeedback(step, plants)).toMatch(reason);
  });

  it("fără apă și la rece, mesajul spune că îi e sete", () => {
    expect(failFeedback(step, experimentPlants(step, { day: step.lab.day, option: 0 }))).toMatch(/sete/);
  });

  it("dacă repari doar căldura, putrezește", () => {
    const plants = experimentPlants(step, undefined, step.second_solution);
    expect(checkConditions(step.win, plants)).toBe(false);
    expect(failFeedback(step, plants)).toMatch(/putrezit/);
  });
});
