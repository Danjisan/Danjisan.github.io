import { lazy, Suspense, useMemo, useRef, useState, type ReactNode } from "react";
import "../../../../../styles/home-garden.css";
import { SOILS, type SoilId } from "../engine/environment";
import { potLight, sceneDaylight } from "../lab/calmLight";
import { POT_BOTTOM } from "../lab/labModels";
import { plantShape } from "../lab/plantShape";
import type { LabPot } from "../lab/LabScene";
import type { ScreenInsets } from "../lab/labCamera";
import { growthAt } from "../lab/potTimeline";
import SceneBubble from "../lessons/scene/SceneBubble";
import SceneNext from "../lessons/scene/SceneNext";
import SceneShell from "../lessons/scene/SceneShell";
import ToolIcon from "../lessons/scene/ToolIcon";
import { HOME_SOILS, newGame, plantAt, timelineOf, type HomeGame, type HomePlace } from "./homeGame";
import HomeIcon from "./HomeIcon";
import { SOIL_TINT, looseSoil } from "./homeLook";
import HomePlaces from "./HomePlaces";
import { SOIL_TEXT } from "./homeText";
import SoilChoices from "./SoilChoices";
import { useHand, type HandItem } from "./useHand";

const LabScene = lazy(() => import("../lab/LabScene"));
const HandLayer = lazy(() => import("./HandLayer"));
const DigLayer = lazy(() => import("./DigLayer"));
const BeanLayer = lazy(() => import("./BeanLayer"));
const SoilSack = lazy(() => import("./SoilSack"));

const STEPS = ["soil", "fill", "hole", "bean", "cover", "place"] as const;
type Step = (typeof STEPS)[number];

/** Pașii făcuți cu mâna: ce iei, ce spune bula și ce face o simplă atingere a butonului. */
const WORK: Partial<Record<Step, { item: HandItem; button: string; icon: ReactNode; text: string; hint: string }>> = {
  fill: {
    item: "soil",
    button: "Pământ",
    icon: <HomeIcon name="trowel" size={40} />,
    text: "Ia lopățica și ține-o deasupra ghiveciului până se umple.",
    hint: "Trage-o deasupra ghiveciului sau atinge-o",
  },
  hole: {
    item: "finger",
    button: "Degetul",
    icon: <HomeIcon name="finger" size={40} />,
    text: "Apasă cu degetul în pământ de câteva ori, până faci o gropiță de vreo trei centimetri.",
    hint: "Trage degetul în ghiveci: sus, jos, sus, jos",
  },
  bean: {
    item: "bean",
    button: "Bobul",
    icon: <HomeIcon name="bean" size={40} />,
    text: "Du bobul deasupra gropiței și dă-i drumul.",
    hint: "Trage-l în ghiveci sau atinge-l",
  },
  cover: {
    item: "finger",
    button: "Degetul",
    icon: <HomeIcon name="finger" size={40} />,
    text: "Împinge cu degetul pământul la loc, peste bob.",
    hint: "Plimbă degetul pe pământ: stânga, dreapta",
  },
};
/** Cât curge pământul până se umple ghiveciul (s) */
const FILL_S = 1.8;
const MISSED = "Bobul n-a nimerit în gropiță. Mai încearcă!";

const SACK_SPACING = 0.17;
const SACK_SPOTS = HOME_SOILS.map((soil, i) => ({ id: soil, x: (i - 1) * SACK_SPACING }));
const POT_SPOTS = [{ id: "A", x: 0 }];
/** Cât de fin se vede umplutul: scena nu se redesenează la fiecare cadru */
const NOTCHES = 24;

/** Unde stă camera cât lucrezi în pământ: tot ghiveciul în lățime, cu loc deasupra */
const NEAR = { y: 0.012, half: 0.092 };

const isSoil = (id: string | null): id is SoilId => HOME_SOILS.some((s) => s === id);

