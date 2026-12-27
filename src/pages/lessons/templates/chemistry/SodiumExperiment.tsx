import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { invalidate } from "@react-three/fiber";
import type { Plane } from "three";
import { Vector3 } from "three";
import { rayAt } from "../circuit3d/view";
import SceneBubble from "../garden/lessons/scene/SceneBubble";
import SceneIcon from "../garden/lessons/scene/SceneIcon";
import SceneNext from "../garden/lessons/scene/SceneNext";
import SceneShell from "../garden/lessons/scene/SceneShell";
import AtomScene from "./AtomScene";
import { clampCut, edgeOfCut, thickAt } from "./cutting";
import { BEAKER_PLANE, BOTTLE, JAR, KNIFE_PLANE, KNIFE_REST, KNIFE_UP, LUMP_AT, TILE, TONGS_REST, VIEWS } from "./labLayout";
import type { CarryEvent } from "./carrying";
import LabScene, { type Insets, type Orbit } from "./LabScene";
import { SHOW, SHOW_CUT, STAGES, STAGE_OF, START, step, type Lab, type Phase } from "./labSteps";
import Spot, { SpotPlacer, type Lens, type SpotAt } from "./Spots";
import { BEAKER, CONTACT, WATER_ML, chancesOf, gramsOf, levelOf, momentAt, readingsAt, timelineOf, type Moment, type Setup } from "./sodiumModel";
import Scheme2D from "./Scheme2D";
import { usePanZoom, useWheelZoom } from "./usePanZoom";
import { FIRE_SETUP } from "./fire";
import { useAtomStory, type AtomView, type Tale } from "./useAtomStory";
import Workbench, { KNIFE_STEP, newBench } from "./Workbench";
import "../circuit3d/circuit3d.css";
import "./chemistry.css";

/** „Sodiu și apă”: vezi reacția, apoi faci experimentul cu mâna ta și derulezi reacția la nivel de atomi. */

const REACTION: Record<Moment, string> = {
  hold: "Sodiu și apă.",
  floats: "Sodiul plutește, e mai ușor decât apa. Bulele sunt hidrogen.",
  melted: "Reacția face atâta căldură încât sodiul s-a topit. Hidrogenul îl împinge, iar uneori pocnește.",
  grounded: "Apa e prea puțină: sodiul atinge fundul, nu mai poate fugi și se încinge pe loc.",
  stuck: "S-a lipit de pahar și se încinge pe loc…",
  flame: "Hidrogenul a luat foc. Culoarea galben-portocalie vine de la sodiu.",
  burst: "Explozie! Metalul topit a sărit din pahar. În laborator, totul s-ar opri aici.",
  contained: "Explozie! De data asta aproape toți stropii au căzut înapoi în pahar. A fost doar noroc.",
  shattered: "S-a spart paharul! Cioburi, sodiu topit și sodă caustică peste tot. De asta se lucrează doar cu bucăți mici.",
  spilled: "Sodiul s-a terminat, dar câțiva stropi cu sodă caustică au sărit pe masă. De asta porți ochelari.",
  done: "Sodiul s-a terminat. În apă a rămas sodă caustică, iar indicatorul s-a făcut roz.",
};
/** Momentele în care, în laborator, s-ar opri tot */
const DANGER: Moment[] = ["burst", "contained", "shattered"];

