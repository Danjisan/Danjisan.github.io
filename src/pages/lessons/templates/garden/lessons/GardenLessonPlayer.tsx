import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { XP_BY_DIFFICULTY } from "../../../../../content/circuits/chapters/types";
import type {
  ConceptStep,
  CauseId,
  DiagnoseStep,
  ExperimentStep,
  GardenMiniLesson,
  GardenStep,
  LabSetup,
  MeasureStep,
  MeterId,
  MicroscopeStep,
  PredictStep,
  ToolId,
} from "../../../../../content/garden/chapters/types";
import type { LabMicroscope, TagLine } from "../lab/LabScene";
import { ZONE_LABEL, type MicroZone } from "../microscope/slides";
import CircuitEditorFrame from "../../circuit/components/CircuitEditorFrame";
import RichText, { RichInline } from "../../circuit/components/RichText";
import { PLACES, SOILS, WARMTH } from "../engine/environment";
import type { PlantState } from "../engine/types";
import {
  growthAt,
  leafTone,
  settingsAt,
  simulatePot,
  withChange,
  WATERING_LABEL,
  type PlantRun,
  type PotSettings,
  type PotTimeline,
} from "../lab/potTimeline";
import { potLight, sceneDaylight } from "../lab/calmLight";
import { useLabClock } from "../lab/useLabClock";
import {
  bloomText,
  checkConditions,
  controlChange,
  CAUSES,
  controlLabel,
  rawReading,
  dayToHour,
  failFeedback,
  luxmeterReading,
  thermometerReading,
  phReading,
  moistureReading,
  plantFacts,
  setupToPots,
  type MeterReading,
  type PlantFacts,
} from "./labSetup";

const LabScene = lazy(() => import("../lab/LabScene"));

/** În lecții, două săptămâni trec în ~6 secunde. */
const LESSON_SPEED = 48;

/** În experiment microscopul e la îndemână, dar pornește închis. */
const EXPERIMENT_ZONES: MicroZone[] = ["seed", "leaf"];

const TOOL_LABEL: Record<ToolId, string> = { luxmeter: "luxmetrul", moisture: "umidometrul", ph: "pH-metrul", thermometer: "termometrul", microscope: "microscopul" };

