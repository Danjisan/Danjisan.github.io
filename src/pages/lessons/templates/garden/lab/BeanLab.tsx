import { lazy, Suspense, useMemo, useState } from "react";
import { PLACES, SOILS, START_HOUR_OF_DAY, conditionsAt, type PlaceId, type SoilId } from "../engine/environment";
import { countBlooms } from "../engine/blooms";
import { shedLeaves } from "../engine/structure";
import type { Watering } from "../engine/types";
import { randomSeed } from "../engine/variation";
import { stageLabel } from "../species";
import {
  STATUS_LABEL,
  WATERING_LABEL,
  growthAt,
  leafTone,
  placeLabel,
  settingsAt,
  simulatePot,
  withChange,
  type PlantRun,
  type PotChange,
  type PotSettings,
  type PotTimeline,
} from "./potTimeline";
import type { LabMicroscope } from "./LabScene";
import { isSteady, potLight, prefersReducedMotion, sceneDaylight, useScrubbing } from "./calmLight";
import { LAB_SPEEDS, useLabClock } from "./useLabClock";

const LabScene = lazy(() => import("./LabScene"));

/** În beta, microscopul e disponibil în laborator de la început. */
const LAB_MICROSCOPE: LabMicroscope = {};

/** Laboratorul liber (pasul 3 din docs/garden-lab-plan.md): două ghivece, schimbi condițiile și derulezi timpul. */

/** De fiecare dată când plantezi, în ghivece ajung alte semințe. */
const replant = (pots: Omit<PotTimeline, "seed">[]): PotTimeline[] => pots.map((pot) => ({ ...pot, seed: randomSeed() }));

const INITIAL_POTS: Omit<PotTimeline, "seed">[] = [
  { id: "A", start: { place: "dulap", soil: "neutru", watering: "normal" }, changes: [] },
  { id: "B", start: { place: "pervaz", soil: "neutru", watering: "normal" }, changes: [] },
];

function PotCard({ pot, run, hour, steady, onChange, onWater }: {
  pot: PotTimeline;
  run: PlantRun;
  hour: number;
  /** Timpul trece repede: arătăm valorile de zi ale locului, nu cele care se schimbă de la oră la oră */
  steady: boolean;
  onChange: (change: Partial<PotSettings>) => void;
  onWater: () => void;
}) {
  const settings = settingsAt(pot, hour);
  const p = run.plant;
  const now = steady ? run.env : conditionsAt(run.env, hour);
  const blooms = countBlooms(run.structure.blooms, run.plant.status !== "dead");
  const shed = shedLeaves(run.structure);
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  return (
    <section className="garden-panel bean-lab-card" data-pot={pot.id} aria-label={`Ghiveciul ${pot.id}`}>
      <header className="bean-lab-card-head">
        <h2 className="garden-h2">Ghiveciul {pot.id}</h2>
        <span className={`bean-lab-status is-${p.status}`}>{STATUS_LABEL[p.status]}</span>
      </header>

      <div className="bean-lab-settings">
        <label>
          Loc
          <select value={settings.place} onChange={(e) => onChange({ place: e.target.value as PlaceId })}>
            {(Object.keys(PLACES) as PlaceId[]).map((id) => (
              <option key={id} value={id}>{PLACES[id].label}</option>
            ))}
          </select>
        </label>
        <label>
          Sol
          <select value={settings.soil} onChange={(e) => onChange({ soil: e.target.value as SoilId })}>
            {(Object.keys(SOILS) as SoilId[]).map((id) => (
              <option key={id} value={id}>{SOILS[id].label} (pH {SOILS[id].soilPH})</option>
            ))}
          </select>
        </label>
        <label>
          Udare
          <select value={settings.watering} onChange={(e) => onChange({ watering: e.target.value as Watering })}>
            {(Object.keys(WATERING_LABEL) as Watering[]).map((id) => (
              <option key={id} value={id}>{WATERING_LABEL[id]}</option>
            ))}
          </select>
        </label>
        <button type="button" className="garden-btn-secondary" onClick={onWater} disabled={p.status === "dead"}>
          Udă
        </button>
      </div>

      <dl className="bean-lab-readings">
        <div><dt>Etapă</dt><dd>{p.germination < 1 ? "Sămânță" : stageLabel(p.stage)}</dd></div>
        <div><dt>Înălțime</dt><dd>{p.heightCm.toFixed(1)} cm</dd></div>
        <div><dt>Frunze</dt><dd>{leafTone(p, run.structure.dry)}{shed > 0 && ` (căzute: ${shed})`}</dd></div>
        <div><dt>Sănătate</dt><dd>{pct(p.health)}</dd></div>
        <div><dt>Umiditate sol</dt><dd>{pct(p.soilMoisture)}</dd></div>
        <div><dt>{steady ? "Lumină ziua" : "Lumină acum"}</dt><dd>{pct(now.light)}</dd></div>
        <div><dt>Aer / sol</dt><dd>{now.airTempC.toFixed(0)}° / {now.soilTempC.toFixed(0)}°C</dd></div>
        <div><dt>pH sol</dt><dd>{run.env.soilPH}</dd></div>
        <div><dt>Germinare</dt><dd>{pct(p.germination)}</dd></div>
        <div><dt>Nodozități</dt><dd>{pct(p.nodulation)}</dd></div>
        <div><dt>Flori</dt><dd>{blooms.flowers}{blooms.dropped > 0 && ` (căzute: ${blooms.dropped})`}</dd></div>
        <div><dt>Păstăi</dt><dd>{blooms.pods}{blooms.seeds > 0 && ` (boabe: ${blooms.seeds})`}</dd></div>
      </dl>
    </section>
  );
}

