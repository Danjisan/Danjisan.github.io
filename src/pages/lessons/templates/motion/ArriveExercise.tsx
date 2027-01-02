import { useMemo, useState, type ReactNode } from "react";
import NotesButton from "../../notes/NotesButton";
import BenchFrame from "../bench/BenchFrame";
import { ticksTo } from "../bench/measure/axis";
import LiveTable from "../bench/measure/LiveTable";
import type { Tone } from "../bench/measure/pick";
import RowBar from "../bench/measure/RowBar";
import { numberOf, type Row } from "../bench/measure/table";
import { useMeasures } from "../bench/measure/useMeasures";
import { LEVELS, STORIES, TIME_MAX, answerColumns, exerciseOf, mistakeIn, positionAt, type Exercise, type Level, type Mistake } from "./arriveModel";
import { FootButtons } from "./FootButtons";
import MotionGraph from "./MotionGraph";
import Track from "./Track";
import { useTravel } from "./useTravel";
import "../../../../styles/lesson-notes.css";
import "./motion.css";

const ANSWER: Row[] = [{ id: "answer", tag: "?", name: "răspunsul tău", expect: {} }];
/** Cât ține drumul întreg, după un răspuns corect */
const TRIP_MS = 3600;

/** Unde să se uite din nou, după ce a încurcat; niciodată răspunsul */
function hintFor(mistake: Mistake, { mover, start, times }: Exercise): ReactNode {
  const { unit, clock, goal } = STORIES[mover];
  const one = clock === "s" ? "o singură secundă" : "un singur minut";
  return {
    "speed-step": <>Atât merge în {times[1]} {clock}. <strong>Cât merge în {one}?</strong></>,
    "speed-inverted": <>Ai împărțit invers. Viteza e <strong>drumul împărțit la timp.</strong></>,
    "speed-start": <>Ai împărțit locul unde e, dar nu a plecat de la 0. <strong>Cât a mers de fapt?</strong></>,
    speed: <>Mai uită-te la viteză. <strong>Câți {unit}</strong> merge de la o poziție la următoarea și în cât timp?</>,
    "time-start": <>Viteza e bună. Dar nu pleacă de la 0, ci de la {start} {unit}. <strong>Cât are de mers?</strong></>,
    "time-from-last": <>Atât mai are după {times[3]} {clock}. <strong>Ceasul merge de la început.</strong></>,
    "time-steps": <>Ai numărat pașii din tabel, dar fiecare ține <strong>{times[1]} {clock}.</strong></>,
    time: <>Viteza e bună. <strong>Câți {unit} are de mers</strong> până la {goal} și câți face în {one}?</>,
  }[mistake];
}

