import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import NotesButton from "../../notes/NotesButton";
import BenchFrame from "../bench/BenchFrame";
import Carry from "../bench/Carry";
import Graph from "../bench/measure/Graph";
import LastQuestion from "../bench/measure/LastQuestion";
import LessonSheet from "../bench/measure/LessonSheet";
import LiveTable from "../bench/measure/LiveTable";
import RowBar from "../bench/measure/RowBar";
import type { Tone } from "../bench/measure/pick";
import { isFull, numbersOf, toCheck, type Entries, type Row } from "../bench/measure/table";
import { useMeasures } from "../bench/measure/useMeasures";
import { ro, type Point } from "../bench/stage";
import { useGlide } from "../bench/useGlide";
import MarkHandle from "./MarkHandle";
import {
  COLUMNS, MARK_IDS, MARK_WITHIN, PER_CM, SHEET_COLUMNS, ZERO_Y, missing, needleAt, offBy, readingAt, rowsOf, scaleOf, taskOf, ticksOf, worstOf,
  type MarkId, type Marks,
} from "./dynamoModel";
import "../../../../styles/lesson-notes.css";
import "./dynamo.css";

const TITLE = "Construiește un dinamometru";
const SPRING = { x: 48, top: 14 };
const STRIP = { x: 82, width: 66, top: 44, bottom: 272 };
const LENS = { x: 280, y: 108, r: 56, zoom: 3 };
const MASS = { width: 46, height: 26 };
const BODY = 44;
/** De la ac până la primul lucru agățat */
const HOOK = 14;
const SHELF_Y = 466;
const SETTLE_MS = 800;

const MASS_IDS = ["m1", "m2", "m3"] as const;
type MassId = (typeof MASS_IDS)[number];
const SHELF_X: Record<MassId | "body", number> = { m1: 42, m2: 106, m3: 170, body: 280 };

const Tell = ({ children }: { children: ReactNode }) => <div className="measure-foot"><p>{children}</p></div>;
const Buttons = ({ children }: { children: ReactNode }) => <div className="measure-foot"><div className="measure-picks">{children}</div></div>;

