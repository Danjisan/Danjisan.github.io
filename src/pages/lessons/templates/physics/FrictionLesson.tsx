import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import NotesButton from "../../notes/NotesButton";
import BenchFrame from "../bench/BenchFrame";
import Carry from "../bench/Carry";
import Pill from "../bench/Pill";
import { lensMarks } from "../bench/lensMarks";
import LastQuestion from "../bench/measure/LastQuestion";
import LessonSheet from "../bench/measure/LessonSheet";
import LiveTable from "../bench/measure/LiveTable";
import Picks from "../bench/measure/Picks";
import RowBar from "../bench/measure/RowBar";
import type { Tone } from "../bench/measure/pick";
import { isFull, toCheck, type Entries } from "../bench/measure/table";
import { useMeasures } from "../bench/measure/useMeasures";
import type { Point, Stage } from "../bench/stage";
import { useDrag, type DragPoint } from "../mechanics/useDrag";
import { usePull } from "./usePull";
import {
  BASE, COLUMNS, MAX_NEWTONS, RUNS, RUN_IDS, SHEET_COLUMNS, SURFACES, SURFACE_IDS, changedIn, changesTo, frictionOf, headOf, pressOf, rowsOf, runOf, taskOf,
  type RunId, type Setup,
} from "./frictionModel";
import "../../../../styles/lesson-notes.css";
import "./friction.css";

const TITLE = "Frecarea";
/** Câte unități iese tija la 1 N */
const PER_N = 11;
const TRACK_Y = 214;
/** Marginea din dreapta a corpului, înainte să alunece */
const START_X = 100;
const LONG = 70;
const SHORT = 38;
const CASE = { gap: 9, width: 90, zero: 12, height: 32 };
const LENS = { x: 262, y: 102, r: 50, gap: 13 };
/** Cât trebuie să alunece ca să se vadă că alunecă, și cât alunecă cel mult */
const SLID = 14;
const SLIDE_MAX = 58;
const SHELF_Y = 452;
const MASS = { width: 40, height: 26, shelf: 70 };
const SETTLE_MS = 450;

/** Ce crede elevul că nu contează */
const GUESSES = { surface: "Suprafața", weight: "Greutatea", face: "Mărimea feței" };
type Guess = keyof typeof GUESSES;
const WINTER = { more: "mărește frecarea", less: "micșorează frecarea", none: "nu o schimbă" };

const Tell = ({ children }: { children: ReactNode }) => <div className="measure-foot"><p>{children}</p></div>;
const Next = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <div className="measure-foot"><div className="measure-picks"><button type="button" onClick={onClick}>{children}</button></div></div>
);

/** Un lucru care se trage doar la stânga și la dreapta: inelul sau corpul */
function Slider({ stage, label, at, size, value, onSlide, onRelease, onTap, children }: {
  stage: Stage;
  label: string;
  at: Point;
  size: { width: number; height: number };
  /** Unde e acum, pe direcția trasului */
  value: number;
  onSlide: (to: number) => void;
  onRelease: () => void;
  onTap: () => void;
  children?: ReactNode;
}) {
  const grip = useRef(0);
  const xOf = ({ x, y }: DragPoint) => stage.toStage({ x, y }).x;
  const drag = useDrag({
    onTap,
    onStart: (point) => {
      grip.current = value - xOf(point);
    },
    onMove: (point) => onSlide(xOf(point) + grip.current),
    onEnd: onRelease,
  });
  return (
    <button type="button" className="friction-grab" aria-label={label} style={{ ...size, transform: `translate(${at.x - size.width / 2}px, ${at.y - size.height / 2}px)` }} {...drag}>
      {children}
    </button>
  );
}

