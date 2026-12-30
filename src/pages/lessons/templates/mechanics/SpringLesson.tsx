import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import SceneBubble from "../garden/lessons/scene/SceneBubble";
import SceneIcon from "../garden/lessons/scene/SceneIcon";
import NotesButton from "../../notes/NotesButton";
import Graph from "../bench/measure/Graph";
import LessonSheet from "../bench/measure/LessonSheet";
import RowBar from "../bench/measure/RowBar";
import { isFull, nextEmpty, numbersOf, toCheck } from "../bench/measure/table";
import { useMeasures, type Measures } from "../bench/measure/useMeasures";
import { ro } from "../bench/stage";
import { benchLayout } from "./benchLayout";
import ElasticConstant from "./ElasticConstant";
import LiveTable, { type LiveColumn } from "./LiveTable";
import SpringBench, { type Hung } from "./SpringBench";
import {
  COLUMNS, EMPTY, GUESS_COLUMNS, PARCEL_COLUMNS, ROW_IDS, bestSlope, compareParcel, guessRows, isMassGood, judgeGuess, judgeLine, loadOf, parcelRows,
  rowFor, rowsOf, springIdOf, withZero,
} from "./parcelTask";
import { SPRINGS, gramsOf, hungWith, type LoadId } from "./springModel";
import type { DragPoint } from "./useDrag";
import { usePrefersCalm } from "./usePrefersCalm";
import { useRoom } from "./useRoom";
import "../../../../styles/scene-lesson.css";
import "../../../../styles/lesson-notes.css";
import "../bench/bench.css";
import "../bench/measure/measure.css";
import "./mechanics.css";

/** Cât zboară o masă atinsă până la cârlig; la fel în mechanics.css */
const GLIDE_MS = 300;
/** Tastele deschise și tabelul de deasupra lor (px): graficul stă mereu mai sus */
const BELOW_GRAPH = 230;
const TITLE = "Cât cântărește pachetul?";

/** Citești → așezi dreapta → prezici → verifici → măsori pachetul → îi cauți masa pe grafic → gata */
type Step = "read" | "draw" | "guess" | "check" | "parcel" | "lookup" | "done";
const GRAPH_STEPS: Step[] = ["draw", "guess", "lookup"];

/** Aceleași măsurători, dar în rândul de jos apar doar unele căsuțe. `flow` = și cele care se deschid pe rând, după bifă. */
function pick(measures: Measures, keys: string[], flow = keys): Measures {
  const { columns, open, entries, row, edit } = measures;
  const shown = columns.filter(({ key }) => keys.includes(key));
  const written = entries[row.id];
  const all = columns.filter(({ key }) => flow.includes(key));
  const after = all.slice(all.findIndex(({ key }) => key === open) + 1);
  return { ...measures, columns: shown, accept: () => edit(written?.[open ?? ""] ? nextEmpty(after, written) : null) };
}

const Tell = ({ children }: { children: ReactNode }) => <div className="measure-foot"><p>{children}</p></div>;
const Next = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <div className="measure-foot"><div className="measure-picks"><button type="button" onClick={onClick}>{children}</button></div></div>
);

/** Culoarea bulei și a rândului de jos: bine, de verificat, sau o prezicere care nu a ieșit */
type Tone = "good" | "bad" | "note";
/** Pașii, pentru notițele elevului; „gata” e ecranul de final */
const STEPS: Step[] = ["read", "draw", "guess", "check", "parcel", "lookup", "done"];

