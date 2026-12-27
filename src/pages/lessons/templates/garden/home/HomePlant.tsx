import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "../../../../../styles/home-garden.css";
import { isSteady, prefersReducedMotion, useScrubbing } from "../lab/calmLight";
import type { TagLine } from "../lab/LabScene";
import { settingsAt } from "../lab/potTimeline";
import { SECONDS_PER_DAY, useLabClock } from "../lab/useLabClock";
import { readMeter } from "../lessons/labSetup";
import { microZonesOf, plantShape } from "../lab/plantShape";
import { ZONE_LABEL, slideCaption, slideInputOf, type MicroZone } from "../microscope/slides";
import SceneBubble from "../lessons/scene/SceneBubble";
import SceneIcon from "../lessons/scene/SceneIcon";
import SceneLens, { LensCloser } from "../lessons/scene/SceneLens";
import SceneNext from "../lessons/scene/SceneNext";
import SceneShell from "../lessons/scene/SceneShell";
import ToolIcon from "../lessons/scene/ToolIcon";
import {
  LAST_HOUR,
  act,
  dayOf,
  harvestAt,
  nextAlert,
  placeAt,
  plantAt,
  soilAt,
  signsOf,
  timeOfDay,
  timelineOf,
  type Alert,
  type HomeAction,
} from "./homeGame";
import HomeIcon, { type HomeIconName } from "./HomeIcon";
import HomePlaces from "./HomePlaces";
import HomeStage from "./HomeStage";
import { saveHome, type SavedHome } from "./homeStorage";
import { podKeys, type ScreenPoint } from "./picking";
import Shelling from "./Shelling";
import SoilChoices from "./SoilChoices";
import Sweep from "./Sweep";
import { useHand } from "./useHand";
import { PLACE_TEXT, SIGN_TEXT, SOIL_TEXT, WATER_CHOICES, deathText, fingerReading, harvestText, homeText } from "./homeText";

/** Vitezele ceasului din laborator; ×3 = o zi a plantei la fiecare 8 ore adevărate. */
const SPEEDS = [
  { speed: (3 * SECONDS_PER_DAY) / 86_400, label: "×3", said: "de trei ori mai repede decât în realitate" },
  { speed: 1, label: "20 s", said: "o zi în 20 de secunde" },
  { speed: 4, label: "5 s", said: "o zi în 5 secunde" },
];

/** Trusa: aparatele din lecții */
const METERS = [
  { id: "luxmeter", label: "Lumină" },
  { id: "moisture", label: "Apă" },
  { id: "ph", label: "pH" },
  { id: "thermometer", label: "Căldură" },
] as const;
type Tool = "finger" | (typeof METERS)[number]["id"];
type Menu = "water" | "move" | "tools" | "soil";

/** Numele scurte: toate zonele încap pe un rând de telefon */
const ZONE_SHORT: Record<MicroZone, string> = {
  seed: "Sămânța",
  root: "Rădăcina",
  nodule: "Nodozitate",
  leaf: "Frunza",
  stomata: "Stomate",
  flower: "Floarea",
  pod: "Bobul",
};

/** Stropitoarea ține două pahare și curge cât o ții deasupra ghiveciului. */
const CAN_ML = 400;
const ML_PER_S = 160;
const ML_STEP = 50;