const INDICATOR = <>Fenolftaleina e un indicator: își schimbă culoarea în apă bazică. Acum e incoloră. <strong>Urmărește ce culoare are la sfârșit.</strong></>;
const SAYS: Record<Exclude<Phase, "show" | "react" | "atoms">, ReactNode> = {
  goggles: <>Acum e rândul tău, dar numai aici: <strong>nu încerca niciodată acasă, sodiul arde și explodează.</strong> În laborator, primii sunt ochelarii.</>,
  water: <><strong>Trage de pahar în sus</strong>, ca să pui apă.</>,
  drops: INDICATOR,
  wet: INDICATOR,
  jar: <>Sodiul stă în ulei, ferit de aer și de apă. <strong>Scoate-l din borcan și pune-l pe hârtie.</strong></>,
  cut: <>Hârtia a absorbit uleiul. Mută cuțitul unde vrei să tai, <strong>apoi trage-l în jos.</strong></>,
  carry: <>S-a tăiat ca untul rece: sodiul e un metal foarte moale. Fața lucește ca argintul, dar se mătuiește repede în aer. <strong>Du bucata în pahar.</strong></>,
  burnt: <>Stop! Ai pus mâna pe sodiu. Reacționează și cu umezeala de pe piele: <strong>se încinge și face sodă caustică, care arde.</strong></>,
};
/** Ce spune bula cât lucrezi cu cleștele */
type Carrying = "idle" | "tapped" | "held" | "missed";
const CARRYING = {
  jar: {
    tapped: <>Ține degetul pe clește <strong>și trage-l până la sodiu.</strong></>,
    held: <>L-ai prins. Du-l deasupra hârtiei albe <strong>și ridică degetul.</strong></>,
    missed: <>A căzut pe lângă. <strong>Ia-l din nou cu cleștele.</strong></>,
  },
  carry: {
    tapped: <>Ține degetul pe clește <strong>și trage-l până la bucata tăiată.</strong></>,
    held: <>Du-o deasupra apei <strong>și ridică degetul.</strong></>,
    missed: <>A căzut pe lângă pahar. <strong>Ia-o din nou cu cleștele.</strong></>,
  },
};
/** Cât rămâne un text din reacție, ca să apuci să-l citești */
const READ_MS = 2800;
/** Degetul ar acoperi vârful cleștelui, așa că îl ține puțin mai sus (px) */
const FINGER_LIFT = 46;
const WET = <>Când e destulă, <strong>atinge sticluța cu indicator.</strong></>;

const ADMIRE_MS = 2200;
const ATOM_VIEWS: { id: AtomView; name: string }[] = [{ id: "scheme", name: "Schemă" }, { id: "whole", name: "3D" }];
const TALES: { id: Tale; name: string }[] = [{ id: "calm", name: "Reacția" }, { id: "fire", name: "Focul" }, { id: "burst", name: "Explozia" }];
/** La fel în chemistry.css și scene-lesson.css */
const ON_DESK = "(min-width: 1000px) and (min-height: 600px)";
/** Ce poveste deschide `?atomi=…` */
const TALE_OF: Record<string, Tale> = { foc: "fire", explozie: "burst" };
const NO_INSETS: Insets = { top: 0, bottom: 0 };

const comma = (n: number, digits: number) => n.toFixed(digits).replace(".", ",");
const oddsOf = (p: number) => (p < 0.01 ? "mai puțin de una din 100 de încercări" : p > 0.99 ? "aproape de fiecare dată" : `cam ${Math.round(p * 100)} din 100 de încercări`);

type Point = { x: number; y: number };

/** Pentru verificat: `?atomi` deschide direct atomii, `?atomi=foc` povestea focului, `?atomi=explozie` pe a exploziei. */
function openAt(start: Lab): Lab {
  const atoms = new URLSearchParams(window.location.search).get("atomi");
  if (atoms === null) return start;
  const loud = atoms === "explozie";
  return { ...start, phase: "atoms", out: true, waterMl: SHOW.waterMl, cut: loud ? SHOW_CUT : 0.75, seed: loud ? SHOW.seed : 3 };
}