export default function BeanLab() {
  const clock = useLabClock();
  const [pots, setPots] = useState<PotTimeline[]>(() => replant(INITIAL_POTS));
  const [focus, setFocus] = useState<string>("all");

  const runs = useMemo(() => pots.map((pot) => simulatePot(pot, clock.hour)), [pots, clock.hour]);

  const [scrubbing, touchScrub] = useScrubbing();
  const steady = isSteady({ ...clock, scrubbing, reducedMotion: prefersReducedMotion() });
  // Frunzele se întorc după soare doar când ziua se vede; altfel ar părea că flutură.
  const leafMotion = steady ? 0 : 1;
  const growths = useMemo(
    () => runs.map((run) => growthAt(run, clock.hour, leafMotion)),
    [runs, clock.hour, leafMotion],
  );

  const addChange = (id: string, change: Omit<PotChange, "at">) => {
    setPots((prev) => prev.map((pot) => (pot.id === id ? withChange(pot, change, clock.hour) : pot)));
  };

  const reset = () => {
    clock.setPlaying(false);
    clock.seek(0);
    setPots((prev) => replant(prev.map((pot) => ({ ...pot, start: settingsAt(pot, 0), changes: [] }))));
  };

  const day = Math.floor(clock.hour / 24);
  const hod = (START_HOUR_OF_DAY + clock.hour) % 24;

  return (
    <section className="bean-lab">
      <p className="garden-muted">
        Două semințe de fasole, în două ghivece. Schimbă un singur lucru și pornește timpul.
      </p>

      <div className="bean-lab-stage">
        <Suspense fallback={<p className="garden-muted bean-lab-loading">Se încarcă scena…</p>}>
          <LabScene
            pots={pots.map((pot, i) => ({
              id: pot.id,
              label: `${pot.id} · ${placeLabel(pot, clock.hour)}`,
              plant: runs[i].plant,
              growth: { ...growths[i], brightness: potLight(pot, clock.hour, steady) },
              place: settingsAt(pot, clock.hour).place,
              light: potLight(pot, clock.hour, steady),
            }))}
            focus={focus}
            onFocus={setFocus}
            daylight={sceneDaylight(clock.hour, steady)}
            microscope={LAB_MICROSCOPE}
          />
        </Suspense>
      </div>

      <div className="bean-lab-time" role="group" aria-label="Timpul experimentului">
        <div className="bean-lab-time-row">
          <button
            type="button"
            className="auth-submit bean-lab-play"
            onClick={() => clock.setPlaying(!clock.playing)}
            disabled={clock.hour >= clock.maxHour}
          >
            {clock.playing ? "Pauză" : "Pornește"}
          </button>
          <div className="bean-lab-speeds" role="group" aria-label="Viteză">
            {LAB_SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                className="bean-lab-chip"
                aria-pressed={clock.speed === s}
                onClick={() => clock.setSpeed(s)}
              >
                ×{s}
              </button>
            ))}
          </div>
          <p className="bean-lab-clock" aria-live="off">
            <span aria-hidden>{steady || (hod > 6 && hod < 20) ? "☀️" : "🌙"}</span> Ziua {day}
            {!steady && ` · ${String(hod).padStart(2, "0")}:00`}
          </p>
        </div>
        <input
          type="range"
          className="bean-lab-slider"
          min={0}
          max={clock.maxHour}
          step={1}
          value={clock.hour}
          onChange={(e) => {
            touchScrub();
            clock.seek(Number(e.target.value));
          }}
          aria-label="Ziua experimentului"
        />
      </div>

      <div className="bean-lab-tabs">
        <button type="button" className="garden-btn-secondary bean-lab-reset" onClick={reset}>
          Ia-o de la capăt
        </button>
      </div>

      <div className="bean-lab-cards" data-focus={focus}>
        {pots.map((pot, i) => (
          <PotCard
            key={pot.id}
            pot={pot}
            run={runs[i]}
            hour={clock.hour}
            steady={steady}
            onChange={(change) => addChange(pot.id, change)}
            onWater={() => addChange(pot.id, { water: true })}
          />
        ))}
      </div>
    </section>
  );
}