/** Ai grijă de plantă: timpul merge, se oprește când se întâmplă ceva, iar tu hotărăști ce faci. */
export default function HomePlant({ saved, onReplant, onExit }: {
  saved: SavedHome;
  /** Primește a câta plantă urmează */
  onReplant: (generation: number) => void;
  onExit: () => void;
}) {
  const [game, setGame] = useState(saved.game);
  const clock = useLabClock(SPEEDS[0].speed, saved.hour, LAST_HOUR);
  const { hour, playing, exactHour } = clock;
  const [reached, setReached] = useState(saved.reached);
  if (hour > reached) setReached(hour);
  const [alert, setAlert] = useState<Alert | null>(null);
  /** Ce s-a întâmplat după ultima ta acțiune; ține cât stă timpul pe loc */
  const [note, setNote] = useState<{ hour: number; text: string } | null>(null);
  const [tool, setTool] = useState<{ hour: number; id: Tool } | null>(null);
  /** Ai măsurat ceva, iar timpul stă până apeși pe pornire: butonul ei iese în evidență */
  const [waiting, setWaiting] = useState(false);
  const [menu, setMenu] = useState<Menu | null>(null);
  /** Ce parte a plantei e sub microscop */
  const [zone, setZone] = useState<MicroZone | null>(null);
  /** Cât ai turnat din stropitoarea pe care o ții acum */
  const [poured, setPoured] = useState(0);
  const pouredExact = useRef(0);
  const resume = useRef(false);
  /** Păstăile desprinse cu mâna; `null` = nu culegi acum */
  const [picked, setPicked] = useState<string[] | null>(null);
  const sweep = useRef<ScreenPoint[]>([]);
  /** Desfaci păstăile culese */
  const [shelling, setShelling] = useState(false);
  const [scrubbing, touchScrub] = useScrubbing();
  /** Cât tragi de cursor, oprirea rămâne aceeași: treci de ea abia la următoarea tragere */
  const dragStop = useRef<Alert | null | undefined>(undefined);

  const run = plantAt(game, hour);
  const dead = run.plant.status === "dead";
  const { harvest } = game;
  const crop = harvest ? null : harvestAt(game, hour);
  const past = hour < reached;
  const steady = isSteady({ playing, speed: clock.speed, scrubbing, reducedMotion: prefersReducedMotion() });
  const over = dead || harvest !== undefined || hour >= LAST_HOUR;

  useEffect(() => {
    const save = () => saveHome({ game, hour: exactHour(), reached });
    save();
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [game, hour, reached, exactHour]);

  // Pornit din trecut, timpul se oprește iar la fiecare semn: așa găsești unde puteai face altfel.
  const play = (g = game) => {
    const next = nextAlert(g, hour);
    setAlert(next);
    clock.setStopAt(next?.hour ?? LAST_HOUR);
    clock.setPlaying(true);
    setWaiting(false);
    setMenu(null);
  };

  const drag = (to: number) => {
    touchScrub();
    clock.setPlaying(false);
    setWaiting(false);
    setMenu(null);
    if (dragStop.current === undefined) {
      // Prin ce ai trăit deja tragi fără opriri; după moarte nu mai e nimic de văzut.
      dragStop.current = nextAlert(game, reached);
      setAlert(dragStop.current);
    }
    const diedAlready = plantAt(game, reached).plant.status === "dead";
    clock.seek(Math.min(to, dragStop.current?.hour ?? (diedAlready ? reached : LAST_HOUR)));
  };
  const endDrag = () => {
    dragStop.current = undefined;
  };

  const care = (action: HomeAction, text: string) => {
    const next = act(game, action);
    setGame(next);
    setReached(hour);
    setMenu(null);
    setTool(null);
    const flooded = action.kind === "water" && signsOf(next, hour).includes("puddle");
    setNote({ hour, text: flooded ? `${text} ${SIGN_TEXT.puddle}` : text });
    if (playing || resume.current) play(next);
    resume.current = false;
  };

  const pour = () => {
    const ml = Math.round(pouredExact.current / ML_STEP) * ML_STEP;
    pouredExact.current = 0;
    setPoured(0);
    if (ml > 0) care({ at: hour, kind: "water", ml }, `I-ai dat ${ml} ml de apă.`);
    else if (resume.current) {
      resume.current = false;
      play();
    }
  };
  const hand = useHand(pour);
  const takeCan = () => {
    resume.current = playing;
    clock.setPlaying(false);
    setMenu(null);
    setTool(null);
  };
  const onPour = (_: unknown, seconds: number) => {
    pouredExact.current = Math.min(CAN_ML, pouredExact.current + seconds * ML_PER_S);
    if (pouredExact.current === CAN_ML) {
      hand.release();
      pour();
      return;
    }
    const step = Math.round(pouredExact.current / ML_STEP) * ML_STEP;
    if (step !== poured) setPoured(step);
  };

  const { structure, plant } = run;
  /** Zonele se caută doar când te uiți la microscop */
  const zones = useMemo(
    () => (zone ? microZonesOf(structure, plant, plantShape(structure, plant, { dir: [0, 1, 0], noon: [0, 1, 0], night: 0 })) : []),
    [zone, structure, plant],
  );
  const shownZone = zone && (zones.includes(zone) ? zone : (zones[0] ?? null));
  const closeLens = useCallback(() => setZone(null), []);
  const lensInput = slideInputOf(plant, structure);

  const startPicking = () => {
    clock.setPlaying(false);
    setMenu(null);
    setTool(null);
    setPicked([]);
  };
  const onPick = (keys: string[]) => {
    const next = [...(picked ?? []), ...keys];
    setPicked(next);
    if (podKeys(run).every((k) => next.includes(k))) pickCrop();
  };
  const pickCrop = () => {
    if (!crop) return;
    sweep.current = [];
    setPicked(null);
    setReached(hour);
    setGame({ ...game, actions: game.actions.filter((a) => a.at <= hour), harvest: crop });
  };

  // Când timpul fuge, o oră ține sub o secundă: îl oprim, ca să ai când citi ce ai măsurat.
  const pickTool = (id: Tool) => {
    clock.setPlaying(false);
    setWaiting(true);
    setTool(tool?.hour === hour && tool.id === id ? null : { hour, id });
  };

  // Nota și citirea rămân cât vezi aceeași plantă.
  const shownTool = tool?.hour === hour ? tool.id : null;
  const reading = (): TagLine[] => {
    if (hand.item === "water") return [{ text: `${poured} ml` }];
    if (!shownTool) return [];
    if (shownTool === "finger") return [fingerReading(run.plant.soilMoisture)];
    const { level, text } = readMeter(shownTool, settingsAt(timelineOf(game), hour), run.plant);
    return [{ tone: level, text }];
  };

  const bubble = () => {
    if (shownZone) return slideCaption(shownZone, lensInput);
    if (picked) return crop?.dry ? "Treci cu degetul peste păstăile uscate, ca să le culegi." : "Treci cu degetul peste păstăi, ca să le culegi.";
    if (harvest) return harvestText(harvest);
    if (note?.hour === hour) return note.text;
    if (alert?.hour === hour) return alert.sign === "dead" ? deathText(game, hour) : SIGN_TEXT[alert.sign];
    return homeText(game, hour, run);
  };

  const speed = SPEEDS.findIndex((s) => s.speed === clock.speed);
  const puddle = signsOf(game, hour, run).includes("puddle");
  const badSoil = shownTool === "ph" && soilAt(game, hour) !== "neutru";
  const actions: { icon: HomeIconName; label: string; on: () => void; pressed?: boolean; drag?: boolean }[] = [
    { icon: "water", label: "Udă", on: () => setMenu(menu === "water" ? null : "water"), pressed: menu === "water", drag: true },
    { icon: "move", label: "Mută", on: () => setMenu(menu === "move" ? null : "move"), pressed: menu === "move" },
    { icon: "tools", label: "Trusa", on: () => setMenu(menu === "tools" ? null : "tools"), pressed: menu === "tools" },
  ];
  if (badSoil || menu === "soil") {
    actions.push({ icon: "soil", label: "Alt pământ", on: () => setMenu(menu === "soil" ? null : "soil"), pressed: menu === "soil" });
  }
  if (puddle) actions.push({ icon: "drain", label: "Golește", on: () => care({ at: hour, kind: "drain" }, "Ai golit farfuria. Apa în plus s-a scurs din pământ.") });
  if (crop) actions.push({ icon: "harvest", label: "Culege", on: startPicking });

  const place = placeAt(game, hour);

  if (shelling) return <Shelling game={game} onPlant={() => onReplant(game.generation + 1)} onExit={onExit} />;

  return (
    <SceneShell
      nav={{ stepIndex: 0, stepCount: 0, canOpen: () => false, onOpenStep: () => {}, onExit }}
      badge={steady ? `Ziua ${dayOf(hour)}` : `Ziua ${dayOf(hour)} · ${timeOfDay(hour)}`}
      phase={shownZone ? "lens" : picked ? "pick" : (menu ?? (over ? "over" : "care"))}
      stage={(insets) => (
        <>
          <HomeStage
            game={game}
            hour={hour}
            steady={steady}
            insets={insets}
            label={game.generation > 1 ? `Fasolea ta, a ${game.generation}-a` : "Fasolea ta"}
            status={reading()}
            hand={hand}
            onPour={onPour}
            picking={picked ? { picked, sweep, onPick } : undefined}
          />
          {picked && <Sweep path={sweep} />}
        </>
      )}
      cover={
        shownZone && (
          <>
            <LensCloser onClose={closeLens} />
            <SceneLens key={shownZone} zone={shownZone} views={[{ potId: "A", label: "Planta ta", input: lensInput }]} onClose={closeLens} zoom />
          </>
        )
      }
      tools={
        !over && !shownZone && !picked && (
          <button
            type="button"
            className="scene-tool"
            aria-label="Pipăie pământul"
            aria-pressed={shownTool === "finger"}
            onClick={() => pickTool("finger")}
          >
            <HomeIcon name="finger" />
          </button>
        )
      }
      top={
        <SceneBubble>
          {bubble()}
          {past && !harvest && <strong> Te uiți înapoi. Dacă faci ceva aici, ce a urmat se schimbă.</strong>}
        </SceneBubble>
      }
      bottom={
        shownZone ? (
          <div className="scene-choices scene-zones home-zones" role="group" aria-label="Ce privești la microscop">
            {zones.map((z) => (
              <button key={z} type="button" aria-label={ZONE_LABEL[z]} aria-pressed={z === shownZone} onClick={() => setZone(z)}>
                {ZONE_SHORT[z]}
              </button>
            ))}
          </div>
        ) : picked ? (
          <div className="scene-row">
            <button type="button" className="scene-quiet" onClick={() => setPicked(null)}>
              Las-o așa
            </button>
            <SceneNext label="Culege tot" onClick={pickCrop} />
          </div>
        ) : (
          <>
            {menu === "water" && !over && (
              <div className="scene-control">
                <div className="scene-choices" role="group" aria-label="Câtă apă îi dai">
                  {WATER_CHOICES.map(({ ml, label, said }) => (
                    <button key={ml} type="button" onClick={() => care({ at: hour, kind: "water", ml }, `I-ai dat ${said} de apă.`)}>
                      {label}
                    </button>
                  ))}
                </div>
                <p className="scene-choices-hint">Sau trage stropitoarea deasupra ghiveciului.</p>
              </div>
            )}
            {menu === "tools" && !over && (
              <div className="scene-tray">
                <div className="scene-tray-tools" role="group" aria-label="Instrumente">
                  {METERS.map(({ id, label }) => (
                    <button key={id} type="button" aria-pressed={shownTool === id} onClick={() => pickTool(id)}>
                      <ToolIcon tool={id} size={28} />
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      clock.setPlaying(false);
                      setZone(plant.germination < 1 ? "seed" : "leaf");
                    }}
                  >
                    <ToolIcon tool="microscope" size={28} />
                    Microscop
                  </button>
                </div>
              </div>
            )}
            {menu === "soil" && !over && (
              <SoilChoices
                value={soilAt(game, hour)}
                onChoose={(soil) => soil !== soilAt(game, hour) && care({ at: hour, kind: "soil", soil }, SOIL_TEXT[soil].moved)}
              />
            )}
            {menu === "move" && !over && (
              <HomePlaces
                value={place}
                onChoose={(to) => to !== place && care({ at: hour, kind: "move", place: to }, PLACE_TEXT[to].moved)}
              />
            )}
            {!harvest && (
              <div className="home-time">
                <button
                  type="button"
                  className={`scene-round home-play${waiting && !playing && !over ? " is-waiting" : ""}`}
                  aria-label={playing ? "Oprește timpul" : "Pornește timpul"}
                  disabled={over}
                  onClick={() => (playing ? clock.setPlaying(false) : play())}
                >
                  <SceneIcon name={playing ? "pause" : "play"} />
                </button>
                <input
                  type="range"
                  min={0}
                  max={LAST_HOUR}
                  value={hour}
                  aria-label="Timpul plantei"
                  aria-valuetext={`Ziua ${dayOf(hour)}`}
                  onChange={(e) => drag(Number(e.target.value))}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  onKeyUp={endDrag}
                  onBlur={endDrag}
                />
                <button
                  type="button"
                  className="home-speed"
                  aria-label={`Viteza: ${SPEEDS[speed].said}. Schimbă`}
                  onClick={() => clock.setSpeed(SPEEDS[(speed + 1) % SPEEDS.length].speed)}
                >
                  <span>{speed === 0 ? "viteza" : "o zi în"}</span>
                  {SPEEDS[speed].label}
                </button>
              </div>
            )}
            {over ? (
              <div className="scene-row">
                {harvest && (
                  <button type="button" className="scene-quiet" onClick={() => setGame({ ...game, harvest: undefined })}>
                    Pune-le la loc
                  </button>
                )}
                <SceneNext
                  label={harvest?.dry ? "Desfă păstăile" : "Plantează alt bob"}
                  onClick={() => (harvest?.dry ? setShelling(true) : onReplant(1))}
                />
              </div>
            ) : (
              <div className="scene-tray home-care">
                <div className="scene-tray-tools" role="group" aria-label="Ce faci pentru plantă">
                  {actions.map(({ icon, label, on, pressed, drag }) => (
                    <button key={label} type="button" aria-pressed={pressed} onClick={on} {...(drag && hand.grab("water", on, takeCan))}>
                      <HomeIcon name={icon} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
          )}
          </>
        )
      }
    />
  );
}