/** Plantatul: încerci pământul din saci, umpli ghiveciul, pui bobul și alegi unde stă. */
export default function Planting({ generation, onPlant, onExit }: { generation: number; onPlant: (game: HomeGame) => void; onExit: () => void }) {
  const [game, setGame] = useState(() => newGame("camera", generation, undefined, HOME_SOILS[0]));
  const [step, setStep] = useState<Step>("soil");
  const [done, setDone] = useState(0);
  const worked = useRef(0);
  /** Sacii în care ai pus pH-metrul; ultimul îl are încă înfipt */
  const [tested, setTested] = useState<SoilId[]>([]);
  const [missed, setMissed] = useState(false);
  const { soil } = game;
  const seed = useMemo(() => {
    const { structure, plant } = plantAt(game, 0);
    return plantShape(structure, plant, { dir: [0, 1, 0], noon: [0, 1, 0], night: 0 }).coat;
  }, [game]);

  const advance = () => {
    worked.current = 0;
    setDone(0);
    setMissed(false);
    setStep(STEPS[STEPS.indexOf(step) + 1]);
  };
  const test = (sack: SoilId) => {
    setTested((prev) => [...prev.filter((s) => s !== sack), sack]);
    setGame((prev) => ({ ...prev, soil: sack }));
  };
  const hand = useHand((item, target) => {
    if (item === "ph" && isSoil(target)) test(target);
  });
  const work = WORK[step];
  const show = (value: number) => {
    const notch = Math.floor(value * NOTCHES) / NOTCHES;
    if (notch !== done) setDone(notch);
  };
  const onPour = (_: unknown, seconds: number) => {
    worked.current += seconds / FILL_S;
    if (worked.current < 1) return show(worked.current);
    hand.release();
    advance();
  };

  const place = (to: HomePlace) => setGame({ ...game, place: to });
  const metered = tested[tested.length - 1];
  const bubble =
    step === "soil" ? (
      metered ? (
        <>
          {SOIL_TEXT[metered].label}: pH {phText(metered)}. Fasolei îi place pământul cu pH între 6 și 7,2.{" "}
          <strong>{tested.length < HOME_SOILS.length ? "Mai încerci un sac?" : "Pe care îl alegi?"}</strong>
        </>
      ) : (
        <>
          Ai trei saci cu pământ. Fasolei îi place cel cu pH între 6 și 7,2. <strong>Pune pH-metrul în saci, apoi alege unul.</strong>
        </>
      )
    ) : work ? (
      missed && step === "bean" ? (
        MISSED
      ) : (
        work.text
      )
    ) : (
      <>
        {generation > 1 ? "Ai plantat un bob din păstăile tale." : "Ai plantat bobul."} <strong>Unde pui ghiveciul?</strong>
      </>
    );

  return (
    <SceneShell
      nav={{ stepIndex: STEPS.indexOf(step), stepCount: STEPS.length, canOpen: () => false, onOpenStep: () => {}, onExit }}
      phase={step === "soil" || step === "place" ? step : "work"}
      stage={(insets) => (
        <PlantingStage
          game={game}
          step={step}
          done={done}
          tested={tested}
          insets={insets}
          onTapSack={(sack) => setGame({ ...game, soil: sack })}
          extra={
            <>
              <HandLayer
                hand={hand}
                spots={step === "soil" ? SACK_SPOTS : POT_SPOTS}
                floor={step === "fill" ? POT_BOTTOM * (1 - done) : 0}
                soil={looseSoil(soil)}
                onPour={onPour}
              />
              {(step === "hole" || step === "cover") && (
                <DigLayer key={step} hand={hand} mode={step === "hole" ? "dig" : "cover"} onProgress={show} onFinish={advance} />
              )}
              {step === "bean" && seed && <BeanLayer hand={hand} rest={seed} onPlanted={advance} onMissed={() => setMissed(true)} />}
            </>
          }
        />
      )}
      top={<SceneBubble>{bubble}</SceneBubble>}
      bottom={
        <>
          {step === "soil" && (
            <>
              <SoilChoices value={soil} onChoose={(next) => setGame({ ...game, soil: next })} />
              <div className="scene-row">
                <button type="button" {...hand.grab("ph", () => test(soil))} className="home-grab home-meter">
                  <ToolIcon tool="ph" size={28} /> pH-metru
                </button>
                <SceneNext label="Pun din ăsta" onClick={advance} />
              </div>
            </>
          )}
          {work && (
            <div className="scene-row home-hand-row">
              <button
                key={step}
                type="button"
                {...hand.grab(work.item, () => hand.auto(work.item))}
                className={`home-grab home-hand${hand.item ? " is-out" : ""}`}
              >
                {work.icon}
                {work.button}
              </button>
              <p className="home-hand-hint">{work.hint}</p>
            </div>
          )}
          {step === "place" && (
            <>
              <HomePlaces value={game.place} onChoose={place} />
              <div className="scene-row">
                <SceneNext label="Aici crește" onClick={() => onPlant(game)} />
              </div>
            </>
          )}
        </>
      }
    />
  );
}

const phText = (soil: SoilId) => `${String(SOILS[soil].soilPH).replace(".", ",")}, ${SOILS[soil].label.toLowerCase()}`;

/** Sacii sau ghiveciul, după pasul la care ești. */
function PlantingStage({ game, step, done, tested, insets, extra, onTapSack }: {
  game: HomeGame;
  step: Step;
  done: number;
  tested: SoilId[];
  insets: ScreenInsets;
  extra: ReactNode;
  onTapSack: (soil: SoilId) => void;
}) {
  const run = plantAt(game, 0);
  const light = potLight(timelineOf(game), 0, true);
  const growth = useMemo(() => ({ ...growthAt(run, 0, 0), brightness: light }), [run, light]);
  const at = STEPS.indexOf(step);
  const digging = step === "hole" || step === "bean" || step === "cover";
  const base = { plant: run.plant, growth, place: game.place, light };
  const pots: LabPot[] =
    step === "soil"
      ? HOME_SOILS.map((soil) => ({
          ...base,
          id: soil,
          label: SOIL_TEXT[soil].label,
          status: tested.includes(soil) ? [{ text: `pH ${phText(soil)}` }] : [],
          instead: <SoilSack soil={looseSoil(soil)} chosen={soil === game.soil} metered={soil === tested[tested.length - 1]} />,
        }))
      : [
          {
            ...base,
            id: "A",
            label: "Ghiveciul tău",
            soilTint: SOIL_TINT[game.soil],
            prep: {
              fill: step === "fill" ? done : 1,
              open: digging,
              hole: step === "hole" ? done : step === "bean" ? 1 : step === "cover" ? 1 - done : 0,
              heaps: step === "hole" ? done : step === "bean" ? 1 : step === "cover" ? 1 - done : 0,
              seed: at > STEPS.indexOf("bean"),
            },
          },
        ];
  return (
    <Suspense fallback={<p className="scene-lesson-loading">Se încarcă scena…</p>}>
      <LabScene
        pots={pots}
        focus="all"
        onFocus={() => {}}
        daylight={sceneDaylight(0, true)}
        immersive={{
          insets,
          viewKey: step === "soil" ? "sacks" : digging ? "near" : "pot",
          near: digging ? NEAR : undefined,
          stakeLines: 1,
          headroom: step === "soil" ? 0 : 0.12,
          spacing: SACK_SPACING,
          holdCamera: true,
          onTapPot: (id) => isSoil(id) && step === "soil" && onTapSack(id),
          extra,
        }}
      />
    </Suspense>
  );
}
