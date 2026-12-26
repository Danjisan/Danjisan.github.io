import { useCallback, useMemo, useState } from "react";
import type { LabSetup } from "../../../../../content/garden/chapters/types";
import { PLACES } from "../engine/environment";
import { settingsAt, growthAt, simulatePot, withChange, type PlantRun, type PotSettings, type PotTimeline } from "../lab/potTimeline";
import type { LensView } from "../microscope/MicroscopeLens";
import { slideInputOf } from "../microscope/slides";
import { potLight } from "../lab/calmLight";
import { useLabClock } from "../lab/useLabClock";
import { dayToHour, plantFacts, setupToPots, type PlantFacts } from "./labSetup";

/** În lecții, două săptămâni trec în ~6 secunde. */
const LESSON_SPEED = 48;

/** Ghivecele unui pas, pe ceasul lui. Fiecare pas pornește de la zero (componenta are `key`). */
export function useStepLab(setup: LabSetup | undefined) {
  const startHour = setup ? dayToHour(setup.day) : 0;
  const clock = useLabClock(LESSON_SPEED, startHour);
  const [pots, setPots] = useState<PotTimeline[]>(() => (setup ? setupToPots(setup) : []));
  const runs = useMemo(
    () => Object.fromEntries(pots.map((pot) => [pot.id, simulatePot(pot, clock.hour)])) as Record<string, PlantRun>,
    [pots, clock.hour],
  );
  const plants = useMemo(
    () => Object.fromEntries(Object.entries(runs).map(([id, run]) => [id, plantFacts(run)])) as Record<string, PlantFacts>,
    [runs],
  );

  /** Rulează de la ora de start (sau de unde a rămas) până la ziua dată. */
  const runTo = useCallback(
    (day: number) => {
      clock.setStopAt(dayToHour(day));
      clock.setPlaying(true);
    },
    [clock],
  );

  const restart = useCallback(() => {
    clock.setPlaying(false);
    clock.seek(startHour);
    if (setup) setPots(setupToPots(setup));
  }, [clock, setup, startHour]);

  const change = (potId: string, settings: Partial<PotSettings>) =>
    setPots((prev) => prev.map((p) => (p.id === potId ? withChange(p, settings, clock.hour) : p)));

  /** Numele ghiveciului pe etichetă: cel din lecție sau locul unde stă acum. */
  const potLabel = (id: string) =>
    setup?.hide_names ? `Planta ${id}` : setup?.pots.find((p) => p.id === id)?.name ?? PLACES[settingsAt(pots.find((p) => p.id === id)!, clock.hour).place].short;

  /** Ce arată microscopul la ghivecele date. */
  const lensViews = (ids: string[] = pots.map((p) => p.id)): LensView[] =>
    ids.map((id) => ({ potId: id, label: potLabel(id), input: slideInputOf(runs[id].plant, runs[id].structure) }));

  return { potLabel, lensViews, clock, pots, runs, plants, runTo, restart, change, startHour, hideSoil: setup?.hide_soil === true, countBlooms: setup?.count_blooms === true, hideNames: setup?.hide_names === true };
}

export type StepLab = ReturnType<typeof useStepLab>;

/** Ghivecele așa cum le desenează scena, fără etichetă: pe aceea o scrie fiecare interfață. */
export function useScenePots(lab: StepLab) {
  const { clock, pots, runs } = lab;
  const growths = useMemo(
    () => Object.fromEntries(pots.map((pot) => [pot.id, growthAt(runs[pot.id], clock.hour, clock.playing ? 0 : 1)])),
    [pots, runs, clock.hour, clock.playing],
  );
  return pots.map((pot) => {
    const { place, warmth } = settingsAt(pot, clock.hour);
    // Cât timp rulează repede, arătăm lumina de zi a locului, ca să nu clipească.
    const light = potLight(pot, clock.hour, clock.playing);
    return { id: pot.id, warmth, plant: runs[pot.id].plant, growth: { ...growths[pot.id], brightness: light }, place, light };
  });
}