/** Un exercițiu scurt: patru poziții știute, afli viteza și când ajunge. După răspuns, chiar pleacă la drum. */
export default function ArriveExercise({ variant, level, solved: solvedBefore, onSolved, onLevel, another, onLesson, onExit }: {
  variant: number;
  level: Level;
  /** Câte a rezolvat până acum */
  solved: number;
  onSolved: () => void;
  onLevel: (level: Level) => void;
  /** Alt exercițiu, la același nivel */
  another: () => void;
  /** Înapoi la experiență */
  onLesson: () => void;
  onExit: () => void;
}) {
  const exercise = useMemo(() => exerciseOf(variant, level), [variant, level]);
  const columns = useMemo(() => answerColumns(exercise), [exercise]);
  const measures = useMeasures(columns, ANSWER);
  const { edit, entries, open } = measures;
  const { mover, start, speed, goal, arrives, times } = exercise;
  const { who, goal: place, sign, unit, clock } = STORIES[mover];
  const { time, playing, play } = useTravel(times[3]);
  const [misses, setMisses] = useState(0);
  const [helped, setHelped] = useState(false);
  const [solved, setSolved] = useState(false);

  const given = entries.answer ?? {};
  /** Cu viteza singură se judecă doar viteza */
  const mistake = given.speed ? mistakeIn(exercise, { speed: numberOf(given.speed)!, time: numberOf(given.time) ?? arrives }) : null;
  const accept = () => {
    if (mistake && (mistake.startsWith("speed") || open === "time")) {
      edit(null);
      setMisses(misses + 1);
      return;
    }
    if (given.time && !given.speed) return edit("speed");
    if (given.time && given.speed) {
      edit(null);
      setSolved(true);
      onSolved();
      play(0, arrives, TRIP_MS);
      return;
    }
    measures.accept();
  };

  const scene = (): { say: ReactNode; foot: ReactNode; tone?: Tone } => {
    if (solved) {
      const count = solvedBefore === 1 ? "Ai rezolvat unul." : `Ai rezolvat ${solvedBefore}.`;
      return {
        tone: "good",
        say: playing
          ? <><strong>Corect!</strong> Acum chiar pleacă la drum…</>
          : <><strong>Corect!</strong> {start > 0 ? `(${goal} − ${start})` : goal} : {speed} = <strong>{arrives} {clock}.</strong> {count}</>,
        foot: <FootButtons actions={[["Încă unul", another], ...(level === 1 && misses === 0 ? [["Nivelul 2", () => onLevel(2)] as [string, () => void]] : [])]} />,
      };
    }
    const foot = <RowBar measures={{ ...measures, accept }} />;
    if (!open && mistake) return { tone: "bad", say: hintFor(mistake, exercise), foot };
    const ask = <strong>La {clock === "s" ? "ce secundă" : "ce minut"} ajunge la {place}?</strong>;
    return { say: start > 0 ? <>{who} e deja la {start} {unit} când pornește ceasul. {ask}</> : <>{who} pleacă de la 0 și merge mereu la fel. {ask}</>, foot };
  };
  const { say, foot, tone } = scene();

  /** Puțin loc și după sosire, ca numele ei să încapă */
  const ticks = ticksTo(goal * 1.1);
  const at = positionAt(exercise, time);
  const known = times.map((t) => ({ time: t, at: positionAt(exercise, t) }));
  return (
    <BenchFrame
      onExit={onExit}
      color="#dfe8ee"
      tone={tone}
      say={say}
      foot={foot}
      head={(
        <>
          <div className="bench-choice motion-levels" role="group" aria-label="Alege nivelul">
            <span>Nivelul</span>
            {LEVELS.map((each) => <button key={each} type="button" aria-pressed={each === level} onClick={() => each !== level && onLevel(each)}>{each}</button>)}
          </div>
          <NotesButton className="scene-round" stepIndex={0} stepCount={0} moment={`exercițiul ${variant}, nivelul ${level}`} />
          <button type="button" className="bench-button" onClick={onLesson}>Experiența</button>
        </>
      )}
    >
      {() => (
        <>
          <svg className="bench-art" aria-hidden="true">
            <text x="338" y="11" className="bench-text is-small" style={{ textAnchor: "end" }}>nr. {variant}</text>
            <Track ticks={ticks} unit={unit} clock={clock} mover={mover} at={at} time={time} marks={known} goal={goal} sign={sign} />
          </svg>
          {misses > 0 && !solved && !helped && <button type="button" className="bench-button motion-help" style={{ top: 0 }} onClick={() => setHelped(true)}>Arată dreapta</button>}
          {misses > 1 && !solved && level === 2 && <button type="button" className="bench-button motion-help" style={{ top: helped ? 0 : 46 }} onClick={() => onLevel(1)}>Mai ușor</button>}
          <LiveTable
            className="motion-table"
            label={`Unde era la patru momente: timpul în ${clock === "s" ? "secunde" : "minute"} și poziția în ${unit}`}
            corner={`Timpul, ${clock}`}
            rows={[["position", `Poziția, ${unit}`]]}
            columns={known.map((mark) => ({ id: String(mark.time), head: String(mark.time), cells: { position: String(mark.at) } }))}
          />
          <div className="motion-graph">
            <MotionGraph
              time={{ name: `Timpul (${clock})`, ticks: ticksTo(TIME_MAX) }}
              position={{ name: `Poziția (${unit})`, ticks }}
              clock={clock}
              points={known}
              line={helped || solved ? { start, speed } : undefined}
              goal={{ at: goal, name: sign }}
              arrives={solved && !playing ? arrives : undefined}
              now={solved && playing ? { time, at } : undefined}
              label={`Poziția după timp, în patru puncte; ${sign} e la ${goal} ${unit}`}
            />
          </div>
        </>
      )}
    </BenchFrame>
  );
}
