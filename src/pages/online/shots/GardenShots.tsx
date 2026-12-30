import type { LabSetup } from "../../../content/garden/chapters/types";
import { settingsAt } from "../../lessons/templates/garden/lab/potTimeline";
import { readMeter } from "../../lessons/templates/garden/lessons/labSetup";
import SceneStage from "../../lessons/templates/garden/lessons/scene/SceneStage";
import { useStepLab } from "../../lessons/templates/garden/lessons/useStepLab";
import { LensGlass } from "../../lessons/templates/garden/microscope/MicroscopeLens";
import type { Magnification, MicroZone } from "../../lessons/templates/garden/microscope/slides";

/** Scene din lecțiile fasolei, cu aceleași ghivece și zile ca acolo. */

export interface LensSetup {
  lab: LabSetup;
  zone: MicroZone;
  mag: Magnification;
  /** Ce se compară; de obicei planta întreagă */
  noun?: string;
  /** Ce scrie sub „Planta A” și „Planta B” după răspuns */
  after: [string, string];
}

export function LensShot({ setup, after }: { setup: LensSetup; after: boolean }) {
  const lab = useStepLab(setup.lab);
  const views = lab.lensViews();
  const side = (i: 0 | 1) => (
    <p>
      {views.length > 1 && `${setup.noun ?? "Planta"} ${views[i].potId}`}
      {after && <strong>{setup.after[i]}</strong>}
    </p>
  );
  return (
    <div className="shot-lens">
      {side(0)}
      <LensGlass zone={setup.zone} mag={setup.mag} views={views} title="Microscop" showIds={false} />
      {side(1)}
    </div>
  );
}

const INSETS = { top: 6, bottom: 6 };

/** Ghivecele; după răspuns, cu citirile instrumentului sau câteva zile mai târziu. */
export function PotsShot({ lab: setup, tool, after }: { lab: LabSetup; tool?: "luxmeter" | "moisture" | "ph" | "thermometer"; after: boolean }) {
  const lab = useStepLab(setup);
  const reading = (id: string) => {
    if (!tool) return [];
    const settings = settingsAt(lab.pots.find((p) => p.id === id)!, lab.clock.hour);
    return [{ text: readMeter(tool, settings, lab.plants[id]).text.split(/ · |, (?=\d+ ore)/)[0] }];
  };
  return <SceneStage lab={lab} insets={INSETS} stakeLines={2} label={lab.potLabel} status={after ? reading : undefined} holdCamera />;
}
