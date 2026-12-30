import { useEffect, useMemo, useState, type ReactNode } from "react";
import NotesButton from "../../notes/NotesButton";
import BenchFrame from "../bench/BenchFrame";
import Carry from "../bench/Carry";
import Pill from "../bench/Pill";
import ScaleLens from "../bench/ScaleLens";
import Graph from "../bench/measure/Graph";
import LastQuestion from "../bench/measure/LastQuestion";
import LessonSheet from "../bench/measure/LessonSheet";
import LiveTable from "../bench/measure/LiveTable";
import Picks from "../bench/measure/Picks";
import RowBar from "../bench/measure/RowBar";
import { pick, type Tone } from "../bench/measure/pick";
import { isFull, numbersOf, toCheck } from "../bench/measure/table";
import { useMeasures } from "../bench/measure/useMeasures";
import { ro, type Point } from "../bench/stage";
import { useGlide } from "../bench/useGlide";
import {
  COLUMNS, MAX_NEWTONS, PLACES, PLACE_IDS, WEIGHTS, WEIGHT_IDS, bodyOf, knownMass, marsGuesses, rowsOf, tiltOf, weightOf, withMasses,
  type PlaceId, type WeightId,
} from "./weightModel";
import "../../../../styles/lesson-notes.css";
import "./weight.css";

const TITLE = "Masă și greutate";
/** Dinamometrul: câte unități coboară cârligul la 1 N */
const PER_N = 12;
const METER = { x: 40, zero: 72, hook: 158 };
const BEAM = { x: 250, y: 100, arm: 56, pan: 108 };
const BODY = 40;
const SHELF_Y = 466;
/** Înălțimile: toate patru, una peste alta, încap sub brațul balanței */
const SIZES: Record<WeightId, number> = { w50: 22, w100: 25, w200a: 29, w200b: 29 };
const WIDTHS: Record<WeightId, number> = { w50: 32, w100: 38, w200a: 46, w200b: 46 };
const SHELF_X: Record<WeightId | "body", number> = { body: 42, w50: 106, w100: 162, w200a: 220, w200b: 280 };
/** Aparatul se oprește, apoi se deschide căsuța: altfel tastele ar apărea sub deget */
const SETTLE_MS = 750;

type Spot = "shelf" | "pan" | "meter";
const NEXT: Record<Spot, Spot> = { shelf: "pan", pan: "meter", meter: "pan" };
/** Ce crede elevul că se schimbă pe Lună */
const GUESSES = { mass: "Masa", weight: "Greutatea", both: "Amândouă" };
type Guess = keyof typeof GUESSES;
type MarsGuess = keyof ReturnType<typeof marsGuesses>;
/** Cântarul de bucătărie, dus pe Lună */
const KITCHEN = { same: "la fel", less: "mai puțin", more: "mai mult" };

const Tell = ({ children }: { children: ReactNode }) => <div className="measure-foot"><p>{children}</p></div>;
const Next = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <div className="measure-foot"><div className="measure-picks"><button type="button" onClick={onClick}>{children}</button></div></div>
);