export default function SodiumExperiment({ onExit, onDone }: {
  onExit: () => void;
  /** Ai făcut experimentul și ai ajuns la atomi */
  onDone?: () => void;
}) {
  const [lab, act] = useReducer(step, START, openAt);
  const { phase, waterMl, cut, seed, entry } = lab;
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [moment, setMoment] = useState<Moment>("hold");
  const [carrying, setCarrying] = useState<Carrying>("idle");
  /** După prima greșeală, cleștele pulsează */
  const [warned, setWarned] = useState(false);
  /** Imediat după tăiat, camera mai rămâne o clipă la fața lucioasă */
  const [admiring, setAdmiring] = useState(false);
  useEffect(() => {
    if (!admiring) return;
    const timer = window.setTimeout(() => setAdmiring(false), ADMIRE_MS);
    return () => clearTimeout(timer);
  }, [admiring]);
  const time = useRef(0);
  const orbit = useRef<Orbit>({ azimuth: 0, elevation: 0 });
  /** Paharul din fereastra mică nu se rotește odată cu atomii */
  const still = useRef<Orbit>({ azimuth: 0, elevation: 0 });
  const bench = useRef(newBench());
  const turn = useRef(bench.current.turn);
  const lens = useRef<Lens | null>(null);
  const elements = useRef(new Map<string, HTMLElement>());
  const slider = useRef<HTMLInputElement>(null);
  const readings = useRef<HTMLParagraphElement>(null);
  const fpsOutput = useRef<HTMLParagraphElement>(null);
  const [showFps] = useState(() => new URLSearchParams(window.location.search).has("fps"));

  const showing = phase === "show";
  const zoomed = phase === "atoms";
  const reacting = showing || phase === "react" || zoomed;
  const [tale, setTale] = useState<Tale>(() => TALE_OF[new URLSearchParams(window.location.search).get("atomi") ?? ""] ?? "calm");
  const mine = useMemo((): Setup => (showing ? SHOW : { edgeMm: edgeOfCut(cut), waterMl, paper: false, seed, entry }), [showing, cut, waterMl, seed, entry]);
  const { ignite, burst } = timelineOf(mine);
  // Dacă al tău nu a luat foc sau nu a explodat, paharul mic arată unul la care s-a întâmplat
  const setup = zoomed && tale === "fire" && ignite === null ? FIRE_SETUP : zoomed && tale === "burst" && burst === null ? SHOW : mine;
  const { end } = timelineOf(setup);
  const over = reacting && !playing && ready;

  /** Textul rămâne destul cât să-l citești; doar pericolul se anunță pe loc. */
  const [shown, setShown] = useState<Moment>("hold");
  const shownAt = useRef(0);
  useEffect(() => {
    if (moment === shown) return;
    const now = !playing || shown === "hold" || DANGER.includes(moment);
    const timer = window.setTimeout(() => {
      shownAt.current = performance.now();
      setShown(moment);
    }, now ? 0 : Math.max(0, READ_MS - (performance.now() - shownAt.current)));
    return () => clearTimeout(timer);
  }, [moment, shown, playing]);

  /* ── Timpul reacției ── */
  /** Scrie timpul în cursor și în măsurători, fără să redeseneze pagina la fiecare cadru. */
  const goTo = useCallback((t: number) => {
    time.current = t;
    if (slider.current) slider.current.value = String(t);
    if (readings.current) {
      const { celsius, ph, hydrogenMl } = readingsAt(setup, t);
      const [warm, acid, gas] = readings.current.querySelectorAll("strong");
      warm.textContent = `${comma(celsius, 1)} °C`;
      acid.textContent = comma(ph, 1);
      gas.textContent = `${Math.round(hydrogenMl)} ml`;
    }
    // Pe pauză scena se redesenează doar la cerere.
    invalidate();
    setMoment(t > 0 ? momentAt(setup, t) : "hold");
  }, [setup]);
  useLayoutEffect(() => {
    if (over) goTo(time.current);
  }, [over, goTo]);
  const onTick = useCallback((dt: number) => {
    const next = Math.min(end, time.current + dt);
    goTo(next);
    if (next >= end) setPlaying(false);
  }, [end, goTo]);
  const started = useRef(phase);
  const atoms = useAtomStory(setup, zoomed, goTo, tale);
  const onReady = useCallback(() => {
    setReady(true);
    setPlaying(started.current !== "atoms");
  }, []);
  // Un pas nou pornește mereu cu reacția la început; `react` pornește singură.
  useLayoutEffect(() => {
    const before = started.current;
    if (before === phase) return;
    started.current = phase;
    orbit.current = { azimuth: 0, elevation: 0 };
    // La atomi timpul e al poveștii; la întoarcere, reacția rămâne la sfârșit.
    if (phase === "atoms") return;
    if (before === "atoms" && phase === "react") {
      goTo(end);
      return;
    }
    // Bucata a căzut deja: reacția pornește din clipa în care atinge apa.
    time.current = phase === "react" ? CONTACT : 0;
    setMoment(phase === "react" ? "floats" : "hold");
    setPlaying(phase === "react");
    setCarrying("idle");
    if (phase === "burnt") setWarned(true);
    setAdmiring(phase === "carry" && bench.current.cut.depth > 0.9);
    if (phase === "carry") bench.current.cut.depth = 0;
    invalidate();
  }, [phase, end, goTo]);

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  /* ── Degetul, tradus în locuri de pe masă ── */
  const pointOn = (plane: Plane, at: Point): Vector3 | null => {
    const now = lens.current;
    const box = elements.current.get("stage")?.getBoundingClientRect();
    if (!now || !box) return null;
    return rayAt({ x: at.x - box.left, y: at.y - box.top }, now.camera, now.size).intersectPlane(plane, new Vector3());
  };
  /** De unde a pornit trasul, ca obiectul să nu sară sub deget */
  const grab = useRef(new Vector3());
  const lift = useRef(0);

  const pour = (ml: number) => act({ type: "pour", ml });
  const water = {
    start: (at: Point) => {
      const p = pointOn(BEAKER_PLANE, at);
      if (p) grab.current.set(0, levelOf(waterMl) - p.y, 0);
    },
    drag: (at: Point) => {
      const p = pointOn(BEAKER_PLANE, at);
      if (p) pour((p.y + grab.current.y - BEAKER.floor) * Math.PI * BEAKER.inner ** 2);
    },
    key: (key: string) => {
      const by = { ArrowUp: 10, ArrowRight: 10, ArrowDown: -10, ArrowLeft: -10 }[key];
      if (by) pour(waterMl + by);
      return Boolean(by);
    },
  };
  const knife = {
    start: (at: Point) => {
      const p = pointOn(KNIFE_PLANE, at);
      const { x, y } = bench.current.knife;
      if (p) grab.current.set(x - p.x, y - p.y, 0);
    },
    drag: (at: Point) => {
      const p = pointOn(KNIFE_PLANE, at);
      if (!p) return;
      bench.current.knife = { x: clampCut(p.x + grab.current.x), y: Math.min(KNIFE_UP, p.y + grab.current.y) };
      invalidate();
    },
    /** O atingere duce cuțitul acolo, fără să taie */
    tap: (at: Point) => {
      const p = pointOn(KNIFE_PLANE, at);
      if (p && bench.current.cut.depth === 0) bench.current.knife = { x: clampCut(p.x - LUMP_AT.x), y: KNIFE_UP };
      invalidate();
    },
    key: (key: string) => {
      const by = { ArrowRight: KNIFE_STEP, ArrowLeft: -KNIFE_STEP }[key] ?? 0;
      const down = key === "Enter" || key === " " || key === "ArrowDown";
      if (!by && !down) return false;
      bench.current.knife = { x: clampCut(bench.current.knife.x + by), y: down ? -0.1 : KNIFE_UP };
      invalidate();
      return true;
    },
  };
  const tongs = {
    press: (at: Point, touch: boolean) => {
      lift.current = touch ? FINGER_LIFT : 0;
      tongs.drag(at);
    },
    drag: (at: Point) => {
      const box = elements.current.get("stage")?.getBoundingClientRect();
      if (box) bench.current.finger = { x: at.x - box.left, y: at.y - box.top, lift: lift.current };
      invalidate();
    },
    release: (moved: boolean) => {
      bench.current.finger = null;
      if (!moved) setCarrying("tapped");
      invalidate();
    },
    /** De la tastatură cleștele face singur drumul */
    key: (key: string) => {
      if (key !== "Enter" && key !== " ") return false;
      bench.current.auto = true;
      invalidate();
      return true;
    },
  };
  const onCarry = useCallback((event: CarryEvent) => {
    if (event === "held" || event === "missed") setCarrying(event);
    if (event === "back") setCarrying("idle");
  }, []);

  /* ── Zonele de atins și etichetele, pentru pasul curent ── */
  const spotsAt = useRef<() => Record<string, SpotAt>>(() => ({}));
  spotsAt.current = () => {
    const { cut: now, sodium } = bench.current;
    const grams = elements.current.get("grams");
    if (grams) grams.textContent = `${comma(gramsOf(edgeOfCut(phase === "cut" ? now.x : cut)), 2)} g`;
    const inJar = Math.hypot(sodium.x - JAR.x, sodium.z - JAR.z) < JAR.radius;
    return {
      goggles: { at: new Vector3(TILE.x, TILE.y + 1.8, TILE.z), width: 7.8, height: 4.4 },
      beaker: { at: new Vector3(0, BEAKER.height / 2, 0), width: 8, height: 10.6 },
      level: { at: new Vector3(-BEAKER.radius, levelOf(waterMl), 0), width: 0, height: 0 },
      bottle: { at: BOTTLE.clone().setY(2.8), width: 3.4, height: 6 },
      sodium: phase === "jar" ? (inJar ? { at: new Vector3(JAR.x, JAR.height / 2, JAR.z), width: 5, height: 7 } : { at: sodium, width: 4, height: 3 }) : { at: sodium, width: 2.4, height: 2.4 },
      tongs: { at: TONGS_REST.at.clone().add(new Vector3(4.6, 0, 0)), width: 10.5, height: 2 },
      knife: phase === "cut" ? { at: new Vector3(LUMP_AT.x + 2, 2, TILE.z), width: 9.6, height: 6.5 } : { at: KNIFE_REST.clone().setZ(KNIFE_REST.z + 2.2), width: 2.4, height: 6 },
      grams: { at: new Vector3(LUMP_AT.x + now.x / 2 - 0.5, LUMP_AT.y + thickAt(now.x) + 0.9, TILE.z), width: 0, height: 0 },
    };
  };
  const readSpots = useCallback(() => spotsAt.current(), []);
  const hold = useCallback((id: string) => (element: HTMLElement | null) => {
    if (element) {
      elements.current.set(id, element);
      invalidate();
    } else elements.current.delete(id);
  }, []);
  // Zonele apar după ce s-a desenat cadrul, deci mai cer unul ca să ajungă la locul lor.
  useEffect(() => invalidate(), [phase, ready]);

  /* ── În timpul reacției, scena se rotește cu degetul, iar o atingere pune pauză ── */
  const look = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const turnDown = (e: PointerEvent) => {
    if (reacting && ready) look.current = { x: e.clientX, y: e.clientY, moved: false };
  };
  const turnMove = (e: PointerEvent) => {
    const l = look.current;
    if (!l) return;
    const [dx, dy] = [e.clientX - l.x, e.clientY - l.y];
    if (!l.moved && Math.hypot(dx, dy) < 8) return;
    look.current = { x: e.clientX, y: e.clientY, moved: true };
    orbit.current.azimuth -= dx * 0.007;
    orbit.current.elevation = Math.min(0.8, Math.max(-0.4, orbit.current.elevation + dy * 0.005));
    invalidate();
  };
  const turnEnd = () => {
    if (look.current && !look.current.moved) {
      if (time.current < end) setPlaying((now) => !now);
    }
    look.current = null;
  };

  /* ── La atomi: tragi ca să muți, apropii cu două degete, cu rotița sau din butoane ── */
  const free = useRef<Insets>(NO_INSETS);
  const stageOf = () => elements.current.get("stage");
  const pan = usePanZoom({
    stage: stageOf,
    insets: free,
    orbit: atoms.scheme ? null : orbit,
    onChange: () => {
      invalidate();
      atoms.paint.current?.();
    },
    onTap: atoms.toggle,
  });
  useWheelZoom(zoomed, stageOf, pan.zoomBy);
  const showAtoms = (view: AtomView) => {
    pan.reset();
    atoms.setView(view);
  };
  const showTale = (next: Tale) => {
    pan.reset();
    setTale(next);
  };
  const { reset: resetPan } = pan;
  useEffect(() => {
    if (zoomed) resetPan();
  }, [zoomed, resetPan]);
  const touch = zoomed ? pan.handlers : { down: turnDown, move: turnMove, up: turnEnd };

  const stage = (insets: Insets) => {
    // Pe telefon, banda cu paharul și butoanele stă sub desen; culcat, pe margini; pe calculator, bula e deasupra și butoanele dedesubt.
    const room = window.innerWidth < 640
      ? { ...insets, bottom: insets.bottom + 112 }
      : window.matchMedia(ON_DESK).matches ? { top: insets.top + 104, bottom: insets.bottom + 60 } : insets;
    free.current = room;
    return (
    <div ref={hold("stage")} className="chem-stage" onPointerDown={touch.down} onPointerMove={touch.move} onPointerUp={touch.up} onPointerCancel={zoomed ? pan.handlers.up : () => (look.current = null)} onContextMenu={(e) => zoomed && e.preventDefault()}>
      {zoomed && (atoms.scheme
        ? <Scheme2D figure={atoms.figure} paint={atoms.paint} lens={pan.at} insets={room} playing={atoms.playing} onTick={atoms.onTick} />
        : <AtomScene key={tale} tale={tale} setup={setup} time={atoms.time} orbit={orbit} lens={pan.at} insets={room} playing={atoms.playing} onTick={atoms.onTick} />)}
      {/* La atomi, paharul rămâne într-o fereastră mică, la aceeași clipă a reacției */}
      <div className={zoomed ? "chem-lab is-small" : "chem-lab"} style={zoomed ? { bottom: insets.bottom + 10 } : undefined} aria-hidden={zoomed}>
      <LabScene
        view={VIEWS[admiring && phase === "carry" ? "cut" : phase === "burnt" && lab.back === "carry" ? "carry" : phase]}
        orbit={zoomed ? still : orbit}
        setup={setup}
        cut={showing ? SHOW_CUT : cut}
        turn={showing ? undefined : turn}
        time={time}
        playing={playing}
        reacting={reacting}
        insets={zoomed ? NO_INSETS : insets}
        fps={showFps ? fpsOutput : undefined}
        onReady={onReady}
        onTick={onTick}
      >
        <group visible={!showing}>
          <Workbench lab={lab} bench={bench} act={act} onCarry={onCarry} />
        </group>
        <SpotPlacer spots={readSpots} elements={elements} lens={lens} />
      </LabScene>
      </div>
      {zoomed && (
        <div className="chem-view" style={{ bottom: insets.bottom + 10 }} onPointerDown={(e) => e.stopPropagation()}>
            <div className="chem-switch is-tales" role="group" aria-label="Ce urmărești">
              {TALES.map(({ id, name }) => (
                <button key={id} type="button" aria-pressed={tale === id} onClick={() => showTale(id)}>{name}</button>
              ))}
            </div>
            <div className="chem-switch" role="group" aria-label="Cum vezi atomii">
              {ATOM_VIEWS.map(({ id, name }) => (
                <button key={id} type="button" aria-pressed={atoms.view === id} onClick={() => showAtoms(id)}>{name}</button>
              ))}
            </div>
          <div className="chem-zoom">
            <button type="button" className="scene-round" aria-label="Tot desenul" hidden={!pan.moved} onClick={pan.reset}><SceneIcon name="all" /></button>
            <button type="button" className="scene-round" aria-label="Apropie" onClick={() => pan.zoomBy(1.4)}>+</button>
            <button type="button" className="scene-round" aria-label="Depărtează" onClick={() => pan.zoomBy(1 / 1.4)}>−</button>
          </div>
        </div>
      )}
      {phase === "goggles" && <Spot ref={hold("goggles")} label="Ochelarii de protecție: pune-i" hinted onTap={() => act({ type: "wear" })} onDrop={() => act({ type: "wear" })} />}
      {phase === "water" && (
        <>
          <Spot
            ref={hold("beaker")}
            label="Apa din pahar"
            slider={{ now: waterMl, min: 0, max: WATER_ML.max, text: `${waterMl} ml` }}
            onStart={water.start}
            onDrag={water.drag}
            onKey={water.key}
          />
          <p ref={hold("level")} className={`chem-tag chem-level${waterMl ? "" : " is-hinted"}`} aria-hidden="true">{waterMl ? `${waterMl} ml` : "apă"} <span>↕</span></p>
          {waterMl > 0 && <Spot ref={hold("bottle")} label="Sticluța cu indicator: pune câteva picături" hinted onTap={() => act({ type: "drip" })} onDrop={() => act({ type: "drip" })} />}
        </>
      )}
      {phase === "jar" && <Spot ref={hold("sodium")} label="Sodiul: ia-l cu mâna" onTap={() => act({ type: "touch" })} onStart={() => act({ type: "touch" })} />}
      {phase === "cut" && (
        <>
          <Spot ref={hold("knife")} label="Cuțitul: săgeți ca să-l muți, Enter ca să tai" onStart={knife.start} onDrag={knife.drag} onTap={knife.tap} onKey={knife.key} />
          <p ref={hold("grams")} className="chem-tag chem-grams" />
        </>
      )}
      {phase === "carry" && (
        <>
          <Spot ref={hold("knife")} label="Cuțitul: taie altă bucată" onTap={() => act({ type: "recut" })} onDrop={() => act({ type: "recut" })} />
          <Spot ref={hold("sodium")} label="Bucata de sodiu: ia-o cu mâna" onTap={() => act({ type: "touch" })} onStart={() => act({ type: "touch" })} />
        </>
      )}
      {(phase === "jar" || phase === "carry") && (
        <Spot ref={hold("tongs")} label="Cleștele: ia sodiul și du-l la locul lui" hinted={(warned || carrying === "tapped") && carrying !== "held"} onPress={tongs.press} onDrag={tongs.drag} onRelease={tongs.release} onKey={tongs.key} />
      )}
    </div>
    );
  };

  const says = zoomed ? atoms.says : reacting
    ? phase === "react" && over && time.current >= end
      ? <>{REACTION[shown]} <strong>Cu {comma(gramsOf(setup.edgeMm), 2)} g de sodiu și {waterMl} ml de apă, aici explodează {oddsOf(chancesOf(setup).burst)}.</strong></>
      : REACTION[shown]
    : (phase === "jar" || phase === "carry") && carrying !== "idle" ? CARRYING[phase][carrying] : phase === "water" && waterMl > 0 ? WET : SAYS[phase as keyof typeof SAYS];

  return createPortal(
    <main className="chem" data-atoms={zoomed} data-danger={phase === "burnt" || (reacting && !zoomed && DANGER.includes(moment))}>
      <h1 className="c3d-hidden">Sodiu și apă</h1>
      <SceneShell
        nav={{ stepIndex: STAGE_OF[phase], stepCount: STAGES, canOpen: () => false, onOpenStep: () => {}, onExit }}
        phase={VIEWS[phase] === VIEWS.show ? phase : String(STAGE_OF[phase])}
        stage={stage}
        top={<SceneBubble>{ready ? says : "Se pregătește laboratorul…"}</SceneBubble>}
        bottom={
          <>
            {phase === "react" && over && (
              <>
                <p ref={readings} className="chem-readings">
                  <span>apa <strong /></span>
                  <span>pH <strong /></span>
                  <span>hidrogen <strong /></span>
                </p>
                <input ref={slider} className="chem-time" type="range" min={0} max={end} step={0.01} defaultValue={time.current} aria-label="Timpul reacției" onInput={(e) => goTo(Number(e.currentTarget.value))} />
                <div className="scene-row">
                  <button type="button" className="scene-quiet" onClick={() => act({ type: "again" })}>Încă o dată</button>
                  <SceneNext
                    label="Vezi atomii"
                    onClick={() => {
                      // Se deschide povestea a ceea ce tocmai s-a întâmplat
                      setTale(burst !== null ? "burst" : ignite !== null ? "fire" : "calm");
                      act({ type: "zoom" });
                      onDone?.();
                    }}
                  />
                </div>
              </>
            )}
            {zoomed && (
              <>
                {atoms.controls}
                <div className="scene-row">
                  <button type="button" className="scene-quiet" onClick={() => act({ type: "back" })}>Înapoi la pahar</button>
                  <SceneNext label="Încă o dată" onClick={() => act({ type: "again" })} />
                </div>
              </>
            )}
            {showing && ready && <SceneNext label="Fac și eu" onClick={() => act({ type: "begin" })} />}
            {phase === "wet" && <SceneNext onClick={() => act({ type: "read" })} />}
            {phase === "burnt" && <SceneNext label="Încerc din nou" onClick={() => act({ type: "retry" })} />}
          </>
        }
      />
      {showFps && <p ref={fpsOutput} className="c3d-fps chem-fps" />}
    </main>,
    document.body,
  );
}
