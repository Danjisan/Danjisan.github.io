import { useEffect, useId, useMemo, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import NotesButton from "../../notes/NotesButton";
import BenchFrame from "../bench/BenchFrame";
import { lensMarks } from "../bench/lensMarks";
import { ticksTo } from "../bench/measure/axis";
import LastQuestion from "../bench/measure/LastQuestion";
import LessonSheet from "../bench/measure/LessonSheet";
import LiveTable from "../bench/measure/LiveTable";
import type { Tone } from "../bench/measure/pick";
import RowBar from "../bench/measure/RowBar";
import { numberOf, toCheck } from "../bench/measure/table";
import { useMeasures } from "../bench/measure/useMeasures";
import { ro, type Stage } from "../bench/stage";
import { useGlide } from "../bench/useGlide";
import {
  MARK_COLUMNS, MARK_EVERY, MARK_TIMES, TIME_MAX, TRACK_MAX, WATCHED, forgotStart, judgeSlope, lessonOf, markId, markRows, positionAt,
} from "./arriveModel";
import { FootButtons, Tell } from "./FootButtons";
import MotionGraph from "./MotionGraph";
import { MOVER_LENGTH } from "./MoverDrawing";
import Track, { TRACK, trackX } from "./Track";
import { useTravel } from "./useTravel";
import "../../../../styles/lesson-notes.css";
import "./motion.css";

const TITLE = "Când ajunge?";
const LENS = { x: 56, y: 42, r: 40, gap: 11 };
const TRACK_TICKS = Array.from({ length: TRACK_MAX / 10 + 1 }, (_, i) => i * 10);
/** Cât de aproape de un semn sare lupa pe el (cm) */
const SNAP = 1.6;
/** Dreapta, înainte s-o miște elevul: evident prea joasă */
const FLAT = 0.8;

type SpeedChoice = "right" | "step" | "start";

/** Lași mașinuța șase secunde, citești unde era, tragi dreapta și prezici când ajunge. Apoi o lași să ajungă. */
export default function ArriveLesson({ variant, another, onPractice, onExit, onDone }: {
  variant: number;
  another: () => void;
  /** La exerciții */
  onPractice: () => void;
  onExit: () => void;
  /** A așezat dreapta și a văzut sosirea */
  onDone?: () => void;
}) {
  const motion = useMemo(() => lessonOf(variant), [variant]);
  const rows = useMemo(() => markRows(motion), [motion]);
  const measures = useMeasures(MARK_COLUMNS, rows);
  const { edit, work, entries } = measures;
  const { time, playing, play } = useTravel();
  const [ran, setRan] = useState(false);
  const [arrived, setArrived] = useState(false);
  const [lens, setLens] = useState(motion.start);
  const lensAt = useGlide(lens);
  const [slope, setSlope] = useState(FLAT);
  const [dropped, setDropped] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [guess, setGuess] = useState<number | null>(null);
  const [atSheet, setAtSheet] = useState(false);

  const text = (id: string) => entries[id]?.position;
  const wrong = toCheck(MARK_COLUMNS, rows, entries);
  const complete = (id: string) => Boolean(text(id)) && !wrong.some(({ row }) => row.id === id);
  const nextTime = MARK_TIMES.find((t) => !complete(markId(t)));
  const read = nextTime === undefined && !measures.open;
  const done = arrived && placed;
  useEffect(() => {
    if (done) onDone?.();
  }, [done, onDone]);

  const near = (at: number) => MARK_TIMES.find((t) => Math.abs(positionAt(motion, t) - at) <= SNAP);
  const goTo = (when: number, keys: boolean) => {
    setLens(positionAt(motion, when));
    work(markId(when));
    if (keys) edit("position");
  };
  const go = () => {
    edit(null);
    if (done) play(0, motion.arrives, motion.arrives * 400);
    else play(0, WATCHED, WATCHED * 1000, () => {
      if (!ran) goTo(0, true);
      setRan(true);
    });
  };
  const goOn = () => {
    edit(null);
    play(WATCHED, motion.arrives, (motion.arrives - WATCHED) * 1000, () => setArrived(true));
  };
  const accept = () => {
    const now = MARK_TIMES.find((t) => markId(t) === measures.row.id)!;
    measures.accept();
    if (!text(markId(now)) || wrong.some(({ row }) => row.id === measures.row.id)) return;
    const next = MARK_TIMES.find((t) => t !== now && !complete(markId(t)));
    if (next !== undefined) goTo(next, true);
  };
  const dropLine = () => {
    setDropped(true);
    if (judgeSlope(slope, motion) !== "good") return;
    setSlope(motion.speed);
    setPlaced(true);
  };

  /* ── Ce spune și ce e jos ── */

  const here = MARK_TIMES.find((t) => markId(t) === measures.row.id)!;
  const way = motion.goal - motion.start;
  const scene = (): { say: ReactNode; foot: ReactNode; tone?: Tone } => {
    if (playing && done) return { say: <>Punctul de pe grafic merge <strong>odată cu mașinuța.</strong></>, foot: <Tell>Dreaptă înseamnă: mereu la fel de repede.</Tell> };
    if (playing && time >= WATCHED) return { say: <>Merge mai departe, la fel de repede…</>, foot: <Tell>Ai prezis {guess} s.</Tell> };
    if (playing) return { say: <>La fiecare {MARK_EVERY} secunde rămâne <strong>un semn roșu.</strong></>, foot: <Tell>Se oprește la {WATCHED} s. Restul îl prezici tu.</Tell> };
    if (!ran) return { say: <><strong>La ce secundă ajunge la linie?</strong> O vezi doar {WATCHED} secunde, apoi prezici.</>, foot: <FootButtons actions={[["Dă-i drumul", go]]} /> };
    if (measures.open) return { say: <><strong>Unde era la {here} s?</strong> Citește semnul în lupă.</>, foot: <RowBar measures={{ ...measures, accept }} /> };
    if (wrong.length > 0) {
      const off = wrong[0];
      const when = MARK_TIMES.find((t) => markId(t) === off.row.id)!;
      return { tone: "bad", say: <><strong>La {when} s:</strong> {off.column.help}</>, foot: <FootButtons actions={[[`Citește iar la ${when} s`, () => goTo(when, true)]]} /> };
    }
    if (done) {
      const why = <>Avea {way} cm de mers, câte {motion.speed} cm pe secundă.</>;
      const actions: [string, () => void][] = [["Fă exerciții", onPractice], ["Vezi fișa", () => setAtSheet(true)]];
      if (guess === motion.arrives) return { tone: "good", say: <><strong>Ai prezis la fix: {guess} s!</strong> {why}</>, foot: <FootButtons actions={actions} /> };
      if (forgotStart(guess!, motion)) return { tone: "note", say: <>A ajuns la <strong>{motion.arrives} s</strong>, nu la {guess}. Nu pleca de la 0, ci de la {motion.start} cm!</>, foot: <FootButtons actions={actions} /> };
      return { tone: "note", say: <>A ajuns la <strong>{motion.arrives} s</strong>, tu ai zis {guess}. Acolo taie dreapta linia verde. {why}</>, foot: <FootButtons actions={actions} /> };
    }
    if (arrived && !read) {
      return {
        tone: guess === motion.arrives ? "good" : "note",
        say: guess === motion.arrives ? <><strong>Ai ghicit!</strong> Puteai afla și sigur, din patru poziții. Vezi cum.</> : <>Ai ghicit {guess}, a ajuns la <strong>{motion.arrives} s.</strong> Din patru poziții aflai sigur. Vezi cum.</>,
        foot: <FootButtons actions={[[`Citește la ${nextTime} s`, () => goTo(nextTime!, true)]]} />,
      };
    }
    if (guess !== null && !placed && !arrived) {
      return {
        say: <>Ghicești <strong>{guess} s?</strong> Poți să-i dai drumul acum sau întâi să afli mai sigur.</>,
        foot: <FootButtons actions={[["Dă-i drumul", goOn], ["Întâi măsor", () => {
          setGuess(null);
          if (nextTime !== undefined) goTo(nextTime, true);
        }]]} />,
      };
    }
    if (nextTime !== undefined) return { say: <>Lupa se plimbă pe pistă. <strong>Mai ai de citit semnul de la {nextTime} s.</strong></>, foot: <FootButtons actions={[[`Citește la ${nextTime} s`, () => goTo(nextTime, true)]]} /> };
    if (!placed) {
      const verdict = dropped ? judgeSlope(slope, motion) : null;
      if (verdict) return { tone: "note", say: verdict === "low" ? <>Trece <strong>pe sub puncte.</strong> Ridic-o până trece prin toate patru.</> : <>Trece <strong>peste puncte.</strong> Coboar-o până trece prin toate patru.</>, foot: <Tell>Trage de cercul galben din capătul ei.</Tell> };
      return {
        tone: "good",
        say: <>Mereu <strong>+{motion.speed * MARK_EVERY} cm</strong>: merge la fel de repede. <strong>Ridică dreapta</strong> prin puncte.</>,
        foot: <Tell>Trage de cercul galben din capătul ei.</Tell>,
      };
    }
    if (guess === null) return { tone: "good", say: <>Dreapta arată unde va fi. <strong>La ce secundă taie linia verde?</strong></>, foot: <Tell>Trage cercul galben de jos până sub locul acela.</Tell> };
    return { say: <>Prezici <strong>{guess} s.</strong> Vezi dacă ai dreptate!</>, foot: <FootButtons actions={[["Dă-i drumul", goOn]]} /> };
  };
  const { say, foot, tone } = scene();

  /* ── Lupa: se plimbă cu degetul pe toată pista ── */

  const slideLens = (stage: Stage, e: PointerEvent) => {
    const { x } = stage.toStage({ x: e.clientX, y: e.clientY });
    const at = Math.max(0, Math.min(TRACK_MAX, ((x - TRACK.left) / TRACK.width) * TRACK_MAX));
    const mark = near(at);
    setLens(mark === undefined ? Math.round(at) : positionAt(motion, mark));
    if (mark === undefined) edit(null);
    else if (markId(mark) !== measures.row.id) work(markId(mark));
  };
  const settleLens = () => {
    const mark = near(lens);
    if (mark !== undefined && ran && !playing) goTo(mark, !read);
  };
  const stepLens = (e: KeyboardEvent) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const to = MARK_TIMES[MARK_TIMES.indexOf(here) + by];
    if (!by || to === undefined) return;
    e.preventDefault();
    goTo(to, !read);
  };

  /** Viteza bună, cea pe doi timpi și cea cu plecarea uitată; locul celei bune se schimbă cu varianta */
  const choices: [SpeedChoice, number][] = [["right", motion.speed], ["step", motion.speed * MARK_EVERY], ["start", motion.goal / motion.arrives]];
  const speeds = Object.fromEntries(choices.map((_, i) => choices[(i + variant) % 3]).map(([id, value]) => [id, `${ro(value, Number.isInteger(value) ? 0 : 1)} cm/s`])) as Record<SpeedChoice, string>;

  const clip = useId();
  const marks = MARK_TIMES.filter((t) => ran || (playing && t <= time)).map((t) => ({ time: t, at: positionAt(motion, t) }));
  const points = MARK_TIMES.flatMap((t) => {
    const at = markId(t) === measures.row.id && measures.open ? null : numberOf(text(markId(t)));
    return at === null ? [] : [{ time: t, at }];
  });
  const at = positionAt(motion, time);
  const reading = ran && !read && !playing;
  const graph = (live: boolean) => (
    <MotionGraph
      time={{ name: "Timpul (s)", ticks: ticksTo(TIME_MAX) }}
      position={{ name: "Poziția (cm)", ticks: ticksTo(TRACK_MAX) }}
      clock="s"
      points={points}
      line={read && (live || placed) ? { start: motion.start, speed: slope, ...(live && !placed && { onSpeed: setSlope, onDone: dropLine }) } : undefined}
      goal={{ at: motion.goal, name: "linia de sosire" }}
      guess={arrived && guess === motion.arrives ? undefined : { time: guess, onGuess: live && ran && !playing && !arrived && !(read && !placed) ? setGuess : undefined }}
      arrives={arrived && !(playing && live) ? motion.arrives : undefined}
      now={live && playing && (done || time >= WATCHED) ? { time, at } : undefined}
      label={`Poziția mașinuței după timp; linia de sosire e la ${motion.goal} cm`}
    />
  );

  return (
    <BenchFrame
      onExit={onExit}
      color="#dfe8ee"
      tone={tone}
      say={say}
      head={(
        <>
          <strong className="bench-question">{TITLE}</strong>
          <NotesButton className="scene-round" stepIndex={MARK_TIMES.filter((t) => complete(markId(t))).length} stepCount={MARK_TIMES.length} hints />
          <button type="button" className="bench-button" onClick={() => setAtSheet(true)}>Fișa</button>
        </>
      )}
      foot={foot}
      sheet={atSheet && (
        <LessonSheet
          title={TITLE}
          variant={variant}
          onAnother={another}
          measures={measures}
          predicted={guess !== null && <>Ajunge la {guess} s.{arrived && <> A ajuns la {motion.arrives} s.</>}</>}
          graph={points.length > 0 && graph(false)}
          ask="Cum ai aflat când ajunge, înainte să ajungă?"
          last={done && (
            <LastQuestion<SpeedChoice>
              label="Viteza"
              options={speeds}
              right="right"
              good={`Corect! ${way} cm în ${motion.arrives} s, adică ${motion.speed} cm în fiecare secundă.`}
              again={(picked) => picked === "step" ? <><strong>Nu chiar.</strong> Atât merge în {MARK_EVERY} secunde. Cât merge într-una singură?</> : <><strong>Nu chiar.</strong> Nu a plecat de la 0. Cât a mers, de fapt, în {motion.arrives} s?</>}
            >
              Viteza spune cât merge într-o secundă. Cu ce viteză a mers mașinuța?
            </LastQuestion>
          )}
          note="Aici e un model: mașinuța merge mereu la fel de repede. Una adevărată pornește încet, iar când i se termină bateria, încetinește."
          onRow={(id) => {
            setAtSheet(false);
            if (ran) goTo(MARK_TIMES.find((t) => markId(t) === id)!, true);
          }}
          onClose={() => setAtSheet(false)}
        />
      )}
    >
      {(stage) => (
        <>
          <svg className="bench-art" aria-hidden="true">
            {reading && <path d={`M${trackX(lensAt, TRACK_MAX)} ${TRACK.y}L${LENS.x} ${LENS.y}`} stroke="#fff" strokeWidth="2.5" />}
            <Track
              ticks={TRACK_TICKS}
              unit="cm"
              clock="s"
              mover="car"
              at={at}
              time={time}
              marks={marks}
              step={read ? motion.speed * MARK_EVERY : undefined}
              goal={motion.goal}
              sign="linia"
            />
            {reading && (
              <g transform={`translate(${LENS.x} ${LENS.y})`}>
                <clipPath id={clip}><circle r={LENS.r} /></clipPath>
                <g clipPath={`url(#${clip})`}>
                  <circle r={LENS.r} fill="#fff" />
                  {lensMarks({ value: lensAt, max: TRACK_MAX, minor: 1, perLabel: 5, gap: LENS.gap, reach: LENS.r }).map(({ index, offset, label }) => (
                    <g key={index} transform={`translate(${offset} 0)`}>
                      <path d={`M0 ${-LENS.r}v${label ? 50 : 30}`} className={label ? "bench-tick is-main" : "bench-tick"} />
                      {label && <text y="21" dy="0.35em" className="bench-lens-number">{label}</text>}
                    </g>
                  ))}
                  {marks.map((mark) => <path key={mark.time} d={`M${(mark.at - lensAt) * LENS.gap} ${-LENS.r}v44`} className="bench-needle" />)}
                </g>
                <circle r={LENS.r} className="bench-lens-rim" />
              </g>
            )}
          </svg>
          {reading && (
            <button
              type="button"
              className="motion-ruler"
              role="slider"
              aria-label="Lupa pe pistă"
              aria-valuemin={0}
              aria-valuemax={TRACK_MAX}
              aria-valuenow={Math.round(lens)}
              style={{ left: TRACK.left - 20, top: TRACK.y - 4, width: TRACK.width + 34, height: 48 }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                slideLens(stage, e);
              }}
              onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && slideLens(stage, e)}
              onPointerUp={settleLens}
              onKeyDown={stepLens}
            />
          )}
          {!playing && (
            <button type="button" className="motion-mover" aria-label={ran ? "Pornește mașinuța din nou, de la început" : "Dă-i drumul mașinuței"} style={{ left: trackX(at, TRACK_MAX) - MOVER_LENGTH - 6, top: TRACK.y - 46, width: MOVER_LENGTH + 12, height: 42 }} onClick={go} />
          )}
          <LiveTable
            className="motion-table"
            label="Tabelul tău: timpul în secunde și poziția în centimetri"
            corner="Timpul, s"
            rows={[["position", "Poziția, cm"]]}
            columns={MARK_TIMES.map((t) => ({
              id: markId(t),
              head: String(t),
              cells: { position: text(markId(t)) },
              here: reading && t === here,
              open: t === here ? measures.open : null,
              off: measures.open ? undefined : wrong.find(({ row }) => row.id === markId(t))?.column.key,
            }))}
          />
          <div className="motion-graph">{graph(true)}</div>
        </>
      )}
    </BenchFrame>
  );
}
