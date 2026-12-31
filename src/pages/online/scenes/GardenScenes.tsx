import { useEffect } from "react";
import type { LabSetup } from "../../../content/garden/chapters/types";
import { settingsAt } from "../../lessons/templates/garden/lab/potTimeline";
import { readMeter } from "../../lessons/templates/garden/lessons/labSetup";
import SceneStage from "../../lessons/templates/garden/lessons/scene/SceneStage";
import { useStepLab } from "../../lessons/templates/garden/lessons/useStepLab";
import { LensGlass } from "../../lessons/templates/garden/microscope/MicroscopeLens";
import type { Magnification, MicroZone } from "../../lessons/templates/garden/microscope/slides";
import type { SceneProps } from "./QuizScene";
import "../../../styles/scene-lesson.css";

/** Scene din lecțiile fasolei, cu aceleași ghivece și zile ca acolo. `ce` alege cazul din listele de mai jos. */

type Pot = Omit<LabSetup["pots"][number], "id" | "place"> & { place?: LabSetup["pots"][number]["place"] };
/** Ghivecele A și B (sau unul singur), pe pervaz dacă nu scrie altfel */
const lab = (day: number, ...pots: Pot[]): LabSetup => ({
  pots: pots.map((pot, i) => ({ place: "pervaz", ...pot, id: "AB"[i] })),
  day,
  hide_names: true,
});

interface LensCase {
  lab: LabSetup;
  zone: MicroZone;
  mag: Magnification;
  /** Ce se compară; de obicei planta întreagă */
  noun?: string;
  /** Ce scrie sub „Planta A” și „Planta B” după răspuns */
  after: [string, string];
}

const LENS: Record<string, LensCase> = {
  "stomate": { lab: lab(18, { dry_from_day: 14 }, {}), zone: "stomata", mag: 400, after: ["stomate închise", "stomate deschise"] },
  "cloroplaste": { lab: lab(14, { place: "dulap" }, {}), zone: "leaf", mag: 400, after: ["la întuneric", "la lumină"] },
  "nodozitati": { lab: lab(30, { soil: "acid" }, {}), zone: "nodule", mag: 100, after: ["sol acid", "sol neutru"] },
  "samanta": { lab: lab(4, { watering: "manual", dry_soil: true }, {}), zone: "seed", mag: 400, noun: "Sămânța", after: ["uscată", "umflată de apă"] },
  "radacina": { lab: lab(12, { watering: "high" }, {}), zone: "root", mag: 100, after: ["prea multă apă", "apă și aer"] },
  "polen": { lab: lab(46, {}), zone: "flower", mag: 100, after: ["tuburi de polen", ""] },
};

interface PotsCase {
  lab: LabSetup;
  /** Instrumentul citit după răspuns */
  tool?: "luxmeter" | "moisture" | "ph" | "thermometer";
  /** Sau ziua până la care cresc plantele după răspuns */
  until?: number;
}

const POTS: Record<string, PotsCase> = {
  "palida": { lab: lab(24, { place: "camera" }, {}), tool: "luxmeter" },
  "ofilita": { lab: lab(20, { later: [{ day: 12, watering: "high" }] }, {}), tool: "moisture" },
  "la-frig": { lab: lab(22, { later: [{ day: 12, warmth: "rece" }] }, {}), tool: "thermometer" },
  "sol-acid": { lab: lab(30, { soil: "acid" }, {}), tool: "ph" },
  "doua-seminte": { lab: lab(0, { place: "dulap" }, {}), until: 7 },
};

const known = <T,>(cases: Record<string, T>, name: string): T => {
  if (!(name in cases)) throw new Error(`Caz necunoscut: ${name}`);
  return cases[name];
};

export function LensScene({ params, after }: SceneProps) {
  const { lab: setup, zone, mag, noun = "Planta", after: found } = known(LENS, params.ce);
  const views = useStepLab(setup).lensViews();
  const side = (i: 0 | 1) => (
    <p>
      {views.length > 1 && `${noun} ${views[i].potId}`}
      {after && <strong>{found[i]}</strong>}
    </p>
  );
  return (
    <div className="quiz-lens">
      {side(0)}
      <LensGlass zone={zone} mag={mag} views={views} title="Microscop" showIds={false} />
      {side(1)}
    </div>
  );
}

/** Etichetele sunt mai mici decât în lecție (scenes.css), deci le ajunge mai puțin loc jos. */
const INSETS = { top: 6, bottom: -26 };

export function PotsScene({ params, after }: SceneProps) {
  const { lab: setup, tool, until } = known(POTS, params.ce);
  const stepLab = useStepLab(setup);
  const { runTo } = stepLab;
  useEffect(() => {
    if (after && until) runTo(until);
    // Doar la răspuns: `runTo` se schimbă la fiecare cadru al ceasului.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [after, until]);
  const reading = (id: string) => {
    if (!tool) return [];
    const settings = settingsAt(stepLab.pots.find((p) => p.id === id)!, stepLab.clock.hour);
    return [{ text: readMeter(tool, settings, stepLab.plants[id]).text.split(/ · |, (?=\d+ ore)/)[0] }];
  };
  return <SceneStage lab={stepLab} insets={INSETS} stakeLines={2} label={stepLab.potLabel} status={after ? reading : undefined} holdCamera />;
}
