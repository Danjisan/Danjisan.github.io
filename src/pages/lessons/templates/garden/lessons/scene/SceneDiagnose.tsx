import { useCallback, useEffect, useState } from "react";
import type { CauseId, DiagnoseStep, ExperimentControl, MeterId, ToolId } from "../../../../../../content/garden/chapters/types";
import { microZonesOf, plantShape } from "../../lab/plantShape";
import { settingsAt } from "../../lab/potTimeline";
import { ZONE_LABEL, ZONE_MISSING, type MicroZone } from "../../microscope/slides";
import { CAUSES, checkConditions, controlChange, dayToHour, failFeedback, isMeter, readMeter, TOOL_LABEL } from "../labSetup";
import { useScenePots, useStepLab } from "../useStepLab";
import SceneBubble from "./SceneBubble";
import SceneCauses from "./SceneCauses";
import SceneChoices, { ScenePlay } from "./SceneChoices";
import SceneDay from "./SceneDay";
import SceneLens, { LensCloser } from "./SceneLens";
import SceneNext from "./SceneNext";
import SceneNotebook from "./SceneNotebook";
import SceneShell from "./SceneShell";
import SceneStage from "./SceneStage";
import SceneStars from "./SceneStars";
import SceneTime from "./SceneTime";
import SceneTray from "./SceneTray";
import ToolIcon from "./ToolIcon";
import { isWideScreen } from "./useInsets";
import { growthLines, lensText, readingLines, type SceneStepProps } from "./sceneSteps";

/** Instrumentul care arată ce schimbi când tratezi planta. */
const METER_OF: Record<ExperimentControl["kind"], MeterId> = {
  place: "luxmeter",
  watering: "moisture",
  soil: "ph",
  warmth: "thermometer",
};

const THEN: Record<ExperimentControl["kind"], string> = {
  place: "Apoi locul",
  watering: "Apoi apa",
  soil: "Apoi solul",
  warmth: "Apoi căldura",
};

/** Patru încap pe un rând de telefon */
const ZONE_SHORT: Partial<Record<MicroZone, string>> = { root: "Rădăcină", nodule: "Nodozități", leaf: "Frunză", stomata: "Stomate" };

/** Ce e deschis cât cauți cauza. */
type Panel = "tools" | "book" | "lens" | "causes";