function listRo(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} și ${items[items.length - 1]}`;
}

interface GardenLessonPlayerProps {
  lesson: GardenMiniLesson;
  number: number;
  alreadyDone: boolean;
  onFinish: () => void;
  onExit: () => void;
  onNext?: () => void;
}

/** O mini-lecție din grădină pe tot ecranul: pașii pe rând, apoi ecranul de final cu XP. */
export default function GardenLessonPlayer({ lesson, number, alreadyDone, onFinish, onExit, onNext }: GardenLessonPlayerProps) {
  const [index, setIndex] = useState(0);
  // Starea de la deschidere: după `onFinish` părintele o marchează terminată, dar XP-ul l-am câștigat acum.
  const [doneBefore] = useState(alreadyDone);
  const [solvedSteps, setSolvedSteps] = useState<Set<number>>(() => new Set());
  const [finished, setFinished] = useState(false);
  const step = lesson.steps[index];
  const last = index === lesson.steps.length - 1;
  const completed = doneBefore || solvedSteps.has(index);

  const markCompleted = useCallback(
    () => setSolvedSteps((prev) => (prev.has(index) ? prev : new Set(prev).add(index))),
    [index],
  );

  const canOpen = (i: number) => doneBefore || i === 0 || solvedSteps.has(i) || solvedSteps.has(i - 1);

  const next = () => {
    if (last) {
      onFinish();
      setFinished(true);
      return;
    }
    setIndex(index + 1);
  };

  return (
    <CircuitEditorFrame fullscreen onExitFullscreen={onExit}>
      <div className="circuit-lesson garden-lesson">
        <header className="circuit-lesson-head">
          <span className="circuit-lesson-title">
            {number}. {lesson.title}
          </span>
          <ol className="circuit-lesson-dots" aria-label={`Pasul ${index + 1} din ${lesson.steps.length}`}>
            {lesson.steps.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={
                    i === index && !finished ? "current" : doneBefore || solvedSteps.has(i) || finished ? "done" : ""
                  }
                  disabled={!canOpen(i) || (i === index && !finished)}
                  aria-label={`Pasul ${i + 1}`}
                  aria-current={i === index && !finished ? "step" : undefined}
                  onClick={() => {
                    setFinished(false);
                    setIndex(i);
                  }}
                />
              </li>
            ))}
          </ol>
        </header>

        {finished ? (
          <LessonEnd lesson={lesson} alreadyDone={doneBefore} onExit={onExit} onNext={onNext} />
        ) : (
          <StepView
            key={step.id}
            step={step}
            completed={completed}
            onCompleted={markCompleted}
            next={
              <button type="button" className="circuit-lesson-next" disabled={!completed} onClick={next}>
                {last ? "Termină" : "Continuă →"}
              </button>
            }
          />
        )}
      </div>
    </CircuitEditorFrame>
  );
}

function LessonEnd({ lesson, alreadyDone, onExit, onNext }: {
  lesson: GardenMiniLesson;
  alreadyDone: boolean;
  onExit: () => void;
  onNext?: () => void;
}) {
  const tools = (lesson.unlocksTools ?? []).map((t) => TOOL_LABEL[t]);
  return (
    <div className="circuit-lesson-end">
      <div className="circuit-lesson-end-badge" aria-hidden="true">✓</div>
      <h3>Mini-lecție terminată!</h3>
      <p className="circuit-lesson-end-xp">
        {alreadyDone ? "Ai primit deja XP-ul pentru asta." : `+${XP_BY_DIFFICULTY[lesson.difficulty]} XP`}
      </p>
      {tools.length > 0 && <p className="circuit-lesson-end-summary">Rămâi cu: {listRo(tools)}.</p>}
      <p className="circuit-lesson-end-summary">
        <strong>Ce ai învățat:</strong> {lesson.summary}
      </p>
      <div className="circuit-lesson-end-actions">
        <button type="button" className="circuit-help-back" onClick={onExit}>
          Înapoi la capitol
        </button>
        {onNext && (
          <button type="button" className="circuit-lesson-next" onClick={onNext}>
            Următoarea mini-lecție →
          </button>
        )}
      </div>
    </div>
  );
}

/** Ghivecele unui pas, pe ceasul lui. Fiecare pas pornește de la zero (componenta are `key`). */
function useStepLab(setup: LabSetup | undefined) {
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

  return { clock, pots, runs, plants, runTo, restart, change, startHour, hideSoil: setup?.hide_soil === true, countBlooms: setup?.count_blooms === true, hideNames: setup?.hide_names === true };
}

type StepLab = ReturnType<typeof useStepLab>;

/** Numele ghiveciului arată ce îl deosebește (sau l-a deosebit la start) de celelalte: locul, solul, udarea. */
function potName(lab: StepLab, pot: PotTimeline): string {
  if (lab.hideNames) return pot.id;
  const all = lab.pots.flatMap((p) => [p.start, settingsAt(p, lab.startHour), settingsAt(p, lab.clock.hour)]);
  const s = settingsAt(pot, lab.clock.hour);
  const placesDiffer = new Set(all.map((x) => x.place)).size > 1;
  const wateringDiffers = new Set(all.map((x) => x.watering)).size > 1;
  const parts = [pot.id];
  const soilDiffers = !lab.hideSoil && new Set(all.map((x) => x.soil)).size > 1;
  const warmthDiffers = new Set(all.map((x) => x.warmth ?? "normal")).size > 1;
  if (placesDiffer || !(wateringDiffers || soilDiffers || warmthDiffers)) parts.push(PLACES[s.place].short);
  if (soilDiffers) parts.push(`Sol ${SOILS[s.soil].label.toLowerCase()}`);
  if (warmthDiffers) parts.push(WARMTH[s.warmth ?? "normal"].label);
  // În lecții nu există udare cu mâna: „manual” înseamnă că ghiveciul a fost lăsat fără apă.
  if (wateringDiffers) parts.push(s.watering === "manual" ? "Neudat" : `Udare ${WATERING_LABEL[s.watering].toLowerCase()}`);
  return parts.join(" · ");
}

interface StepProps<S> {
  step: S;
  /** Pasul e deja rezolvat (acum sau la o trecere anterioară prin lecție) */
  completed: boolean;
  onCompleted: () => void;
  next: ReactNode;
}

function StepView({ step, ...rest }: StepProps<GardenStep>) {
  switch (step.kind) {
    case "concept":
      return <ConceptView step={step} {...rest} />;
    case "predict":
      return <PredictView step={step} {...rest} />;
    case "measure":
      return <MeasureView step={step} {...rest} />;
    case "microscope":
      return <MicroscopeView step={step} {...rest} />;
    case "experiment":
    case "diagnose":
      return <ExperimentView step={step} {...rest} />;
  }
}

/** Explicația apare după o acțiune; pe telefon textul pasului e scurt, așa că o aducem în vedere. */
function Feedback({ ok, children }: { ok: boolean; children: ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);
  return (
    <p ref={ref} className={`circuit-lesson-feedback ${ok ? "ok" : "no"}`} role="status">
      {children}
    </p>
  );
}

/** Scena are mărime fixă (vezi CSS): textul care apare sau se desface în panou nu o mai mișcă. */
function LabStage({ lab, microscope, readings }: {
  lab: StepLab;
  microscope?: LabMicroscope;
  /** Citirile aparatelor, sub eticheta ghiveciului */
  readings?: (pot: PotTimeline) => TagLine[];
}) {
  const { clock, pots, runs } = lab;
  const [focus, setFocus] = useState("all");
  // Când timpul curge repede, ziua și noaptea ar clipi: ținem scena luminată.
  const daylight = sceneDaylight(clock.hour, clock.playing);
  const growths = useMemo(
    () => Object.fromEntries(pots.map((pot) => [pot.id, growthAt(runs[pot.id], clock.hour, clock.playing ? 0 : 1)])),
    [pots, runs, clock.hour, clock.playing],
  );
  return (
    <div className="garden-lesson-stage">
      <Suspense fallback={<p className="garden-muted bean-lab-loading">Se încarcă scena…</p>}>
        <LabScene
          pots={pots.map((pot) => {
            const { place, warmth } = settingsAt(pot, clock.hour);
            // Cât timp rulează repede, arătăm lumina de zi a locului, ca să nu clipească.
            const light = potLight(pot, clock.hour, clock.playing);
            return {
              id: pot.id,
              label: potName(lab, pot),
              warmth,
              plant: runs[pot.id].plant,
              growth: { ...growths[pot.id], brightness: light },
              place,
              light,
              status: [...potStatus(lab, pot), ...(readings?.(pot) ?? [])],
            };
          })}
          focus={focus}
          onFocus={setFocus}
          daylight={daylight}
          microscope={microscope}
        />
      </Suspense>
      <p className="garden-lesson-day" aria-live="off">
        Ziua {Math.floor(clock.hour / 24)}
      </p>
    </div>
  );
}

/** Ce scrie sub eticheta ghiveciului, în scenă: cât a crescut și cum arată. */
function potStatus(lab: StepLab, pot: PotTimeline): TagLine[] {
  const p = lab.plants[pot.id];
  const growth =
    p.germination < 1
      ? "sămânță în pământ"
      : p.heightCm < 0.05
        ? "a încolțit, încă sub pământ"
        : p.status === "dead"
          ? `${p.heightCm.toFixed(1)} cm · a murit`
          : `${p.heightCm.toFixed(1)} cm · frunze ${leafTone(p, lab.runs[pot.id].structure.dry)}`;
  const lines: TagLine[] = [{ text: growth }];
  if (lab.countBlooms) lines.push({ text: bloomText(p.blooms) || "fără flori încă" });
  return lines;
}

function ConceptView({ step, onCompleted, next }: StepProps<ConceptStep>) {
  useEffect(() => {
    onCompleted();
  }, [onCompleted]);
  const lab = useStepLab(step.lab);
  return (
    <>
      <div className="garden-lesson-panel">
        <section className={`circuit-lesson-text ${step.lab ? "" : "circuit-lesson-text--full"}`}>
          {step.title && <h3>{step.title}</h3>}
          <RichText text={step.text} />
          {step.aside && (
            <details className="circuit-lesson-aside">
              <summary>💡 Știai că?</summary>
              <RichText text={step.aside} />
            </details>
          )}
        </section>
      </div>
      {step.lab && <LabStage lab={lab} />}
      <footer className="circuit-lesson-bar">
        <span />
        {next}
      </footer>
    </>
  );
}

function PredictView({ step, onCompleted, next }: StepProps<PredictStep>) {
  const lab = useStepLab(step.lab);
  const [chosen, setChosen] = useState<number | null>(null);
  const done = chosen !== null && !lab.clock.playing && lab.clock.hour >= dayToHour(step.run_to_day);
  const correct = chosen !== null && step.options[chosen].correct === true;

  useEffect(() => {
    if (done) onCompleted();
  }, [done, onCompleted]);

  const replay = () => {
    lab.restart();
    lab.runTo(step.run_to_day);
  };

  return (
    <>
      <div className="garden-lesson-panel">
        <section className="circuit-lesson-text">
          <p className="circuit-lesson-kind">🤔 Ce crezi?</p>
          <h3>
            <RichInline text={step.question} />
          </h3>
          <div className="circuit-lesson-options" role="group" aria-label="Variante">
            {step.options.map((o, i) => (
              <button
                key={i}
                type="button"
                className={[
                  "circuit-lesson-option",
                  done && o.correct ? "correct" : "",
                  done && i === chosen && !o.correct ? "wrong" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                disabled={chosen !== null}
                aria-pressed={i === chosen}
                onClick={() => {
                  setChosen(i);
                  lab.runTo(step.run_to_day);
                }}
              >
                <RichInline text={o.text} />
              </button>
            ))}
          </div>
          {chosen === null && <p className="circuit-lesson-note">Alege o variantă, apoi urmărește ghivecele.</p>}
          {chosen !== null && !done && <p className="circuit-lesson-note">Trece timpul… urmărește ghivecele.</p>}
          {done && (
            <Feedback ok={correct}>
              {correct ? "Exact! " : "Nu chiar. "}
              <RichInline text={step.explain_after} />
            </Feedback>
          )}
        </section>
      </div>
      <LabStage lab={lab} />
      <footer className="circuit-lesson-bar">
        <div className="circuit-lesson-tools">
          {done && (
            <button type="button" className="circuit-help-back" onClick={replay}>
              ↺ Vezi din nou
            </button>
          )}
        </div>
        {next}
      </footer>
    </>
  );
}

const METERS: Record<
  MeterId,
  {
    action: string;
    /** O citire rămâne valabilă cât timp cheia nu se schimbă (ex. ghiveciul n-a fost mutat) */
    key: (s: PotSettings) => string;
    read: (s: PotSettings, plant: PlantState) => MeterReading;
  }
> = {
  luxmeter: { action: "Măsoară lumina", key: (s) => s.place, read: (s) => luxmeterReading(s.place) },
  // Umiditatea se schimbă în timp, așa că citirea arată mereu valoarea de acum.
  moisture: {
    action: "Măsoară umiditatea",
    key: (s) => `${s.place}|${s.watering}`,
    read: (_, plant) => moistureReading(plant.soilMoisture),
  },
  ph: { action: "Măsoară pH-ul", key: (s) => s.soil, read: (s) => phReading(s.soil) },
  thermometer: {
    action: "Măsoară temperatura",
    key: (s) => `${s.place}|${s.warmth ?? "normal"}`,
    read: (s) => thermometerReading(s),
  },
};

const isMeter = (t: ToolId): t is MeterId => t in METERS;

/** Butoanele „Măsoară” lângă fiecare ghiveci și, după măsurare, citirile. */
/**
 * `raw`: citirile arată doar cifra, fără verdict și fără culoare (în „Detectivul de plante”).
 * `budget`: câte măsurători are elevul; fiecare aparat la fiecare ghiveci costă una.
 */
function useMeters(lab: StepLab, tools: MeterId[], { raw = false, budget }: { raw?: boolean; budget?: number } = {}) {
  const [measured, setMeasured] = useState<Record<string, string>>({});
  const used = Object.keys(measured).length;
  const left = budget === undefined ? Infinity : Math.max(0, budget - used);
  const settingsOf = (pot: PotTimeline) => settingsAt(pot, lab.clock.hour);
  const isMeasured = (tool: MeterId, pot: PotTimeline) =>
    measured[`${tool}:${pot.id}`] === METERS[tool].key(settingsOf(pot));
  const readings = (pot: PotTimeline): TagLine[] =>
    tools.flatMap((tool) => {
      if (!isMeasured(tool, pot)) return [];
      const r = METERS[tool].read(settingsOf(pot), lab.plants[pot.id]);
      return [raw ? { text: rawReading(r) } : { text: `${r.icon} ${r.text}`, tone: r.level }];
    });
  /** Un rând pe aparat: „Măsoară umiditatea: A · B”; citirile apar în scenă, sub etichete. */
  const rows = tools.map((tool) => {
    const meter = METERS[tool];
    return (
      <div key={tool} className="garden-lesson-move" role="group" aria-label={meter.action}>
        <span>{meter.action}:</span>
        {lab.pots.map((pot) => (
          <button
            key={pot.id}
            type="button"
            className="bean-lab-chip"
            aria-pressed={isMeasured(tool, pot)}
            disabled={!isMeasured(tool, pot) && !(`${tool}:${pot.id}` in measured) && left <= 0}
            onClick={() => setMeasured((prev) => ({ ...prev, [`${tool}:${pot.id}`]: meter.key(settingsOf(pot)) }))}
          >
            {isMeasured(tool, pot) ? `✓ ${pot.id}` : pot.id}
          </button>
        ))}
      </div>
    );
  });
  const row =
    tools.length === 0 ? null : (
      <>
        {budget !== undefined && (
          <p className={`garden-lesson-budget${left === 0 ? " is-empty" : ""}`}>
            🔎 Măsurători rămase: <strong>{left}</strong> din {budget}
          </p>
        )}
        {rows}
      </>
    );
  return {
    row,
    used,
    readings,
    allMeasured: tools.every((tool) => lab.pots.every((pot) => isMeasured(tool, pot))),
  };
}

function MeasureView({ step, onCompleted, next }: StepProps<MeasureStep>) {
  const stepLab = useStepLab(step.lab);
  const meters = useMeters(stepLab, [step.tool]);
  const lab = { ...stepLab, hideSoil: stepLab.hideSoil && !meters.allMeasured };
  const done = meters.allMeasured;

  useEffect(() => {
    if (done) onCompleted();
  }, [done, onCompleted]);

  return (
    <>
      <div className="garden-lesson-panel">
        <section className="circuit-lesson-text">
          <p className="circuit-lesson-kind">📟 Măsoară</p>
          <h3>
            <RichInline text={step.goal} />
          </h3>
          {done && (
            <Feedback ok>
              ✓ <RichInline text={step.explain_after} />
            </Feedback>
          )}
        </section>
        {meters.row}
      </div>
      <LabStage lab={lab} readings={meters.readings} />
      <footer className="circuit-lesson-bar">
        <span />
        {next}
      </footer>
    </>
  );
}

/** Pe telefon textul pasului se derulează: când apare întrebarea, o aducem sus, cu tot cu variante. */
function showQuestion(el: HTMLElement | null) {
  el?.scrollIntoView({ block: "start", behavior: "smooth" });
}

function MicroscopeView({ step, onCompleted, next }: StepProps<MicroscopeStep>) {
  const lab = useStepLab(step.lab);
  const [seen, setSeen] = useState<Set<string>>(() => new Set());
  const [chosen, setChosen] = useState<number | null>(null);
  const allSeen = step.look_at.every((id) => seen.has(id));
  const done = chosen !== null;
  const correct = done && step.options[chosen].correct === true;

  useEffect(() => {
    if (done) onCompleted();
  }, [done, onCompleted]);

  const microscope = useMemo<LabMicroscope>(
    () => ({
      startOn: true,
      zone: step.zone,
      lookFor: done ? undefined : step.look_for,
      onLook: (potIds, zone) => {
        if (zone === step.zone) setSeen((prev) => new Set([...prev, ...potIds]));
      },
    }),
    [step.zone, step.look_for, done],
  );

  return (
    <>
      <div className="garden-lesson-panel">
        <section className="circuit-lesson-text">
          <p className="circuit-lesson-kind">🔬 Microscop</p>
          <h3>
            <RichInline text={step.goal} />
          </h3>
          <ul className="garden-lesson-seen" aria-label="La ce te-ai uitat">
            {step.look_at.map((id) => (
              <li key={id} className={seen.has(id) ? "is-seen" : ""}>
                {seen.has(id) ? "✓" : "○"} {ZONE_LABEL[step.zone]} {id}
              </li>
            ))}
          </ul>
          {allSeen && (
            <>
              <p ref={showQuestion} className="garden-lesson-question">
                <RichInline text={step.question} />
              </p>
              <div className="circuit-lesson-options" role="group" aria-label="Variante">
                {step.options.map((o, i) => (
                  <button
                    key={i}
                    type="button"
                    className={[
                      "circuit-lesson-option",
                      done && o.correct ? "correct" : "",
                      done && i === chosen && !o.correct ? "wrong" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    disabled={done}
                    aria-pressed={i === chosen}
                    onClick={() => setChosen(i)}
                  >
                    <RichInline text={o.text} />
                  </button>
                ))}
              </div>
            </>
          )}
          {done && (
            <Feedback ok={correct}>
              {correct ? "Exact! " : "Nu chiar. "}
              <RichInline text={step.explain_after} />
            </Feedback>
          )}
        </section>
      </div>
      <LabStage lab={lab} microscope={microscope} />
      <footer className="circuit-lesson-bar">
        <span />
        {next}
      </footer>
    </>
  );
}

const CONTROL_TITLE: Record<ExperimentStep["control"]["kind"], (pot: string) => string> = {
  place: (pot) => `Mută ghiveciul ${pot}`,
  watering: (pot) => `Udarea lui ${pot}`,
  soil: (pot) => `Pământul lui ${pot}`,
  warmth: (pot) => `Căldura lui ${pot}`,
};

/**
 * Stelele la un caz rezolvat: 3, minus una pentru fiecare cauză greșită și una dacă a terminat toate măsurătorile.
 * Așa ghicitul la nimereală nu merită, dar nici nu e pedepsit mai rău de atât.
 */
function stars(used: number, budget: number, wrong: number): string {
  const n = Math.max(1, 3 - wrong - (used >= budget ? 1 : 0));
  const measured = used === 1 ? "o măsurătoare" : `${used} măsurători`;
  const mistakes = wrong === 0 ? "" : wrong === 1 ? " și ai greșit o dată" : ` și ai greșit de ${wrong} ori`;
  return `${"⭐".repeat(n)} Ai folosit ${measured}${mistakes}.`;
}

/** Ordinea variantelor de cauză în „Detectivul de plante” e aceeași la fiecare caz. */
const CAUSE_IDS = Object.keys(CAUSES) as CauseId[];

/** Un experiment; la „diagnose” elevul găsește întâi cauza, apoi tratează planta. */
function ExperimentView({ step, completed, onCompleted, next }: StepProps<ExperimentStep | DiagnoseStep>) {
  const lab = useStepLab(step.lab);
  const [guesses, setGuesses] = useState<CauseId[]>([]);
  const diagnosing = step.kind === "diagnose";
  // La o lecție reluată, diagnosticul rămâne de ghicit; „Continuă” apare oricum.
  const causes = diagnosing ? step.causes : [];
  const found = causes.every((id) => guesses.includes(id));
  const wrong = guesses.filter((id) => !causes.includes(id)).length;
  const lastGuess = guesses.at(-1);
  const { clock } = lab;
  const microscope = useMemo(
    () => (step.tools?.includes("microscope") ? { zones: step.micro_zones ?? EXPERIMENT_ZONES } : undefined),
    [step],
  );
  const [hintsShown, setHintsShown] = useState(0);
  const meters = useMeters(lab, (step.tools ?? []).filter(isMeter), {
    raw: diagnosing,
    // După ce a găsit cauza, poate măsura oricât, ca să urmărească tratamentul.
    budget: diagnosing && !found ? step.measurements : undefined,
  });
  const endHour = dayToHour(step.run_to_day);
  const ended = !clock.playing && clock.hour >= endHour;
  const won = ended && checkConditions(step.win, lab.plants);
  const controls = [step.control, ...(step.kind === "diagnose" && step.second_control ? [step.second_control] : [])];

  useEffect(() => {
    if (won) onCompleted();
  }, [won, onCompleted]);

  return (
    <>
      <div className="garden-lesson-panel">
        <section className="circuit-lesson-text">
          <p className="circuit-lesson-kind">{diagnosing ? "🔎 Detectiv" : "🧪 Experiment"}</p>
          <h3>
            <RichInline text={step.goal} />
          </h3>
          {diagnosing && (
            <>
              <details className="circuit-lesson-aside">
                <summary>📓 Carnetul de detectiv</summary>
                <ul className="garden-lesson-notebook">
                  {step.notebook.map((note) => (
                    <li key={note.from}>
                      <strong>{note.from}:</strong> <RichInline text={note.text} />
                    </li>
                  ))}
                </ul>
              </details>
              <p className="garden-lesson-ask">
                Ce o doare pe planta {step.pot}?{causes.length > 1 ? " Sunt două cauze." : ""}
              </p>
              <div className="circuit-lesson-options" role="group" aria-label="Cauze">
                {CAUSE_IDS.map((id) => {
                  const tried = guesses.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={["circuit-lesson-option", tried && (causes.includes(id) ? "correct" : "wrong")].filter(Boolean).join(" ")}
                      disabled={found || tried}
                      aria-pressed={tried}
                      onClick={() => setGuesses((prev) => [...prev, id])}
                    >
                      {CAUSES[id].label}
                    </button>
                  );
                })}
              </div>
              {!found && lastGuess && causes.includes(lastGuess) && (
                <Feedback ok>Da, asta e una dintre cauze. Mai caută una.</Feedback>
              )}
              {!found && lastGuess && !causes.includes(lastGuess) && (
                <Feedback ok={false}>Nu pare asta. {CAUSES[lastGuess].check}</Feedback>
              )}
              {!found && !lastGuess && (
                <p className="circuit-lesson-note">Măsoară întâi și compară cifrele cu carnetul, apoi alege.</p>
              )}
              {found && (
                <Feedback ok>
                  ✓ {stars(meters.used, step.measurements, wrong)} <RichInline text={step.explain_cause} />
                </Feedback>
              )}
            </>
          )}
          {step.hints.slice(0, hintsShown).map((h, i) => (
            <p key={i} className="circuit-challenge-hint">
              💡 <RichInline text={h} />
            </p>
          ))}
          {ended && (
            <Feedback ok={won}>
              {won ? "✓ " : ""}
              <RichInline text={won ? step.explain_after : failFeedback(step, lab.plants)} />
            </Feedback>
          )}
        </section>
        {meters.row}
        {found &&
          controls.map((control) => {
            const pot = lab.pots.find((p) => p.id === control.pot);
            const current = pot ? (settingsAt(pot, clock.hour)[control.kind] ?? "normal") : undefined;
            const title = CONTROL_TITLE[control.kind](control.pot);
            return (
              <div key={control.kind} className="garden-lesson-move" role="group" aria-label={title}>
                <span>{title}:</span>
                {control.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className="bean-lab-chip"
                    aria-pressed={current === option}
                    disabled={clock.playing || ended}
                    onClick={() => lab.change(control.pot, controlChange(control, option))}
                  >
                    {controlLabel(control, option)}
                  </button>
                ))}
              </div>
            );
          })}
      </div>
      <LabStage lab={lab} microscope={microscope} readings={meters.readings} />
      <footer className="circuit-lesson-bar">
        <div className="circuit-lesson-tools">
          {found && !ended && (
            <button
              type="button"
              className="circuit-lesson-next garden-lesson-play"
              onClick={() => (clock.playing ? clock.setPlaying(false) : lab.runTo(step.run_to_day))}
            >
              {clock.playing ? "Pauză" : clock.hour > lab.startHour ? "Continuă timpul" : `Pornește până în ziua ${step.run_to_day}`}
            </button>
          )}
          {ended && !won && (
            <button type="button" className="circuit-help-back" onClick={lab.restart}>
              ↺ Încearcă din nou
            </button>
          )}
          {!won && hintsShown < step.hints.length && (
            <button type="button" className="circuit-help-back" onClick={() => setHintsShown(hintsShown + 1)}>
              💡 Indiciu {step.hints.length > 1 ? `(${hintsShown + 1}/${step.hints.length})` : ""}
            </button>
          )}
        </div>
        {(won || completed) && next}
      </footer>
    </>
  );
}