/** Tragi același corp de fiecare dată cu un singur lucru schimbat: suprafața, greutatea, apoi fața pe care stă. */
export default function FrictionLesson({ variant, another, onExit, onDone }: {
  variant: number;
  another: () => void;
  onExit: () => void;
  /** A măsurat corect toate cele cinci situații */
  onDone?: () => void;
}) {
  const task = useMemo(() => taskOf(variant), [variant]);
  const rows = useMemo(() => rowsOf(task), [task]);
  const measures = useMeasures(COLUMNS, rows);
  const { edit } = measures;
  const [setup, setSetup] = useState<Setup>(BASE);
  const [guess, setGuess] = useState<Guess | null>(null);
  /** Ultima măsurătoare scrisă corect: bula spune ce s-a aflat din ea */
  const [wrote, setWrote] = useState<RunId | null>(null);
  const [atSheet, setAtSheet] = useState(false);

  const here = runOf(setup);
  const friction = frictionOf(task, setup);
  const limit = friction * PER_N;
  const { slide, stretch, from, moving, pullTo, pushTo, release, reset, run } = usePull(limit, SLIDE_MAX);
  const force = stretch / PER_N;
  /** Alunecă chiar acum, tras de dinamometru */
  const slid = slide - from >= SLID && stretch >= limit - 0.01;
  const text = (id: RunId) => measures.entries[id]?.friction;
  const wrong = toCheck(COLUMNS, rows, measures.entries);
  const off = measures.open ? undefined : wrong.find(({ row }) => row.id === here);
  const complete = (id: RunId) => Boolean(text(id)) && !(measures.open && id === here) && !wrong.some(({ row }) => row.id === id);
  const next = RUN_IDS.find((id) => !complete(id));
  const done = !next;
  useEffect(() => {
    if (done) onDone?.();
  }, [done, onDone]);

  /* Tastele se deschid după ce corpul a alunecat și s-a oprit */
  const readable = slid && !moving && here && !text(here) ? here : null;
  useEffect(() => {
    if (!readable) return;
    const timer = window.setTimeout(() => edit("friction"), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [readable, edit]);

  const change = (part: Partial<Setup>) => {
    const to = { ...setup, ...part };
    reset();
    setSetup(to);
    const id = runOf(to);
    if (id) measures.work(id);
    else edit(null);
  };

  /* ── Ce spune și ce e jos ── */

  /** Ce s-a aflat din ultima măsurătoare */
  const learned = (id: RunId): ReactNode => ({
    wood: <>Lemnul ține corpul cu {text("wood")} N. </>,
    ice: <>Gheața ține mult mai slab! </>,
    rubber: <>Cauciucul ține cel mai tare! </>,
    heavy: <>Frecare dublă! </>,
    turned: <>Tot {text("turned")} N, ca pe fața mare! </>,
  })[id];
  /** Ce s-a schimbat pe masă, înainte să tragă */
  const now: Record<RunId, string> = {
    wood: "Corpul e pe lemn.",
    ice: "Acum corpul e pe gheață.",
    rubber: "Acum corpul e pe cauciuc.",
    heavy: `Acum apasă dublu, cu ${task.weight * 2} N.`,
    turned: "Acum stă pe fața mică. Îl ține mai slab?",
  };
  const scene = (): { say: ReactNode; foot: ReactNode; tone?: Tone } => {
    if (done) {
      return {
        tone: guess === "face" || !guess ? "good" : "note",
        say: guess === "face" ? <><strong>Ai prezis bine!</strong> Mărimea feței nu schimbă frecarea.</> : <>Surpriză: <strong>mărimea feței</strong> nu schimbă frecarea. Celelalte două, da.</>,
        foot: <Next onClick={() => setAtSheet(true)}>Completează fișa</Next>,
      };
    }
    if (here && measures.open) return { say: <>Corpul alunecă. <strong>Câți newtoni</strong> arată dinamometrul?</>, foot: <RowBar measures={{ ...measures, accept: () => {
      measures.accept();
      setWrote(here);
    } }} /> };
    if (off) return { tone: "bad", say: <><strong>{off.column.name}:</strong> {off.column.help}</>, foot: <RowBar measures={measures} /> };
    if (moving && !slid && stretch > 6) return { say: <>Resortul se întinde, dar corpul stă: <strong>frecarea îl ține.</strong></>, foot: <Tell>Trage mai departe.</Tell> };
    if (!here) {
      const back = <Next onClick={() => change(BASE)}>Înapoi la lemn</Next>;
      return slid ? { tone: "note", say: <>Ai schimbat {changedIn(setup)}. <strong>Care a contat?</strong> Nu știi, deci nu intră în tabel.</>, foot: back }
        : { say: <>Ai schimbat {changedIn(setup)}. Poți trage, dar <strong>nu intră în tabel.</strong></>, foot: back };
    }
    if (!text(here)) {
      if (!slid && slide > SLIDE_MAX - SLID) return { say: <>Nu mai e loc. <strong>Trage corpul înapoi,</strong> apoi trage iar de inel.</>, foot: <Tell>Poți face asta de câte ori vrei.</Tell> };
      if (moving || slid) return { say: <>Corpul alunecă! Uită-te în lupă.</>, foot: <Tell>Dinamometrul arată cât de tare îl ține frecarea.</Tell> };
      if (stretch > 0) return { say: <>Corpul nu s-a mișcat: <strong>frecarea îl ține.</strong> Trage mai tare.</>, foot: <Tell>Trage de inel spre dreapta sau atinge-l.</Tell> };
      return {
        say: here === "wood" && !wrote ? <>Cât de tare ține lemnul corpul pe loc? <strong>Trage de inel</strong> și află.</> : <>{now[here]} <strong>Trage de inel.</strong></>,
        foot: <Tell>Trage de inel spre dreapta sau atinge-l.</Tell>,
      };
    }
    if (!guess && here === "wood" && next === "ice") {
      return {
        tone: wrote ? "good" : undefined,
        say: <>{learned("wood")}Ce crezi că <strong>nu</strong> schimbă frecarea?</>,
        foot: <Picks label="Ce nu schimbă frecarea?" options={Object.entries(GUESSES).map(([id, label]) => ({ id: id as Guess, text: label }))} onPick={(id) => {
          setGuess(id);
          setWrote(null);
        }} />,
      };
    }
    const steps = changesTo(setup, next).join(" și ");
    return { tone: wrote === here ? "good" : undefined, say: <>{wrote === here ? <>{learned(here)}Acum </> : <>Acum </>}<strong>{steps}.</strong></>, foot: <Tell>Schimbă doar atât, apoi trage din nou.</Tell> };
  };
  const { say, foot, tone } = scene();

  const entries: Entries = Object.fromEntries(RUN_IDS.filter((id) => text(id)).map((id) => [id, { press: String(pressOf(task, RUNS[id])), friction: text(id)! }]));

  /* ── Desenul ── */

  const clip = useId();
  const surface = SURFACES[setup.surface];
  const [wide, tall] = setup.turned ? [SHORT, LONG] : [LONG, SHORT];
  const right = START_X + slide;
  const middle = right - wide / 2;
  const lineY = TRACK_Y - 20;
  const caseX = right + CASE.gap;
  const needleX = caseX + CASE.zero + force * PER_N;
  const ringX = caseX + CASE.width + 24 + force * PER_N;
  const arrow = force * 9;

  return (
    <BenchFrame
      onExit={onExit}
      color="#e6e0d6"
      tone={tone}
      say={say}
      head={(
        <>
          <strong className="bench-question">{TITLE}</strong>
          <NotesButton className="scene-round" stepIndex={RUN_IDS.filter(complete).length} stepCount={RUN_IDS.length} hints />
          <button type="button" className="bench-button" onClick={() => setAtSheet(true)}>Fișa</button>
        </>
      )}
      foot={foot}
      sheet={atSheet && (
        <LessonSheet
          title={TITLE}
          variant={variant}
          onAnother={another}
          measures={{ ...measures, columns: SHEET_COLUMNS, entries, full: isFull(SHEET_COLUMNS, rows, entries) }}
          predicted={guess && <>Nu schimbă frecarea: {GUESSES[guess].toLowerCase()}.</>}
          ask="Ce schimbă frecarea și ce nu? De unde știi?"
          last={done && (
            <LastQuestion
              label="Nisipul"
              options={WINTER}
              right="more"
              good="Corect! Nisipul schimbă suprafața: roțile și tălpile nu mai alunecă așa ușor."
              again={() => <><strong>Nu chiar.</strong> Uită-te în tabel cât de slab ține gheața. Ca să nu mai aluneci, ai nevoie de o frecare mai mare sau mai mică?</>}
            >
              Iarna se presară nisip pe gheață, ca oamenii și mașinile să nu alunece. Ce face nisipul?
            </LastQuestion>
          )}
          note="Aici e un model: corpul alunecă lin, iar frecarea rămâne aceeași cât alunecă. În realitate, la pornire ține puțin mai tare, iar un corp foarte moale sau ascuțit se poartă altfel."
          onRow={(id) => {
            change(RUNS[id as RunId]);
            setWrote(null);
            setAtSheet(false);
          }}
          onClose={() => setAtSheet(false)}
        />
      )}
    >
      {(stage) => (
        <>
          <svg className="bench-art" aria-hidden="true">
            <rect x="0" y={TRACK_Y} width="340" height="16" rx="3" fill={surface.side} />
            <rect x="0" y={TRACK_Y} width="340" height="5" rx="2" fill={surface.top} />
            <rect x="0" y={SHELF_Y} width="150" height="8" rx="3" fill="#a9774a" />
            {/* Corpul */}
            <g transform={`translate(${right} ${TRACK_Y})`}>
              <g className="friction-body" style={{ transform: `translate(${-wide / 2}px, ${-tall / 2}px) rotate(${setup.turned ? 90 : 0}deg)` }}>
                <rect x={-LONG / 2} y={-SHORT / 2} width={LONG} height={SHORT} rx="4" fill="#4f7d5c" stroke="#23402c" strokeWidth="1.5" />
              </g>
            </g>
            {/* Fața pe care stă */}
            <path d={`M${right - wide + 2} ${TRACK_Y - 1.5}h${wide - 4}`} stroke="#ffcc3d" strokeWidth="5" strokeLinecap="round" />
            <text x={middle} y={TRACK_Y - tall / 2} dy="0.35em" className="bench-text" style={{ fill: "#fff" }}>{task.weight} N</text>
            {/* Dinamometrul: cutia e legată de corp, tija iese cu cât se întinde resortul */}
            <path d={`M${right} ${lineY}h${CASE.gap}M${needleX} ${lineY}H${ringX - 13}`} stroke="#3b4654" strokeWidth="3" />
            <rect x={caseX} y={lineY - CASE.height / 2} width={CASE.width} height={CASE.height} rx="7" fill="#fff" stroke="#3b4654" strokeWidth="2" />
            {Array.from({ length: MAX_NEWTONS + 1 }, (_, n) => (
              <g key={n}>
                <path d={`M${caseX + CASE.zero + n * PER_N} ${lineY - 15}v${n % 2 === 0 ? 11 : 8}`} className={`bench-tick${n % 2 === 0 ? " is-main" : ""}`} />
                {n % 2 === 0 && <text x={caseX + CASE.zero + n * PER_N} y={lineY + 7} dy="0.35em" className="bench-text is-small">{n}</text>}
              </g>
            ))}
            <path d={`M${needleX} ${lineY - 15}v20`} className="bench-needle" />
            <path d={`M${needleX} ${lineY - 16}L${LENS.x} ${LENS.y}`} stroke="#fff" strokeWidth="2" />
            <g transform={`translate(${LENS.x} ${LENS.y})`}>
              <clipPath id={clip}><circle r={LENS.r} /></clipPath>
              <g clipPath={`url(#${clip})`}>
                <circle r={LENS.r} fill="#fff" />
                {lensMarks({ value: force, max: MAX_NEWTONS, minor: 0.1, perLabel: 5, gap: LENS.gap, reach: LENS.r }).map(({ index, offset, label }) => (
                  <g key={index} transform={`translate(${offset} 0)`}>
                    <path d={`M0 ${-LENS.r}v${label ? 58 : 36}`} className={label ? "bench-tick is-main" : "bench-tick"} />
                    {label && <text y="20" dy="0.35em" className="bench-lens-number" style={{ textAnchor: "middle" }}>{label}</text>}
                  </g>
                ))}
                <path d={`M0 ${-LENS.r}v52`} className="bench-needle" />
              </g>
              <circle r={LENS.r} className="bench-lens-rim" />
            </g>
            {/* Frecarea trage înapoi, exact cât tragi tu */}
            {force > 0.04 && (
              <>
                <path d={`M${middle} ${TRACK_Y + 26}h${-arrow}m${Math.min(6, arrow)} -6l${-Math.min(6, arrow)} 6l${Math.min(6, arrow)} 6`} className="friction-arrow" />
                <Pill x={middle + 42} y={TRACK_Y + 26} width={66} text="frecare" />
              </>
            )}
          </svg>
          <div className="bench-choice friction-surfaces" role="group" aria-label="Alege suprafața">
            {SURFACE_IDS.map((id) => (
              <button key={id} type="button" aria-pressed={id === setup.surface} onClick={() => id !== setup.surface && change({ surface: id })}>{SURFACES[id].name}</button>
            ))}
          </div>
          <LiveTable
            className="friction-table"
            label="Tabelul tău: cu cât apasă corpul și cât e frecarea, în newtoni"
            corner="Corpul"
            rows={[["press", "Apasă, N"], ["friction", "Frecarea, N"]]}
            columns={RUN_IDS.map((id) => ({
              id,
              head: headOf(task, id),
              cells: { press: String(pressOf(task, RUNS[id])), friction: text(id) },
              here: id === here,
              open: id === here ? measures.open : null,
              off: measures.open ? undefined : wrong.find(({ row }) => row.id === id)?.column.key,
            }))}
          />
          <Carry
            stage={stage}
            label={`Greutatea de ${task.weight} N`}
            width={50}
            height={46}
            at={setup.heavy ? { x: middle, y: TRACK_Y - tall - MASS.height / 2 } : { x: MASS.shelf, y: SHELF_Y - MASS.height / 2 }}
            pressed={setup.heavy}
            onTap={() => change({ heavy: !setup.heavy })}
            onDrop={({ y }) => y < 290 !== setup.heavy && change({ heavy: y < 290 })}
          >
            <rect x={-MASS.width / 2} y={-MASS.height / 2 + 1} width={MASS.width} height={MASS.height - 2} rx="4" fill="#e2b557" stroke="#7a5310" strokeWidth="1.5" />
            <text dy="0.35em" className="bench-text is-small">{task.weight} N</text>
          </Carry>
          <button type="button" className="bench-button friction-turn" onClick={() => change({ turned: !setup.turned })}>{setup.turned ? "Pune pe fața mare" : "Pune pe fața mică"}</button>
          <Slider stage={stage} label="Trage corpul înapoi" at={{ x: middle, y: TRACK_Y - tall / 2 }} size={{ width: Math.max(wide, 50), height: tall }} value={slide} onSlide={(to) => {
            edit(null);
            pushTo(to);
          }} onRelease={release} onTap={() => {
            edit(null);
            reset();
          }} />
          <Slider stage={stage} label="Trage dinamometrul" at={{ x: ringX, y: lineY }} size={{ width: 56, height: 56 }} value={slide + stretch} onSlide={(to) => {
            edit(null);
            pullTo(to);
          }} onRelease={release} onTap={() => {
            edit(null);
            run();
          }}>
            <svg width="56" height="56" viewBox="-28 -28 56 56" aria-hidden="true">
              <circle r="13" fill="#ffcc3d" stroke="#1d1730" strokeWidth="3" />
              <path d="M-5 0H5M1 -4L5 0L1 4" fill="none" stroke="#1d1730" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Slider>
        </>
      )}
    </BenchFrame>
  );
}