/** Un resort, trei mase cunoscute și un pachet necunoscut, fără cântar. Nu salvează și nu trimite nimic. */
export default function SpringLesson({ variant, another, onExit, onDone }: {
  variant: number;
  another: () => void;
  onExit: () => void;
  /** A aflat masa pachetului */
  onDone?: () => void;
}) {
  const { rootRef, topRef, room } = useRoom();
  const calm = usePrefersCalm();
  const spring = SPRINGS[springIdOf(variant)];
  const [step, setStep] = useState<Step>("read");
  const [hung, setHung] = useState<Hung[]>([]);
  const [measuring, setMeasuring] = useState(false);
  const [refused, setRefused] = useState(false);
  const [slope, setSlope] = useState(0.006);
  const [dropped, setDropped] = useState(false);
  const [constant, setConstant] = useState("");
  const [atSheet, setAtSheet] = useState(false);
  /** Tocmai a scris ceva la masa de acum: doar atunci se face verde */
  const [wrote, setWrote] = useState(false);
  const only = (measures: Measures, keys: string[], flow?: string[]): Measures => {
    const shown = pick(measures, keys, flow);
    return { ...shown, accept: () => {
      shown.accept();
      setWrote(true);
    } };
  };

  const table = useMeasures(COLUMNS, rowsOf(spring));
  const trial = useMeasures(GUESS_COLUMNS, guessRows(spring));
  const parcel = useMeasures(PARCEL_COLUMNS, parcelRows(spring));

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  /* ── Ce a scris și ce e de verificat ── */

  const entries = withZero(table.entries);
  const read = (id: string) => numbersOf(entries[id]);
  const empty = read(EMPTY).length;
  const rows = rowsOf(spring, empty);
  const full = isFull(COLUMNS, rows, entries);
  const wrong = toCheck(COLUMNS, rows, entries);
  const points = ROW_IDS.flatMap((id) => {
    const { stretch } = read(id);
    return stretch === undefined ? [] : [{ grams: id === EMPTY ? 0 : Number(id), stretch }];
  });
  const best = full ? bestSlope(points) : NaN;
  const placed = Math.abs(slope - best) < 1e-9;

  const trialRow = numbersOf(trial.entries["400"]);
  const trialOff = toCheck(GUESS_COLUMNS, trial.rows, trial.entries).length > 0;
  const found = numbersOf(parcel.entries.parcel);
  const parcelOff = toCheck(PARCEL_COLUMNS, parcelRows(spring, empty), parcel.entries)[0];
  const parcelRead = found.length !== undefined && found.stretch !== undefined && !parcelOff;
  const massGood = found.mass !== undefined && isMassGood(found.mass, spring.parcel, (found.stretch ?? NaN) / slope);

  /* ── Cârligul ── */

  const ids = hung.map(({ id }) => id);
  const grams = gramsOf(ids, spring);
  const opening = useRef(0);
  /** Căsuța de scris se deschide singură, abia după ce masa a ajuns la cârlig: altfel, tastele ar apărea sub degetul care a atins-o */
  const openSoon = (measures: Measures) => {
    opening.current = window.setTimeout(() => measures.edit("length"), GLIDE_MS + 100);
  };
  const writeIn = (row: string, ruler = measuring) => {
    table.work(row);
    if (ruler && read(row).length === undefined) openSoon(table);
  };
  const put = (next: Hung[]) => {
    window.clearTimeout(opening.current);
    setHung(next);
    setWrote(false);
    setRefused(false);
    const now = next.map(({ id }) => id);
    // Rândul din tabel urmează cârligul
    const row = rowFor(now);
    if (step === "read") {
      if (row) writeIn(row);
      else table.edit(null);
    }
    trial.edit(null);
    parcel.edit(null);
    if (step === "check" && gramsOf(now, spring) === 400 && trialRow.length === undefined) openSoon(trial);
    if (step === "parcel" && now.includes("parcel") && found.length === undefined) openSoon(parcel);
  };
  const hang = (id: LoadId, ready: boolean) => {
    const next = hungWith(ids, id);
    if (!next) return setRefused(true);
    put(next.map((one) => (one === id ? { id, ready } : hung.find((other) => other.id === one)!)));
    if (!ready) window.setTimeout(() => setHung((all) => all.map((one) => (one.id === id ? { ...one, ready: true } : one))), GLIDE_MS);
  };
  const go = (next: Step) => {
    window.clearTimeout(opening.current);
    setStep(next);
    setRefused(false);
    if (next === "done") onDone?.();
    if (next === "guess") trial.edit("guess");
    if (next === "lookup" && !massGood) parcel.edit("mass");
  };
  /** Din fișă, înapoi la un rând: masele lui se agață singure */
  const backTo = (row: string) => {
    go("read");
    setHung(loadOf(row).map((id) => ({ id, ready: true })));
    setMeasuring(true);
    table.work(row);
    setAtSheet(false);
  };

  /* ── Ce spune și ce e jos, la fiecare pas ── */

  const scene = (): { say: ReactNode; foot: ReactNode; tone?: Tone } => {
    const understood = <Next onClick={() => setRefused(false)}>Am înțeles</Next>;
    if (refused) return { say: <>Pe cârlig încap cel mult 400 g. Dă jos o masă întâi.</>, foot: understood };

    if (ids.includes("parcel") && (step === "read" || step === "check")) {
      const { over, under } = compareParcel(spring, ROW_IDS.slice(1).filter((id) => read(id).length !== undefined).map(Number));
      return {
        say: over && under ? <>Bună idee! E mai greu decât {over} g și mai ușor decât {under} g. Cât are exact?</>
          : over ? <>Bună idee! Întinde resortul mai mult decât {over} g, deci e mai greu.</>
          : under ? <>Bună idee! Întinde resortul mai puțin decât {under} g, deci e mai ușor.</>
          : <>Uite cât l-a întins! Dar câte grame sunt? Compară cu masele cunoscute.</>,
        foot: <Next onClick={() => put([])}>Compar cu masele</Next>,
      };
    }

    if (step === "read") {
      if (!measuring) return { say: <>Nu ai cântar, doar un resort. Întâi <strong>pune rigla lângă el.</strong></>, foot: <Tell>Trage rigla lângă resort sau atinge-o.</Tell> };
      const id = rowFor(ids);
      const bar = <RowBar measures={id === EMPTY ? only(table, ["length"]) : only(table, id && read(id).length !== undefined && table.open !== "length" ? ["length", "stretch"] : ["length"], ["length", "stretch"])} />;
      const off = table.open ? undefined : wrong.find(({ row }) => row.id === id) ?? wrong[0];
      if (off && off.row.id !== id) {
        return { tone: "bad", say: <>Ceva nu se potrivește {off.row.name}. {off.row.id === EMPTY ? "Dă jos masele" : `Agață din nou ${off.row.tag}`} și verifică.</>, foot: id ? bar : <Tell>Caută întâi greșeala.</Tell> };
      }
      if (off) return { tone: "bad", say: <><strong>{off.column.name}:</strong> {off.column.help}</>, foot: bar };
      if (full && !table.open) return { tone: "good", say: <>Ai patru citiri. Vezi pe grafic ce legătură e între ele.</>, foot: <Next onClick={() => go("draw")}>Pune-le pe grafic</Next> };
      const next = ROW_IDS.find((row) => !read(row).length || read(row).stretch === undefined)!;
      if (!id || (!table.open && next !== id && read(id).stretch !== undefined)) {
        const what = next === EMPTY ? "Dă jos masele, ca să măsori resortul gol." : next === "300" ? "Acum agață 300 g: masa de 100 și una de 200." : `Acum agață doar ${next} g.`;
        return { tone: wrote ? "good" : undefined, say: <strong>{what}</strong>, foot: id ? bar : <Tell>Pe cârlig sunt {grams} g.</Tell> };
      }
      if (id === EMPTY) return { say: <>Cât de lung e <strong>resortul gol?</strong> Citește în lupă, la acul roșu.</>, foot: bar };
      if (read(id).length === undefined || table.open === "length") return { say: <>Cât de lung e <strong>tot resortul</strong> cu {id} g? Citește după ce se oprește.</>, foot: bar };
      const less = <>{entries[id].length} − {entries[EMPTY]?.length}</>;
      // Prima oară îi arată scăderea; apoi o face singur
      return { say: id === "100" ? <>Alungirea e <strong>doar cât s-a întins:</strong> {less}. Cât face?</> : <><strong>Doar cu cât s-a întins?</strong> Gol avea {entries[EMPTY]?.length} cm.</>, foot: bar };
    }

    if (step === "draw") {
      if (placed) {
        return {
          tone: "good",
          say: <><strong>Masă dublă, alungire dublă:</strong> {entries["100"].stretch} cm la 100 g, {entries["200"].stretch} cm la 200 g.</>,
          foot: <Next onClick={() => go(trialRow.guess === undefined ? "guess" : "check")}>Mai departe</Next>,
        };
      }
      const side = judgeLine(slope, best);
      return {
        tone: dropped && side !== "good" ? "bad" : undefined,
        say: dropped && side !== "good" ? <>Mai încearcă: dreapta trece {side === "above" ? "pe deasupra punctelor" : "pe sub puncte"}.</> : <>Punctele sunt citirile tale. <strong>Așază dreapta prin ele.</strong></>,
        foot: <Tell>Trage de cercul galben, în sus sau în jos.</Tell>,
      };
    }

    if (step === "guess") {
      if (trialRow.guess !== undefined && !trial.open) return { say: <>Ai prezis {trial.entries["400"].guess} cm. Vezi dacă resortul face la fel.</>, foot: <Next onClick={() => go("check")}>Verifică pe resort</Next> };
      return { say: <>Graficul îți dă alungirea la 400 g. <strong>Cât va avea tot resortul,</strong> cu tot cu gol?</>, foot: <RowBar measures={only(trial, ["guess"])} /> };
    }

    if (step === "check") {
      const done = trialRow.length !== undefined && !trial.open;
      if (done && !trialOff) {
        const verdict = judgeGuess(trialRow.guess!, { empty: empty!, at200: read("200").length, at400: trialRow.length });
        const [guess, real] = [trial.entries["400"].guess, trial.entries["400"].length];
        const why = {
          right: <>Ai prezis {guess} cm și ai citit {real}. Graficul spune și ce n-ai măsurat încă.</>,
          doubled: <>Ai prezis {guess} cm, dar are {real}. Doar alungirea se dublează.</>,
          stretchOnly: <>{guess} cm e alungirea, bine citită! Tot resortul: {entries[EMPTY].length} gol + {ro(trialRow.length - empty!, 1)} = {real} cm.</>,
          other: <>Ai prezis {guess} cm, dar are {real}: resortul gol plus alungirea.</>,
        }[verdict];
        return { tone: verdict === "right" ? "good" : "note", say: why, foot: <Next onClick={() => { put([]); go("parcel"); }}>Acum pachetul</Next> };
      }
      if (grams !== 400) return { say: <strong>Agață 400 g: amândouă masele de 200.</strong>, foot: <Tell>Ai prezis {trial.entries["400"]?.guess} cm.</Tell> };
      return { tone: done ? "bad" : undefined, say: done ? <>Mai citește o dată în lupă, după ce se oprește.</> : <>Cât de lung e, de fapt? Citește și scrie jos.</>, foot: <RowBar measures={only(trial, ["guess", "length"])} /> };
    }

    if (step === "parcel") {
      if (parcelRead && !parcel.open) return { tone: "good", say: <>Pachetul întinde resortul cu {parcel.entries.parcel.stretch} cm. Ce masă face asta?</>, foot: <Next onClick={() => go("lookup")}>Caută pe grafic</Next> };
      if (!ids.includes("parcel")) return { say: <strong>Agață pachetul.</strong>, foot: <Tell>E în tavă, în dreapta.</Tell> };
      const bar = <RowBar measures={only(parcel, found.length !== undefined && parcel.open !== "length" ? ["length", "stretch"] : ["length"], ["length", "stretch"])} />;
      if (parcelOff && !parcel.open) return { tone: "bad", say: <><strong>{parcelOff.column.name}:</strong> {parcelOff.column.help}</>, foot: bar };
      if (found.length === undefined || parcel.open === "length") return { say: <>Cât de lung e acum resortul? Citește după ce se oprește.</>, foot: bar };
      return { say: <><strong>Doar cu cât l-a întins</strong> pachetul? Gol avea {entries[EMPTY]?.length} cm.</>, foot: bar };
    }

    if (step === "lookup") {
      if (massGood && !parcel.open) return { tone: "good", say: <>Ai găsit {parcel.entries.parcel.mass} g. Vrei să știi cât are, de fapt?</>, foot: <Next onClick={() => go("done")}>Arată masa adevărată</Next> };
      const missed = found.mass !== undefined && !parcel.open;
      return {
        tone: missed ? "bad" : undefined,
        say: missed ? <>Mai uită-te unde cade linia pe axa de jos. O liniuță înseamnă 10 g.</> : <>De la {parcel.entries.parcel.stretch} cm mergi la dreaptă, apoi în jos. <strong>Câte grame are?</strong></>,
        foot: <RowBar measures={only(parcel, ["stretch", "mass"])} />,
      };
    }

    const same = found.mass === spring.parcel;
    return {
      tone: "good",
      say: same ? <>Pachetul are chiar <strong>{spring.parcel} g.</strong> L-ai cântărit cu un resort!</> : <>Pachetul are <strong>{spring.parcel} g</strong>, tu ai găsit {parcel.entries.parcel.mass}. Atât se poate cu o riglă!</>,
      foot: <Next onClick={() => setAtSheet(true)}>Completează fișa</Next>,
    };
  };

  /* ── Graficul, pe masă și în fișă ── */

  const graph = (inSheet: boolean) => {
    const settled = placed || step !== "draw";
    const showParcel = parcelRead && (step === "done" || (inSheet && massGood));
    return (
      <Graph
        x={{ name: "Masa agățată (g)", atLeast: 400, minor: 10 }}
        y={{ name: "Alungirea (cm)", atLeast: 10 }}
        points={[
          ...points.map(({ grams: x, stretch: y }) => ({ id: String(x), name: "", x, y })),
          ...(showParcel ? [{ id: "parcel", name: "pachetul", x: found.stretch! / slope, y: found.stretch! }] : []),
        ]}
        own={inSheet && !placed ? undefined : {
          slope,
          from: showParcel || (step === "lookup" && parcelRead) ? found.stretch : undefined,
          ...(!settled && !inSheet && {
            onSlope: setSlope,
            onDone: (at: number) => {
              setDropped(true);
              // Destul de aproape: se așază singură prin puncte
              setSlope(judgeLine(at, best) === "good" ? best : at);
            },
          }),
        }}
        label="Alungirea după masa agățată, din tabel, cu dreapta așezată de tine"
      />
    );
  };

  /** Săgeata de pe masă arată exact ce se cere jos */
  const [asked, now] = step === "parcel" ? [parcel, found] : [table, read(rowFor(ids) ?? "")];
  const mark = step === "done" ? "stretch" : step === "check" ? (trialRow.length !== undefined && !trial.open && !trialOff ? "sum" : "length")
    : step === "read" && !rowFor(ids) ? null
    : now.length === undefined || asked.open === "length" || !grams ? "length" : "stretch";

  const offIn = (row: string) => (table.open ? undefined : wrong.find((w) => w.row.id === row)?.column.key);
  const [at400, atParcel] = [trial.entries["400"] ?? {}, parcel.entries.parcel ?? {}];
  const live: LiveColumn[] = [
    ...ROW_IDS.map((id) => ({ id, head: id, ...entries[id], open: step === "read" && table.row.id === id ? table.open : null, off: offIn(id) })),
    {
      id: "400",
      head: "400",
      length: at400.length,
      stretch: trialRow.length !== undefined && !trial.open && !trialOff ? ro(trialRow.length - empty!, 1) : undefined,
      open: trial.open,
      off: trialOff && !trial.open ? "length" : undefined,
    },
    { id: "parcel", head: step === "done" ? String(spring.parcel) : massGood && !parcel.open ? atParcel.mass : "?", length: atParcel.length, stretch: atParcel.stretch, open: parcel.open, off: parcel.open ? undefined : parcelOff?.column.key },
  ];

  const bench = room && benchLayout(room);
  const usable = bench && !bench.cramped;
  const { say, foot, tone } = scene();
  const graphBox = room && { top: room.top + 8, maxWidth: Math.min(480, ((room.height - room.top - BELOW_GRAPH - 16) * 340) / 258 + 12) };
  const inRoot = (at: DragPoint) => {
    const box = rootRef.current!.getBoundingClientRect();
    return { x: at.x - box.left, y: at.y - box.top };
  };

  return createPortal(
    <div className="circuit-editor-frame fullscreen">
      <div ref={rootRef} className="scene-lesson mech" data-tone={atSheet ? undefined : tone}>
        {usable && !GRAPH_STEPS.includes(step) && (
          <div inert={atSheet}>
            <SpringBench
              bench={bench}
              spring={spring}
              hung={hung}
              calm={calm}
              measuring={measuring}
              parcel={step === "done" ? `${spring.parcel} g` : "?"}
              mark={mark}
              onMeasure={() => {
                setMeasuring(true);
                setRefused(false);
                const row = rowFor(ids);
                if (row) writeIn(row, true);
              }}
              onHang={hang}
              onTake={(id) => put(hung.filter((one) => one.id !== id))}
              inRoot={inRoot}
            />
          </div>
        )}
        {usable && GRAPH_STEPS.includes(step) && <div className="mech-graph" style={graphBox!} inert={atSheet}>{graph(false)}</div>}
        {usable && <div inert={atSheet}><LiveTable columns={live} /></div>}
        <div ref={topRef} className="scene-lesson-top" inert={atSheet}>
          <div className="bench-head">
            <button type="button" className="scene-round" aria-label="Închide" onClick={onExit}><SceneIcon name="close" /></button>
            <strong className="mech-question">{TITLE}</strong>
            <NotesButton className="scene-round" stepIndex={STEPS.indexOf(step)} stepCount={STEPS.length - 1} hints />
            <button type="button" className="bench-button" onClick={() => setAtSheet(true)}>Fișa</button>
          </div>
          <div className="bench-says">
            <SceneBubble>{bench?.cramped ? <>Ține telefonul în picioare, ca să încapă rigla.</> : say}</SceneBubble>
          </div>
        </div>
        {/* Sub fișă, tastele nu mai ascultă tastatura */}
        {usable && !atSheet && foot}
        {atSheet && (
          <LessonSheet
            title={TITLE}
            variant={variant}
            onAnother={another}
            measures={{ ...table, rows, entries, full }}
            graph={placed && (
              <>
                {graph(true)}
                {trialRow.length !== undefined && !trialOff && <p>La 400 g am prezis {trial.entries["400"].guess} cm și am citit {trial.entries["400"].length} cm.</p>}
                {massGood && (
                  <p>
                    <strong>Pachetul:</strong> lungimea {parcel.entries.parcel.length} cm, alungirea {parcel.entries.parcel.stretch} cm, masa din grafic {parcel.entries.parcel.mass} g.
                    {step === "done" && <> Masa adevărată: {spring.parcel} g.</>}
                  </p>
                )}
              </>
            )}
            ask="Cum ai aflat masa pachetului fără cântar?"
            last={step === "done" && <ElasticConstant slope={slope} stretch={entries["300"].stretch} text={constant} onText={setConstant} />}
            note={"Aici e un model: o masă de 100 g trage cu 1 N, iar resortul revine mereu la lungimea lui."}
            onRow={backTo}
            onClose={() => setAtSheet(false)}
          />
        )}
      </div>
    </div>,
    document.body,
  );
}