/** O plantă suferă: cercetezi, spui cauza, apoi o tratezi și vezi dacă ai avut dreptate. */
export default function SceneDiagnose({ step, nav, onCompleted, onNext }: SceneStepProps<DiagnoseStep>) {
  const { causes, measurements: budget } = step;
  const lab = useStepLab(step.lab);
  const scenePots = useScenePots(lab);
  const { clock } = lab;
  const [panel, setPanel] = useState<Panel>("tools");
  const [tool, setTool] = useState<MeterId | null>(null);
  const [page, setPage] = useState<MeterId>(step.notebook[0].tool);
  /** „instrument:ghiveci”; fiecare costă o măsurătoare */
  const [measured, setMeasured] = useState<string[]>([]);
  const [zone, setZone] = useState<MicroZone>("root");
  const [usedLens, setUsedLens] = useState(false);
  const [guesses, setGuesses] = useState<CauseId[]>([]);
  const [hint, setHint] = useState(0);
  const [treating, setTreating] = useState(0);
  const [runs, setRuns] = useState(0);

  const found = causes.every((id) => guesses.includes(id));
  const wrong = guesses.filter((id) => !causes.includes(id)).length;
  const lastGuess = guesses.at(-1);
  const controls = [step.control, ...(step.second_control ? [step.second_control] : [])];
  const control = controls[treating];
  const day = Math.floor(clock.hour / 24);
  const running = clock.playing;
  const ended = !running && clock.hour >= dayToHour(step.run_to_day);
  const won = ended && checkConditions(step.win, lab.plants);
  const left = budget - measured.length;

  useEffect(() => {
    if (won) onCompleted();
  }, [won, onCompleted]);

  const settings = (id: string) => settingsAt(lab.pots.find((p) => p.id === id)!, clock.hour);
  const isMeasured = (meter: MeterId, id: string) => measured.includes(`${meter}:${id}`);
  /** Doar cifra: dacă e bine sau nu, judecă elevul, cu carnetul. */
  const figure = (meter: MeterId, id: string) => readingLines(readMeter(meter, settings(id), lab.plants[id]))[0].text;
  const measure = (id: string) => {
    if (tool && left > 0 && !isMeasured(tool, id)) setMeasured([...measured, `${tool}:${id}`]);
  };
  const unmeasured = tool ? lab.pots.map((p) => p.id).filter((id) => !isMeasured(tool, id)) : [];
  const aiming = panel === "tools" && !found && tool !== null && left > 0 && unmeasured.length > 0;

  const close = useCallback(() => setPanel("tools"), []);
  const pickTool = (next: ToolId) => {
    setHint(0);
    if (!isMeter(next)) {
      setUsedLens(true);
      setPanel("lens");
      return;
    }
    setTool(tool === next ? null : next);
    setPage(next);
  };
  const guess = (id: CauseId) => {
    const next = [...guesses, id];
    setGuesses(next);
    if (causes.every((c) => next.includes(c))) close();
  };
  const restart = () => {
    setRuns(runs + 1);
    setTreating(0);
    lab.restart();
  };

  const zones = step.micro_zones ?? [];
  const potsWith = (z: MicroZone) =>
    scenePots
      .filter(({ plant, growth }) => microZonesOf(growth.structure, plant, plantShape(growth.structure, plant, growth.light)).includes(z))
      .map((p) => p.id);
  const lensViews = panel === "lens" ? lab.lensViews(potsWith(zone)) : [];

  const status = (id: string) => {
    if (ended) return growthLines(lab.plants[id], false);
    if (running) return [];
    if (found) return [{ text: figure(METER_OF[control.kind], id) }];
    return tool && isMeasured(tool, id) ? [{ text: figure(tool, id) }] : [];
  };

  const bubble = () => {
    if (ended) return won ? step.explain_after : failFeedback(step, lab.plants);
    if (found)
      return (
        <>
          {step.explain_cause} <strong>{step.treat}</strong>
        </>
      );
    if (panel === "lens")
      return (
        <>
          {ZONE_LABEL[zone]}.{" "}
          <strong>
            {lensViews.length > 0 ? lensText(zone, lensViews) : `${ZONE_MISSING[zone]}.`}
          </strong>
        </>
      );
    if (panel === "causes") {
      if (lastGuess && !causes.includes(lastGuess))
        return CAUSES[lastGuess].check;
      if (lastGuess) return <>Da, asta e una dintre cauze. <strong>Care e a doua?</strong></>;
      return (
        <strong>
          Ce o doare pe planta {step.pot}? {causes.length > 1 && "Sunt două cauze."}
        </strong>
      );
    }
    if (hint > 0) return step.hints[hint - 1];
    if (tool && unmeasured.length < lab.pots.length) return "Compară cifra cu ce scrie în carnet.";
    if (aiming)
      return (
        <>
          Ai în mână {TOOL_LABEL[tool]}. <strong>Atinge planta pe care vrei s-o măsori.</strong>
        </>
      );
    return (
      <>
        <strong>Cazul {nav.stepIndex}.</strong> {step.goal}
      </>
    );
  };

  const bookOpen = panel === "book" && !running && !ended;
  const book = bookOpen && (
    <>
      <LensCloser onClose={close} />
      <SceneNotebook
        notes={step.notebook}
        tool={page}
        onTool={setPage}
        readings={lab.pots.map(({ id }) => ({ pot: lab.potLabel(id), value: isMeasured(page, id) ? figure(page, id) : undefined }))}
        onClose={close}
      />
    </>
  );
  // Pe lat carnetul ia locul bulei, în stânga plantelor; pe telefon urcă de jos.
  const bookAside = bookOpen && isWideScreen();
  // Când carnetul e în stânga, camera rămâne pe loc, ca plantele să nu ajungă sub el.
  const view = bookAside ? "tools" : panel;
  const openBook = (
    <button type="button" className="scene-quiet scene-book-open" onClick={() => setPanel("book")}>
      <svg viewBox="0 0 20 22" width="18" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
        <path d="M3 2h13a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H3ZM7 2v18M10.5 7.5h4" />
      </svg>
      Carnet
    </button>
  );

  const bottom = () => {
    if (running) return <SceneTime lab={lab} from={step.lab.day} to={step.run_to_day} />;
    if (ended)
      return won ? (
        <>
          <SceneStars used={measured.length} budget={budget} wrong={wrong} checked={usedLens || measured.length > 0} />
          <div className="scene-row">
            <button type="button" className="scene-quiet" onClick={restart}>
              Încearcă altfel
            </button>
            <SceneNext label={nav.stepIndex + 1 < nav.stepCount ? `Cazul ${nav.stepIndex + 1}` : "Termină"} onClick={onNext} />
          </div>
        </>
      ) : (
        <div className="scene-row">
          <SceneNext label="Încearcă din nou" onClick={restart} />
        </div>
      );
    if (bookOpen) return bookAside ? null : book;
    if (found)
      return (
        <>
          <SceneChoices
            control={control}
            value={settings(control.pot)[control.kind] ?? "normal"}
            onChoose={(option) => lab.change(control.pot, controlChange(control, option))}
          />
          <div className="scene-row">
            {treating === 0 ? (
              openBook
            ) : (
              <button type="button" className="scene-quiet" onClick={() => setTreating(treating - 1)}>
                Înapoi
              </button>
            )}
            {treating + 1 < controls.length ? (
              <SceneNext label={THEN[controls[treating + 1].kind]} onClick={() => setTreating(treating + 1)} />
            ) : (
              <ScenePlay day={step.run_to_day} onClick={() => lab.runTo(step.run_to_day)} />
            )}
          </div>
        </>
      );
    if (panel === "lens")
      return (
        <div className="scene-choices scene-zones" role="group" aria-label="Ce privești la microscop">
          {zones.map((z) => (
            <button key={z} type="button" aria-pressed={z === zone} onClick={() => setZone(z)}>
              {ZONE_SHORT[z] ?? ZONE_LABEL[z]}
            </button>
          ))}
        </div>
      );
    if (panel === "causes")
      return <SceneCauses causes={causes} guesses={guesses} onGuess={guess} onBack={close} />;
    return (
      <>
        <SceneTray tools={step.tools ?? []} active={tool} left={left} budget={budget} onPick={pickTool} />
        <div className="scene-row">
          {openBook}
          <button type="button" className="scene-quiet" onClick={() => setHint((hint + 1) % (step.hints.length + 1))}>
            {hint === 0 ? "Indiciu" : hint < step.hints.length ? "Alt indiciu" : "Cazul"}
          </button>
          <button type="button" className="scene-next" onClick={() => setPanel("causes")}>
            Știu cauza
          </button>
        </div>
      </>
    );
  };

  const lensOpen = panel === "lens" && !found;
  const text = bookOpen ? null : bubble();
  /** Bula întreabă care e cauza; după o încercare greșită explică */
  const asking = panel === "causes" && !found && (!lastGuess || causes.includes(lastGuess));
  const answer = lastGuess && !ended && (found || panel === "causes") && { text: CAUSES[lastGuess].label, correct: causes.includes(lastGuess) };
  return (
    <SceneShell
      nav={nav}
      badge={!running && `Ziua ${day}`}
      phase={running ? "run" : ended ? "done" : `${found ? "treat" : "search"}:${view}`}
      stage={(insets) => (
        <SceneStage
          lab={lab}
          insets={insets}
          viewKey={`${runs}:${running}:${found}:${aiming}`}
          label={lab.potLabel}
          status={status}
          holdCamera={aiming}
          onTapPot={aiming ? measure : undefined}
          target={
            aiming
              ? { potIds: unmeasured, label: `Măsoară cu ${TOOL_LABEL[tool]}`, icon: <ToolIcon tool={tool} size={44} />, onPick: measure }
              : undefined
          }
        />
      )}
      cover={
        lensOpen && (
          <>
            <LensCloser onClose={close} />
            {lensViews.length > 0 && <SceneLens key={zone} zone={zone} views={lensViews} onClose={close} />}
          </>
        )
      }
      top={running ? <SceneDay day={day} /> : bookAside ? book : text && <SceneBubble question={asking} answer={answer || undefined}>{text}</SceneBubble>}
      bottom={bottom()}
    />
  );
}