/** Același corp pe balanță și pe dinamometru, pe Pământ, pe Lună și pe Marte, în orice ordine: masa rămâne, greutatea nu. */
export default function WeightLesson({ variant, another, onExit, onDone }: {
  variant: number;
  another: () => void;
  onExit: () => void;
  /** A completat corect toate cele trei locuri */
  onDone?: () => void;
}) {
  const bodyGrams = useMemo(() => bodyOf(variant), [variant]);
  const rows = useMemo(() => rowsOf(bodyGrams), [bodyGrams]);
  const measures = useMeasures(COLUMNS, rows);
  const [body, setBody] = useState<Spot>("shelf");
  const [loaded, setLoaded] = useState<WeightId[]>([]);
  /** Locurile în care a văzut balanța dreaptă */
  const [seen, setSeen] = useState<PlaceId[]>([]);
  const [guess, setGuess] = useState<Guess | null>(null);
  const [marsGuess, setMarsGuess] = useState<MarsGuess | null>(null);
  /** A aflat dacă a prezis bine ce se schimbă pe Lună */
  const [told, setTold] = useState(false);
  const [wrote, setWrote] = useState(false);
  const [atSheet, setAtSheet] = useState(false);

  // Coloana din tabel e chiar locul în care ești
  const place = measures.row.id as PlaceId;
  const entries = withMasses(measures.entries, rows, seen);
  const written = entries[place] ?? {};
  const wrong = toCheck(COLUMNS, rows, entries);
  const off = measures.open ? undefined : wrong.find(({ row }) => row.id === place);
  const complete = (id: PlaceId) => Boolean(entries[id]?.mass && entries[id]?.weight) && !wrong.some(({ row }) => row.id === id);
  const done = !measures.open && PLACE_IDS.every(complete);
  const finished = PLACE_IDS.filter(complete).length;
  useEffect(() => {
    if (done) onDone?.();
  }, [done, onDone]);

  const force = body === "meter" ? weightOf(bodyGrams, place) : 0;
  const shown = useGlide(force);
  const grams = loaded.reduce((sum, id) => sum + WEIGHTS[id], 0);
  const level = body === "pan" && grams === bodyGrams;
  const tilt = useGlide(tiltOf(body === "pan" ? bodyGrams : 0, grams), 400);

  const { edit } = measures;
  /** Ce se poate citi acum */
  const ready = body === "meter" ? "weight" : level ? "mass" : null;
  useEffect(() => {
    edit(null);
    if (!ready) return;
    const timer = window.setTimeout(() => {
      if (ready === "mass") setSeen((all) => (all.includes(place) ? all : [...all, place]));
      if (!written[ready] && !(ready === "mass" && knownMass(entries, rows))) edit(ready);
    }, SETTLE_MS);
    return () => window.clearTimeout(timer);
    // Doar când se schimbă aparatul sau locul, nu la fiecare cifră
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, place]);

  /** După două locuri, masa se poate spune fără balanță */
  const without = body !== "pan" && Boolean(written.weight && !written.mass) && PLACE_IDS.every((id) => id === place || complete(id));
  const askNow = without && !off && measures.open !== "weight";
  useEffect(() => {
    if (askNow) edit("mass");
  }, [askNow, edit]);

  const touch = () => setWrote(false);
  const put = (to: Spot) => {
    touch();
    setBody(to);
  };
  const load = (id: WeightId, onPan: boolean) => {
    touch();
    setLoaded((all) => (onPan ? [...all.filter((other) => other !== id), id] : all.filter((other) => other !== id)));
  };
  const travel = (to: PlaceId) => {
    touch();
    measures.work(to);
  };

  /* ── Ce spune și ce e jos ── */

  const bar = (key: string) => {
    const only = pick(measures, [key]);
    return <RowBar measures={{ ...only, accept: () => {
      only.accept();
      setWrote(true);
    } }} />;
  };
  const scene = (): { say: ReactNode; foot: ReactNode; tone?: Tone } => {
    const on = `Pe ${PLACES[place].name}`;
    if (done) return { tone: "good", say: <><strong>Masa e aceeași peste tot.</strong> Greutatea depinde de cât de tare trage locul.</>, foot: <Next onClick={() => setAtSheet(true)}>Completează fișa</Next> };
    if (measures.open === "weight") return { say: <>{on}, <strong>câți newtoni</strong> arată dinamometrul? Citește în lupă.</>, foot: bar("weight") };
    if (off) {
      const lost = off.column.key === "mass" && PLACE_IDS.some((id) => id !== place && complete(id));
      return { tone: "bad", say: <><strong>{off.column.name}:</strong> {lost ? <>pune corpul și aici pe balanță, ca să vezi.</> : off.column.help}</>, foot: bar(off.column.key) };
    }
    if (without) {
      const between = place === "mars" && marsGuess && (marsGuess === "between" ? <>Ai prezis bine! </> : <>Are {written.weight} N. </>);
      return { tone: marsGuess === "between" && place === "mars" ? "good" : undefined, say: <>{between}Acum <strong>fără balanță:</strong> ce masă are corpul pe {PLACES[place].name}?</>, foot: bar("mass") };
    }
    if (measures.open === "mass") return { say: <>Balanța stă dreaptă. <strong>Câte grame</strong> ai pus pe celălalt taler?</>, foot: bar("mass") };

    if (complete(place)) {
      if (guess && !told && complete("earth") && complete("moon")) {
        return {
          tone: guess === "weight" ? "good" : "note",
          say: guess === "weight" ? <>Ai prezis bine: <strong>doar greutatea</strong> s-a schimbat!</> : <>Ai prezis altceva, dar balanța stă la fel: <strong>doar greutatea</strong> s-a schimbat.</>,
          foot: <Next onClick={() => setTold(true)}>Mai departe</Next>,
        };
      }
      const next = PLACE_IDS.find((id) => !complete(id))!;
      if (next === "moon" && !guess && !entries.moon) {
        return {
          say: <>Ducem corpul pe Lună, cu tot cu aparate. <strong>Ce se schimbă?</strong></>,
          foot: <Picks label="Ce se schimbă pe Lună?" options={Object.entries(GUESSES).map(([id, text]) => ({ id: id as Guess, text }))} onPick={(id) => {
            setGuess(id);
            travel("moon");
          }} />,
        };
      }
      if (next === "mars" && !marsGuess && !entries.mars) {
        return {
          say: <>Marte trage mai tare ca Luna, dar mai slab ca Pământul. <strong>Ce greutate are?</strong></>,
          foot: <Picks label="Ce greutate va avea pe Marte?" options={Object.entries(marsGuesses(bodyGrams)).map(([id, n]) => ({ id: id as MarsGuess, text: `${ro(n, 1)} N` }))} onPick={(id) => {
            setMarsGuess(id);
            // Prezicerea e în newtoni, deci corpul ajunge agățat de dinamometru
            setBody("meter");
            travel("mars");
          }} />,
        };
      }
      return { tone: wrote ? "good" : undefined, say: <>{on} ai terminat. Acum măsoară pe {PLACES[next].name}.</>, foot: <Next onClick={() => travel(next)}>Mergi pe {PLACES[next].name}</Next> };
    }

    const drag = <Tell>Trage-l acolo sau atinge-l.</Tell>;
    if (body === "pan" && !level) {
      return {
        say: grams === 0 ? <>Pune mase pe celălalt taler, <strong>până stă dreaptă.</strong></>
          : grams < bodyGrams ? <>Talerul cu corpul e mai jos. <strong>Mai pune o masă.</strong></>
          : <>Acum e prea mult. <strong>Ia o masă</strong> sau pune una mai mică.</>,
        foot: <Tell>Masele sunt pe raft.</Tell>,
      };
    }
    if (written.weight) {
      const earth = place !== "earth" && complete("earth") && entries.earth.weight;
      return { tone: wrote ? "good" : undefined, say: earth ? <>Doar {written.weight} N, față de {earth} N pe Pământ! <strong>Dar pe balanță?</strong></> : <strong>Acum pune corpul pe balanță.</strong>, foot: drag };
    }
    if (written.mass) {
      const again = seen.includes(place) && !measures.entries[place]?.mass;
      return { tone: again || wrote ? "good" : undefined, say: again ? <>Balanța stă dreaptă și aici: tot {written.mass} g. <strong>Dar pe dinamometru?</strong></> : <strong>Acum agață corpul de dinamometru.</strong>, foot: drag };
    }
    if (level) return { say: <>Balanța stă dreaptă!</>, foot: drag };
    // Întrebarea lecției apare o dată, la început; apoi bula întreabă doar ce e de făcut acum
    if (place === "earth" && !entries.moon && !entries.mars) return { say: <>Ce se schimbă <strong>pe Lună?</strong> Măsoară corpul întâi aici, pe Pământ.</>, foot: <Tell>Pune-l pe balanță sau pe dinamometru.</Tell> };
    return { say: <>{on}: pune corpul <strong>pe balanță</strong> sau <strong>pe dinamometru.</strong></>, foot: drag };
  };
  const { say, foot, tone } = scene();

  /* ── Desenul ── */

  const angle = tilt * 0.17;
  const endOf = (side: -1 | 1): Point => ({ x: BEAM.x + side * BEAM.arm * Math.cos(angle), y: BEAM.y + side * BEAM.arm * Math.sin(angle) });
  const panY = (side: -1 | 1) => endOf(side).y + BEAM.pan;
  const hookY = METER.hook + shown * PER_N;
  const bodyY = hookY + 15 + BODY / 2;
  const arrow = shown * 5;
  const bodyAt = (): Point => {
    if (body === "meter") return { x: METER.x, y: bodyY };
    if (body === "pan") return { x: endOf(-1).x, y: panY(-1) - BODY / 2 };
    return { x: SHELF_X.body, y: SHELF_Y - BODY / 2 };
  };
  const weightAt = (id: WeightId): Point => {
    if (!loaded.includes(id)) return { x: SHELF_X[id], y: SHELF_Y - SIZES[id] / 2 };
    // Una peste alta, cea mai mare jos
    const below = loaded.filter((other) => WEIGHT_IDS.indexOf(other) > WEIGHT_IDS.indexOf(id)).reduce((sum, other) => sum + SIZES[other], 0);
    return { x: endOf(1).x, y: panY(1) - below - SIZES[id] / 2 };
  };
  const points = PLACE_IDS.flatMap((id) => {
    const { mass, weight } = numbersOf(entries[id]);
    return mass === undefined || weight === undefined ? [] : [{ id: PLACES[id].name, x: mass, y: weight }];
  });

  return (
    <BenchFrame
      onExit={onExit}
      color={PLACES[place].sky}
      tone={tone}
      say={say}
      head={(
        <>
          <strong className="bench-question">{TITLE}</strong>
          <NotesButton className="scene-round" stepIndex={finished} stepCount={PLACE_IDS.length} hints />
          <button type="button" className="bench-button" onClick={() => setAtSheet(true)}>Fișa</button>
        </>
      )}
      foot={foot}
      sheet={atSheet && (
        <LessonSheet
          title={TITLE}
          variant={variant}
          onAnother={another}
          measures={{ ...measures, entries, full: isFull(COLUMNS, rows, entries) }}
          predicted={guess && <>Pe Lună se schimbă: {GUESSES[guess].toLowerCase()}.</>}
          graph={points.length > 0 && <Graph x={{ name: "Masa (g)", atLeast: 600 }} y={{ name: "Greutatea (N)", atLeast: 5 }} points={points} label="Greutatea după masă, în locurile măsurate" />}
          ask="Ce a rămas la fel și ce s-a schimbat? De ce?"
          last={done && (
            <LastQuestion
              label="Pe Lună, cântarul arată"
              options={KITCHEN}
              right="less"
              good={`Corect! Pe Lună corpul apasă mai slab: cântarul ar arăta cam ${ro(bodyGrams * PLACES.moon.pull / PLACES.earth.pull, 0)} g, deși masa e tot ${bodyGrams} g.`}
              again={(picked) => <><strong>Nu arată {KITCHEN[picked]}.</strong> Cântarul simte cât de tare apasă corpul, ca dinamometrul. Uită-te la greutatea de pe Lună: {entries.moon.weight} N, față de {entries.earth.weight} N.</>}
            >
              Un cântar de bucătărie nu are al doilea taler: simte cât de tare apasă corpul pe el. Pe Pământ arată {bodyGrams} g. Ce arată pe Lună?
            </LastQuestion>
          )}
          note="Aici e un model: Pământul trage de fiecare kilogram cu 10 N (rotunjit), Luna cu 1,6 N și Marte cu 3,7 N. Aparatele nu greșesc niciodată."
          onRow={(id) => {
            travel(id as PlaceId);
            setAtSheet(false);
          }}
          onClose={() => setAtSheet(false)}
        />
      )}
    >
      {(stage) => (
        <>
          <svg className="bench-art" aria-hidden="true">
            <rect x="0" y={SHELF_Y} width="340" height="8" rx="3" fill="#a9774a" />
            {/* Dinamometrul: tija iese cu cât se întinde resortul */}
            <path d={`M${METER.x} ${METER.zero}V${hookY}m0 0c11 4 7 16 -2 13`} fill="none" stroke="#3b4654" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx={METER.x} cy="54" r="6" fill="none" stroke="#3b4654" strokeWidth="3" />
            <rect x={METER.x - 27} y="60" width="54" height="90" rx="8" fill="#fff" stroke="#3b4654" strokeWidth="2" />
            {Array.from({ length: MAX_NEWTONS * 2 + 1 }, (_, i) => (
              <path key={i} d={`M${METER.x - 26} ${METER.zero + (i * PER_N) / 2}h${i % 2 === 0 ? 18 : 10}`} className={`bench-tick${i % 2 === 0 ? " is-main" : ""}`} />
            ))}
            {Array.from({ length: MAX_NEWTONS + 1 }, (_, n) => <text key={n} x={METER.x + 5} y={METER.zero + n * PER_N} dy="0.35em" className="bench-scale-number">{n}</text>)}
            <text x={METER.x + 20} y={METER.zero} dy="0.35em" className="bench-text is-small">N</text>
            <path d={`M${METER.x - 27} ${METER.zero + shown * PER_N}h30`} className="bench-needle" />
            {/* Balanța cu brațe */}
            <path d={`M${BEAM.x} ${BEAM.y}V248M${BEAM.x - 34} 250h68`} stroke="#566375" strokeWidth="6" strokeLinecap="round" />
            <path d={`M${endOf(-1).x} ${endOf(-1).y}L${endOf(1).x} ${endOf(1).y}`} stroke="#2f3947" strokeWidth="6" strokeLinecap="round" />
            {([-1, 1] as const).map((side) => {
              const { x, y } = endOf(side);
              return (
                <g key={side} transform={`translate(${x} ${y})`}>
                  <path d={`M0 0L-28 ${BEAM.pan}M0 0L28 ${BEAM.pan}`} stroke="#566375" strokeWidth="1.5" />
                  <path d={`M-32 ${BEAM.pan}h64q-6 9 -32 9t-32 -9Z`} fill="#d9a441" stroke="#7a5310" />
                </g>
              );
            })}
            <circle cx={BEAM.x} cy={BEAM.y} r="6" fill="#d9a441" />
            {level && <Pill x={BEAM.x} y={BEAM.y - 24} width={104} text="mase egale" />}
            <path d={`M${METER.x + 27} ${METER.zero + shown * PER_N}L80 112`} stroke="#fff" strokeWidth="2" />
            <ScaleLens at={{ x: 122, y: 112 }} r={44} value={shown} max={MAX_NEWTONS} minor={0.1} perLabel={5} gap={12} />
          </svg>
          <div className="bench-choice weight-places" role="group" aria-label="Alege locul">
            {PLACE_IDS.map((id) => (
              <button key={id} type="button" aria-pressed={id === place} onClick={() => id !== place && travel(id)}>{PLACES[id].name}</button>
            ))}
          </div>
          <LiveTable
            className="weight-table"
            label="Tabelul tău: masa și greutatea corpului, în fiecare loc"
            corner="Pe…"
            rows={[["mass", "Masa, g"], ["weight", "Greutatea, N"]]}
            columns={PLACE_IDS.map((id) => ({
              id,
              head: PLACES[id].name,
              cells: entries[id] ?? {},
              open: id === place ? measures.open : null,
              off: measures.open ? undefined : wrong.find(({ row }) => row.id === id)?.column.key,
            }))}
          />
          <Carry stage={stage} label="Corpul" at={bodyAt()} onTap={() => put(NEXT[body])} onDrop={({ x, y }) => put(y > 290 ? "shelf" : x < 145 ? "meter" : "pan")}>
            <rect x={-BODY / 2} y={-BODY / 2} width={BODY} height={BODY} rx="8" fill="#4f7d5c" stroke="#23402c" strokeWidth="1.5" />
            <text dy="0.35em" className="bench-text is-small" style={{ fill: "#fff" }}>corp</text>
          </Carry>
          {WEIGHT_IDS.map((id) => (
            <Carry key={id} stage={stage} label={`Masa de ${WEIGHTS[id]} g${id === "w200b" ? ", a doua" : ""}`} at={weightAt(id)} width={50} height={loaded.includes(id) ? SIZES[id] : 46} pressed={loaded.includes(id)} onTap={() => load(id, !loaded.includes(id))} onDrop={({ x, y }) => load(id, y < 290 && x > 145)}>
              <rect x={-WIDTHS[id] / 2} y={-SIZES[id] / 2} width={WIDTHS[id]} height={SIZES[id]} rx="4" fill="#e2b557" stroke="#7a5310" strokeWidth="1.5" />
              <text dy="0.35em" className="bench-text is-small">{WEIGHTS[id]}</text>
            </Carry>
          ))}
          {/* Greutatea, ca săgeată: cu cât trage locul mai tare, cu atât e mai lungă */}
          {body === "meter" && (
            <svg className="bench-art" aria-hidden="true">
              <path d={`M72 ${bodyY}v${arrow}m-5 -${Math.min(5, arrow)}l5 ${Math.min(5, arrow)}l5 -${Math.min(5, arrow)}`} className="weight-arrow" />
              <Pill x={118} y={bodyY + arrow / 2} width={70} text="greutate" />
            </svg>
          )}
        </>
      )}
    </BenchFrame>
  );
}