/** Resortul nu are numere: elevul pune semnele, lecția desenează liniuțele dintre ele, apoi cântărește cu instrumentul lui. */
export default function DynamoLesson({ variant, another, onExit, onDone }: {
  variant: number;
  another: () => void;
  onExit: () => void;
  /** A citit corect corpul pe scala lui */
  onDone?: () => void;
}) {
  const task = useMemo(() => taskOf(variant), [variant]);
  const [hung, setHung] = useState<MassId[]>([]);
  const [body, setBody] = useState(false);
  const [marks, setMarks] = useState<Marks>({});
  /** Semnul din mână, încă nepus; `null` = la locul de pornire */
  const [draft, setDraft] = useState<number | null>(null);
  /** Unde a ghicit că vine 3 N, înainte să agațe a treia masă */
  const [guess, setGuess] = useState<number | null>(null);
  /** A apăsat „pune semnul”, dar era departe de ac */
  const [far, setFar] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [wrote, setWrote] = useState(false);
  /** Ce citise înainte să repare un semn: pe scala nouă, citirea veche nu e o greșeală */
  const [stale, setStale] = useState<string | null>(null);
  const [atSheet, setAtSheet] = useState(false);

  const count = hung.length as MarkId;
  const needle = needleAt(task, body ? task.weight : count);
  const shown = useGlide(needle, 700);
  const next = missing(marks);
  const full = next === undefined ? (marks as Required<Marks>) : null;
  const scale = full && drawn ? scaleOf(full) : null;
  const reading = scale ? readingAt(scale, needleAt(task, task.weight)) : NaN;
  const rows = rowsOf(reading);
  const measures = useMeasures(COLUMNS, rows);
  const { edit } = measures;
  const text = measures.entries.body?.force;
  const off = measures.open ? undefined : toCheck(COLUMNS, rows, measures.entries)[0];
  const done = Boolean(scale && text && !measures.open && !off);
  useEffect(() => {
    if (done) onDone?.();
  }, [done, onDone]);

  /** Semnul care se poate pune acum: cel al maselor agățate sau, înainte de a treia, cel ghicit */
  const guessing = !body && count === 2 && next === 3 && guess === null;
  const marking: MarkId | null = body || drawn ? null : guessing ? 3 : marks[count] === undefined ? count : null;
  const startY = marking === null ? 0 : marking === 0 ? ZERO_Y + 34 : (marks[(marking - 1) as MarkId] ?? ZERO_Y) + 8;
  const draftY = draft ?? (marking === 3 && guess !== null ? guess : startY);

  /* Corpul se citește doar pe o scală terminată; tastele se deschid după ce resortul se oprește */
  const readable = Boolean(scale) && body;
  const wasText = useRef(text);
  wasText.current = text;
  useEffect(() => {
    if (!readable) return;
    const timer = window.setTimeout(() => (!wasText.current || wasText.current === stale) && edit("force"), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [readable, edit, stale]);

  const touch = () => {
    setDraft(null);
    setFar(false);
    setWrote(false);
    edit(null);
  };
  const hang = (id: MassId, on: boolean) => {
    touch();
    if (on) setBody(false);
    setHung((all) => (on ? [...all.filter((other) => other !== id), id] : all.filter((other) => other !== id)));
  };
  const hangBody = (on: boolean) => {
    touch();
    if (on) setHung([]);
    setBody(on);
  };
  const place = () => {
    if (marking === null) return;
    if (guessing) {
      setGuess(draftY);
      setDraft(null);
      return;
    }
    if (Math.abs(offBy(task, marking, draftY)) > MARK_WITHIN) return setFar(true);
    setMarks((all) => ({ ...all, [marking]: draftY }));
    setDraft(null);
    setFar(false);
    setWrote(true);
  };
  /** Șterge un semn și pune la loc masele lui, ca să-l facă din nou */
  const redo = (id: MarkId) => {
    touch();
    setBody(false);
    setHung(MASS_IDS.slice(0, id));
    setMarks((all) => ({ ...all, [id]: undefined }));
    // Mutat puțin de la ac, ca să fie ceva de așezat
    setDraft(marks[id] ?? null);
    setGuess((was) => was ?? needleAt(task, 3));
    setDrawn(false);
    setStale(text ?? null);
  };

  /* ── Ce spune și ce e jos ── */

  const put = (label: string) => <Buttons><button type="button" onClick={place}>{label}</button></Buttons>;
  const scene = (): { say: ReactNode; foot: ReactNode; tone?: Tone } => {
    if (scale && full) {
      if (body) {
        if (done) {
          const found = numbersOf(measures.entries.body).force;
          const fine = Math.abs(found - task.weight) < 0.13;
          const worst = worstOf(task, full);
          return {
            tone: fine ? "good" : "note",
            say: fine ? <>Ai cântărit cu <strong>instrumentul tău!</strong> Unul din laborator arată {ro(task.weight, 1)} N.</>
              : <>Unul din laborator arată {ro(task.weight, 1)} N. La al tău, semnul <strong>{worst} N</strong> nu e chiar la ac.</>,
            foot: (
              <Buttons>
                {!fine && <button type="button" onClick={() => redo(worst)}>Repară semnul</button>}
                <button type="button" onClick={() => setAtSheet(true)}>Completează fișa</button>
              </Buttons>
            ),
          };
        }
        const bar = <RowBar measures={measures} />;
        if (off && text === stale) return { say: <>Scala e alta acum. <strong>Citește din nou</strong> greutatea, în lupă.</>, foot: bar };
        if (off) return { tone: "bad", say: <><strong>{off.column.name}:</strong> {off.column.help}</>, foot: bar };
        return { say: <><strong>Câți newtoni</strong> are corpul? Citește în lupă, pe scala ta.</>, foot: bar };
      }
      return {
        tone: count === 0 ? "good" : undefined,
        say: count === 0 ? <>Dinamometrul tău e gata! <strong>Agață corpul</strong> și află cât de greu e.</> : <>{count}00 g trag cu {count} N. Acum <strong>agață corpul.</strong></>,
        foot: <Tell>Trage-l la resort sau atinge-l.</Tell>,
      };
    }
    if (body) return { tone: "note", say: <>Resortul s-a întins, dar <strong>cu câți newtoni?</strong> Încă nu are numere.</>, foot: <Buttons><button type="button" onClick={() => hangBody(false)}>Dă corpul jos</button></Buttons> };
    if (full) return { tone: "good", say: <>Fiecare newton întinde resortul <strong>la fel.</strong> Deci poți desena și restul scalei.</>, foot: <Buttons><button type="button" onClick={() => {
      touch();
      setDrawn(true);
    }}>Desenează scala</button></Buttons> };
    if (guessing) return { say: <>Ghicește, înainte să agăți a treia masă: <strong>unde va fi semnul 3 N?</strong></>, foot: put("Aici va fi") };
    if (marking !== null) {
      const name = `${marking} N`;
      if (far) return { tone: "bad", say: <>Semnul {name} <strong>nu e la ac.</strong> Uită-te în lupă și mai trage-l.</>, foot: put(`Pune semnul ${name}`) };
      if (marking === 3 && guess !== null && draft === null) {
        const error = offBy(task, 3, guess);
        return Math.abs(error) <= 0.2
          ? { tone: "good", say: <><strong>Ai ghicit!</strong> Potrivește semnul la ac, dacă mai e nevoie.</>, foot: put("Pune semnul 3 N") }
          : { tone: "note", say: <>Acul e mai {error > 0 ? "sus" : "jos"} decât ai ghicit. <strong>Trage semnul la ac.</strong></>, foot: put("Pune semnul 3 N") };
      }
      return {
        say: marking === 0 ? <>Un resort fără numere! Le pui tu. <strong>Trage semnul 0 N la ac.</strong></> : <>{marking}00 g trag cu <strong>{name}.</strong> Trage semnul {name} la ac.</>,
        foot: put(`Pune semnul ${name}`),
      };
    }
    // Semnul de aici e pus; lipsește altul
    const need = next!;
    const more = need - count;
    return {
      tone: wrote ? "good" : undefined,
      say: need === 0 ? <>Lipsește semnul 0. <strong>Dă jos toate masele.</strong></>
        : need === 3 && guess !== null && more === 1 ? <>Vezi dacă ai ghicit: <strong>agață a treia masă.</strong></>
        : more > 0 ? <>Semnul {count} N e pus. Pentru {need} N, <strong>{more === 1 ? (count === 0 ? "agață o masă." : "agață încă o masă.") : `mai agață ${more} mase.`}</strong></>
        : <>Lipsește semnul {need} N. <strong>Lasă {need === 1 ? "o singură masă" : `doar ${need} mase`}.</strong></>,
      foot: <Tell>{more > 0 ? "Trage o masă la resort sau atinge-o." : "Trage masele pe raft sau atinge-le."}</Tell>,
    };
  };
  const { say, foot, tone } = scene();

  /* ── Tabelul și fișa ── */

  const cm = (y: number) => ro((y - (marks[0] ?? ZERO_Y)) / PER_CM, 1);
  const entries: Entries = {
    ...Object.fromEntries(MARK_IDS.filter((id) => marks[id] !== undefined).map((id) => [`n${id}`, { mass: String(id * 100), force: String(id), ...(marks[0] !== undefined && { far: cm(marks[id]!) }) }])),
    body: { mass: "?", ...(text && { force: text }), ...(done && { far: cm(needleAt(task, task.weight)) }) },
  };
  const sheetRows: Row[] = [...MARK_IDS.map((id) => ({ id: `n${id}`, tag: `${id} N`, name: `la semnul ${id} N`, expect: {} })), ...rows];
  const points = Object.entries(entries).flatMap(([id, written]) => {
    const { force, far: y } = numbersOf(written);
    return force === undefined || y === undefined ? [] : [{ id, name: id === "body" ? "corp" : "", x: force, y }];
  });

  /* ── Desenul ── */

  const clip = useId();
  const coil = shown - 12 - (SPRING.top + 10);
  const zigzag = Array.from({ length: 15 }, (_, i) => `L${SPRING.x + (i % 2 ? 12 : -12)} ${SPRING.top + 10 + (coil * (i + 0.5)) / 15}`).join("");
  const lines = scale ? ticksOf(scale).map(({ value, y }) => ({ y, main: Number.isInteger(value), half: Math.round(value * 10) % 5 === 0, label: Number.isInteger(value) ? String(value) : Math.round(value * 10) % 5 === 0 ? ro(value, 1) : "" }))
    : MARK_IDS.filter((id) => marks[id] !== undefined).map((id) => ({ y: marks[id]!, main: true, half: false, label: String(id) }));
  const inLens = (y: number) => (y - shown) * LENS.zoom;

  return (
    <BenchFrame
      onExit={onExit}
      color="#dfe5d3"
      tone={tone}
      say={say}
      head={(
        <>
          <strong className="bench-question">{TITLE}</strong>
          <NotesButton className="scene-round" stepIndex={done ? 5 : scale ? 4 : MARK_IDS.filter((id) => marks[id] !== undefined).length} stepCount={5} hints />
          <button type="button" className="bench-button" onClick={() => setAtSheet(true)}>Fișa</button>
        </>
      )}
      foot={foot}
      sheet={atSheet && (
        <LessonSheet
          title={TITLE}
          variant={variant}
          onAnother={another}
          measures={{ ...measures, columns: SHEET_COLUMNS, rows: sheetRows, entries, full: done && isFull(SHEET_COLUMNS, sheetRows, entries) }}
          graph={points.length > 1 && <Graph x={{ name: "Trage cu (N)", atLeast: 4 }} y={{ name: "De la semnul 0 (cm)", atLeast: 8 }} points={points} label="Cât s-a întins resortul, după forța cu care e tras" />}
          ask="Cum ai făcut din resort un instrument care măsoară greutatea?"
          last={done && (
            <LastQuestion<"tenth" | "right" | "ten">
              label="Masa corpului e"
              options={{ tenth: `${ro(task.weight * 10)} g`, right: `${ro(task.weight * 100)} g`, ten: `${ro(task.weight * 1000)} g` }}
              right="right"
              good={`Corect! 100 g trag cu 1 N, deci ${ro(task.weight, 1)} N înseamnă ${ro(task.weight * 100)} g.`}
              again={() => <><strong>Nu chiar.</strong> Uită-te în tabel: 100 g trag cu 1 N, 200 g cu 2 N. Între ce mase stă corpul?</>}
            >
              Corpul are {ro(task.weight, 1)} N pe un dinamometru din laborator. Ce masă are?
            </LastQuestion>
          )}
          note="Aici e un model: am rotunjit, 100 g trag cu 1 N (mai exact, 0,98 N). Un resort adevărat, întins prea tare, nu mai revine."
          onRow={(id) => {
            setAtSheet(false);
            if (id !== "body") return redo(Number(id.slice(1)) as MarkId);
            hangBody(true);
            if (scale) edit("force");
          }}
          onClose={() => setAtSheet(false)}
        />
      )}
    >
      {(stage) => {
        const massAt = (id: MassId): Point => {
          const i = hung.indexOf(id);
          return i < 0 ? { x: SHELF_X[id], y: SHELF_Y - MASS.height / 2 } : { x: SPRING.x, y: shown + HOOK + (i + 0.5) * MASS.height };
        };
        const atSpring = ({ x, y }: Point) => x < 160 && y < 330;
        return (
          <>
            <svg className="bench-art" aria-hidden="true">
              <rect x="0" y={SHELF_Y} width="340" height="8" rx="3" fill="#a9774a" />
              <path d={`M14 ${STRIP.bottom + 14}V${SPRING.top - 4}H150`} fill="none" stroke="#566375" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
              <rect x={STRIP.x} y={STRIP.top} width={STRIP.width} height={STRIP.bottom - STRIP.top} rx="5" fill="#fff" stroke="#8a93a1" strokeWidth="1.5" />
              <path d={`M${SPRING.x} ${SPRING.top - 4}V${SPRING.top + 10}${zigzag}L${SPRING.x} ${shown - 12}V${shown + HOOK - 4}`} fill="none" stroke="#6d7785" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
              {lines.map(({ y, main, half, label }) => (
                <g key={y}>
                  <path d={`M${STRIP.x} ${y}h${main ? 28 : half ? 18 : 10}`} className={main ? "dynamo-mark" : "bench-tick"} />
                  {main && <text x={STRIP.x + 34} y={y} dy="0.35em" className="bench-scale-number">{label} N</text>}
                </g>
              ))}
              {marking !== null && <path d={`M${STRIP.x} ${draftY}H156`} className="dynamo-draft" />}
              <path d={`M${SPRING.x} ${shown}H${STRIP.x + 8}`} className="bench-needle" />
              {/* Lupa stă pe ac: arată cât de aproape e semnul */}
              <path d={`M${STRIP.x + STRIP.width} ${shown}L${LENS.x - LENS.r} ${LENS.y}`} stroke="#fff" strokeWidth="2" />
              <g transform={`translate(${LENS.x} ${LENS.y})`}>
                <clipPath id={clip}><circle r={LENS.r} /></clipPath>
                <g clipPath={`url(#${clip})`}>
                  <circle r={LENS.r} fill="#fff" />
                  {lines.filter(({ y }) => Math.abs(inLens(y)) < LENS.r + 10).map(({ y, main, half, label }) => (
                    <g key={y} transform={`translate(0 ${inLens(y)})`}>
                      <path d={`M${-LENS.r} 0h${main ? 62 : half ? 50 : 30}`} className={main ? "dynamo-mark" : "bench-tick"} />
                      {label && <text x="28" dy="0.35em" className="bench-lens-number">{label}</text>}
                    </g>
                  ))}
                  {marking !== null && <path d={`M${-LENS.r} ${inLens(draftY)}H${LENS.r}`} className="dynamo-draft" />}
                  <path d={`M${-LENS.r} 0h34`} className="bench-needle" />
                </g>
                <circle r={LENS.r} className="bench-lens-rim" />
              </g>
            </svg>
            <LiveTable
              className="dynamo-table"
              label="Tabelul tău: masa agățată, cu cât trage și cât e de la semnul 0"
              corner="Masa, g"
              rows={[["force", "Trage cu, N"], ["far", "De la 0, cm"]]}
              columns={[
                ...MARK_IDS.map((id) => ({ id: String(id), head: String(id * 100), cells: entries[`n${id}`] ?? {} })),
                { id: "body", head: "corp", cells: entries.body, open: measures.open, off: off?.column.key },
              ]}
            />
            <Carry stage={stage} label="Corpul" width={50} at={body ? { x: SPRING.x, y: shown + HOOK + BODY / 2 } : { x: SHELF_X.body, y: SHELF_Y - BODY / 2 }} pressed={body} onTap={() => hangBody(!body)} onDrop={(at) => hangBody(atSpring(at))}>
              <rect x={-BODY / 2} y={-BODY / 2} width={BODY} height={BODY} rx="9" fill="#4f7d5c" stroke="#23402c" strokeWidth="1.5" />
              <text dy="0.35em" className="bench-text is-small" style={{ fill: "#fff" }}>corp</text>
            </Carry>
            {MASS_IDS.map((id, i) => (
              <Carry key={id} stage={stage} label={`Masa ${i + 1}, de 100 g`} at={massAt(id)} width={50} height={hung.includes(id) ? MASS.height : 46} pressed={hung.includes(id)} onTap={() => hang(id, !hung.includes(id))} onDrop={(at) => hang(id, atSpring(at))}>
                <rect x={-MASS.width / 2} y={-MASS.height / 2 + 1} width={MASS.width} height={MASS.height - 2} rx="4" fill="#e2b557" stroke="#7a5310" strokeWidth="1.5" />
                <text dy="0.35em" className="bench-text is-small">100 g</text>
              </Carry>
            ))}
            {marking !== null && (
              <MarkHandle stage={stage} name={`${marking} N`} y={draftY} min={STRIP.top + 4} max={STRIP.bottom - 4} onMove={(y) => {
                setDraft(y);
                setFar(false);
              }} />
            )}
          </>
        );
      }}
    </BenchFrame>
  );
}
