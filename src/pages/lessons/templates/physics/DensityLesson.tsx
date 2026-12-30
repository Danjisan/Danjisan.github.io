import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import NotesButton from "../../notes/NotesButton";
import BenchFrame from "../bench/BenchFrame";
import Carry from "../bench/Carry";
import ScaleLens from "../bench/ScaleLens";
import Graph from "../bench/measure/Graph";
import LessonSheet from "../bench/measure/LessonSheet";
import LiveTable from "../bench/measure/LiveTable";
import RowBar from "../bench/measure/RowBar";
import { pick, type Tone } from "../bench/measure/pick";
import { isFull, numbersOf, toCheck } from "../bench/measure/table";
import { useMeasures, type Measures } from "../bench/measure/useMeasures";
import { ro, type Point } from "../bench/stage";
import { useGlide } from "../bench/useGlide";
import {
  BODY_IDS, COLUMNS, CYLINDER_ML, METALS, METAL_COLOR, START_COLUMNS, closestMetal, levelWith, massOf, rowsOf, startRows, taskOf, withDensities,
  type BodyId, type Metal,
} from "./densityModel";
import "../../../../styles/lesson-notes.css";
import "./density.css";

/* Cilindrul. Corpurile au înălțimea care dezlocuiește chiar volumul lor. */
const PER_ML = 3;
const TUBE = { x: 255, bottom: 252, width: 64 };
const BODY_WIDTH = 58;
const heightOf = (volume: number) => (volume * PER_ML * TUBE.width ** 2) / BODY_WIDTH ** 2;
const PAN = { x: 84, y: 200 };
const SHELF_Y = 456;
const PAINT = "#8f9aa8";
/** Corpul ajunge la locul lui, apoi se deschide căsuța: altfel tastele ar apărea sub deget */
const SETTLE_MS = 500;
const TITLE = "Din ce metal e fiecare corp?";

type Place = "shelf" | "scale" | "water";
const NEXT: Record<Place, Place> = { shelf: "scale", scale: "water", water: "shelf" };
const NAMES: Record<Metal, string> = { aluminiu: "Aluminiu", fier: "Fier", plumb: "Plumb" };
const TABLE_ROWS: [string, string][] = [["mass", "Masa, g"], ["level", "Nivelul apei, mL"], ["volume", "Volumul, cm³"], ["density", "Densitatea, g/cm³"], ["metal", "Metalul"]];

/** Ultima întrebare: densitatea ține de material, nu de mărime */
const LAST = { same: "la fel", double: "dublă", half: "jumătate" };
type Last = keyof typeof LAST;

const Tell = ({ children }: { children: ReactNode }) => <div className="measure-foot"><p>{children}</p></div>;
const Next = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <div className="measure-foot"><div className="measure-picks"><button type="button" onClick={onClick}>{children}</button></div></div>
);

/** Trei corpuri vopsite la fel: le cântărești și le scufunzi în orice ordine, apoi afli metalul fiecăruia. */
export default function DensityLesson({ variant, another, onExit, onDone }: {
  variant: number;
  another: () => void;
  onExit: () => void;
  /** A aflat toate cele trei metale */
  onDone?: () => void;
}) {
  const task = useMemo(() => taskOf(variant), [variant]);
  const water = useMeasures(START_COLUMNS, startRows(task));
  const measures = useMeasures(COLUMNS, rowsOf(task));
  const [places, setPlaces] = useState<Record<BodyId, Place>>({ A: "shelf", B: "shelf", C: "shelf" });
  const [metals, setMetals] = useState<Partial<Record<BodyId, Metal>>>({});
  const [miss, setMiss] = useState<Metal | null>(null);
  const [touched, setTouched] = useState(false);
  const [wrote, setWrote] = useState(false);
  const [last, setLast] = useState<Last | null>(null);
  const [atSheet, setAtSheet] = useState(false);
  const opening = useRef(0);

  const on = (place: Place) => BODY_IDS.find((id) => places[id] === place) ?? null;
  const sunk = on("water");
  const weighed = on("scale");
  const level = useGlide(levelWith(task, sunk));
  const waterY = TUBE.bottom - level * PER_ML;

  /* ── Ce a scris ── */

  const start = numbersOf(water.entries.start).level;
  const startOk = start !== undefined && !water.open && toCheck(START_COLUMNS, water.rows, water.entries).length === 0;
  const rows = rowsOf(task, start);
  const entries = withDensities(measures.entries, rows, measures.open !== null);
  const wrong = toCheck(COLUMNS, rows, entries);
  const id = measures.row.id as BodyId;
  const place = places[id];
  const written = entries[id] ?? {};
  const off = measures.open ? undefined : wrong.find(({ row }) => row.id === id);
  const found = BODY_IDS.filter((body) => metals[body]);
  const done = found.length === BODY_IDS.length;

  // Masa și volumul sunt bune: urmează împărțirea, o singură dată în toată lecția
  const divide = startOk && !measures.open && !off && Boolean(written.mass && written.volume && !written.density);
  const { edit } = measures;
  useEffect(() => {
    if (divide) edit("density");
    // `edit` e doar un setter; dacă închide tastele fără să scrie, nu se redeschid singure
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, written.mass, written.volume, measures.open === "volume" || measures.open === "mass"]);

  const only = (from: Measures, keys: string[], flow?: string[]): Measures => {
    const shown = pick(from, keys, flow);
    return { ...shown, accept: () => {
      shown.accept();
      setWrote(true);
    } };
  };

  const move = (body: BodyId, to: Place) => {
    window.clearTimeout(opening.current);
    setTouched(true);
    setWrote(false);
    setMiss(null);
    water.edit(null);
    measures.edit(null);
    // Rândul din tabel urmează corpul de pe masă
    if (to !== "shelf") {
      measures.work(body);
      const key = to === "scale" ? "mass" : startOk ? "level" : null;
      if (key && !entries[body]?.[key]) opening.current = window.setTimeout(() => measures.edit(key), SETTLE_MS);
    }
    // Pe cântar și în apă stă câte un singur corp
    setPlaces((all) => ({ ...Object.fromEntries(BODY_IDS.map((other) => [other, to !== "shelf" && all[other] === to ? "shelf" : all[other]])), [body]: to }) as Record<BodyId, Place>);
  };
  const name = (metal: Metal) => {
    if (metal !== closestMetal(numbersOf(written).density)) return setMiss(metal);
    setMiss(null);
    setMetals((all) => ({ ...all, [id]: metal }));
    if (found.length === BODY_IDS.length - 1) onDone?.();
  };

  const spotOf = (body: BodyId): Point => {
    const half = heightOf(task.bodies[body].volume) / 2;
    if (places[body] === "scale") return { x: PAN.x, y: PAN.y - half };
    if (places[body] === "water") return { x: TUBE.x, y: TUBE.bottom - half };
    return { x: 60 + 110 * BODY_IDS.indexOf(body), y: SHELF_Y - half };
  };
  const dropAt = (body: BodyId, { x, y }: Point) => move(body, y > 300 ? "shelf" : x > 180 ? "water" : "scale");

  /* ── Ce spune și ce e jos ── */

  const scene = (): { say: ReactNode; foot: ReactNode; tone?: Tone } => {
    if (done) return { tone: "good", say: <>Le-ai aflat pe toate! Arată la fel, dar 1&nbsp;cm³ din fiecare are altă masă.</>, foot: <Next onClick={() => setAtSheet(true)}>Completează fișa</Next> };

    const bar = (keys: string[], flow?: string[]) => <RowBar measures={only(measures, keys, flow)} />;
    // Cântărirea merge și înainte de nivelul apei
    if (!startOk) {
      if (sunk) return { say: <>Apa a urcat! <strong>Dar de unde?</strong> Scoate corpul și notează întâi nivelul.</>, foot: <Next onClick={() => move(sunk, "shelf")}>Scoate corpul</Next> };
      if (weighed && (!written.mass || measures.open)) return { say: <>Cât cântărește corpul {id}? Citește pe cântar.</>, foot: bar(["mass"]) };
      if (weighed && off) return { tone: "bad", say: <><strong>{off.column.name}:</strong> {off.column.help}</>, foot: bar(["mass"]) };
      const missed = start !== undefined && !water.open;
      return {
        tone: missed ? "bad" : wrote ? "good" : undefined,
        say: missed ? <>{START_COLUMNS[0].help}</>
          : touched ? <>Acum apa: <strong>până unde ajunge, fără corp?</strong> Citește în lupă și scrie jos.</>
          : <>Plumb, fier și aluminiu, vopsite la fel. Întâi: <strong>câtă apă e în cilindru?</strong></>,
        foot: <RowBar measures={only(water, ["level"])} />,
      };
    }

    const { mass, level: read, volume, density } = written;
    if (metals[id]) {
      const next = BODY_IDS.find((body) => !metals[body])!;
      return { tone: "good", say: <>Corpul {id} e de <strong>{metals[id]}</strong>! Acum ia corpul {next}.</>, foot: <Tell>Trage-l pe cântar sau în apă.</Tell> };
    }
    if (off) {
      const keys = off.column.key === "mass" ? ["mass"] : off.column.key === "density" ? ["mass", "volume", "density"] : ["level", "volume"];
      return { tone: "bad", say: <><strong>{off.column.name}:</strong> {off.column.help}</>, foot: bar(keys) };
    }
    if (measures.open === "level" || (place === "water" && !read)) return { say: <>Până unde a ajuns apa cu <strong>corpul {id}?</strong> Citește în lupă.</>, foot: bar(["level"], ["level", "volume"]) };
    if (measures.open === "volume" || (read && !volume)) {
      return { say: found.length === 0 ? <>Volumul e <strong>doar cât a urcat apa:</strong> {read} − {water.entries.start.level}. Cât face?</> : <><strong>Cu cât a urcat apa?</strong> Fără corp era la {water.entries.start.level}.</>, foot: bar(["level", "volume"]) };
    }
    if (measures.open === "mass" || (place === "scale" && !mass)) return { say: <>Cât cântărește corpul {id}? Citește pe cântar.</>, foot: bar(["mass"]) };
    if (!mass || !volume) {
      const what = !mass && !volume ? <>Pune un corp pe cântar sau în apă.</> : mass ? <>Acum pune corpul {id} în apă.</> : <>Acum pune corpul {id} pe cântar.</>;
      return { tone: wrote ? "good" : undefined, say: <strong>{what}</strong>, foot: <Tell>Trage-l acolo sau atinge-l.</Tell> };
    }
    if (measures.open === "density" || !density) return { say: <>Câte grame are <strong>un singur cm³?</strong> Împarte {mass} la {volume}.</>, foot: bar(["mass", "volume", "density"]) };
    return {
      tone: miss ? "bad" : "good",
      say: miss ? <>1&nbsp;cm³ de {miss} are {ro(METALS[miss], 1)} g, dar al tău are {density}. Caută mai aproape.</> : <>1&nbsp;cm³ din corpul {id} are {density} g. <strong>Ce metal e?</strong></>,
      foot: (
        <div className="measure-foot">
          <div className="measure-picks" role="group" aria-label={`Ce metal e corpul ${id}?`}>
            {(Object.keys(METALS) as Metal[]).map((metal) => <button key={metal} type="button" onClick={() => name(metal)}>{NAMES[metal]}<small>{ro(METALS[metal], 1)} g/cm³</small></button>)}
          </div>
        </div>
      ),
    };
  };
  const { say, foot, tone } = scene();

  /* ── Desenul ── */

  const points = BODY_IDS.flatMap((body) => {
    const { mass, volume } = numbersOf(entries[body]);
    return mass === undefined || volume === undefined ? [] : [{ id: body, x: volume, y: mass }];
  });
  // Ultima întrebare pleacă de la fierul măsurat de elev
  const iron = done ? BODY_IDS.find((body) => metals[body] === "fier") : undefined;
  const ironRow = iron && numbersOf(entries[iron]);
  const twice = ironRow && { mass: ro(ironRow.mass * 2, 1), volume: ro(ironRow.volume * 2, 0) };
  const startY = TUBE.bottom - (start ?? 0) * PER_ML;
  const rise = startOk && sunk && measures.open !== "level" && entries[sunk]?.level ? startY - waterY : 0;
  const pill = (y: number, text: string, className = "") => (
    <g transform={`translate(170 ${y})`}>
      <rect x="-30" y="-11" width="60" height="22" rx="11" className={`density-pill ${className}`} />
      <text dy="0.35em" className="density-pill-text">{text}</text>
    </g>
  );

  return (
    <BenchFrame
      onExit={onExit}
      color="#cddce4"
      tone={tone}
      say={say}
      head={(
        <>
          <strong className="bench-question">{TITLE}</strong>
          <NotesButton className="scene-round" stepIndex={found.length} stepCount={BODY_IDS.length} hints />
          <button type="button" className="bench-button" onClick={() => setAtSheet(true)}>Fișa</button>
        </>
      )}
      foot={foot}
      sheet={atSheet && (
        <LessonSheet
          title={TITLE}
          variant={variant}
          onAnother={another}
          measures={{ ...measures, rows, entries, full: isFull(COLUMNS, rows, entries) }}
          names={metals}
          graph={points.length > 0 && (
            <>
              <Graph
                x={{ name: "Volumul (cm³)", atLeast: 20 }}
                y={{ name: "Masa (g)", atLeast: 200 }}
                points={points}
                lines={Object.entries(METALS).map(([metal, slope]) => ({ name: metal, slope }))}
                label="Masa după volum, pentru corpurile măsurate, lângă dreptele pentru aluminiu, fier și plumb"
              />
              {found.length > 0 && <p><strong>Am aflat:</strong> {found.map((body) => `${body} e de ${metals[body]}`).join(", ")}. Fără corp, apa era la {water.entries.start.level} mL.</p>}
            </>
          )}
          ask="Cum ai aflat metalele, dacă toate corpurile arată la fel?"
          last={iron && twice && (
            <>
              <h2>Ultima întrebare</h2>
              <p>Corpul {iron} e de fier: {entries[iron].mass} g și {entries[iron].volume} cm³. Alt corp de fier, de două ori mai mare, are {twice.mass} g și {twice.volume} cm³. Cum e densitatea lui, față de a corpului {iron}?</p>
              <div className="density-last" role="group" aria-label="Densitatea lui e" data-right={last === "same"}>
                {(Object.keys(LAST) as Last[]).map((key) => <button key={key} type="button" aria-pressed={last === key} onClick={() => setLast(key)}>{LAST[key]}</button>)}
              </div>
              <div role="status">
                {last && (last === "same"
                  ? <p className="measure-good">Corect! Și masa, și volumul se dublează. Densitatea ține de metal, nu de mărime.</p>
                  : <p className="measure-again density-wrong"><strong>Nu e {LAST[last]}.</strong> E mai multă masă, dar și mai mult volum. Împarte {twice.mass} la {twice.volume} și compară cu {entries[iron].density}, densitatea corpului {iron}.</p>)}
              </div>
            </>
          )}
          note={`Densități de comparat: ${Object.entries(METALS).map(([metal, density]) => `${metal} ${ro(density, 1)}`).join("; ")} g/cm³. 1 mL de apă urcată înseamnă 1 cm³. Cântarul și cilindrul sunt un model: nu greșesc niciodată.`}
          onRow={(row) => {
            measures.work(row);
            setWrote(false);
            setMiss(null);
            setMetals((all) => ({ ...all, [row]: undefined }));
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
            <rect x={PAN.x - 45} y={PAN.y} width="90" height="7" rx="3" fill="#566375" />
            <rect x={PAN.x - 55} y={PAN.y + 9} width="110" height="42" rx="9" fill="#2f3947" />
            <text x={PAN.x} y={PAN.y + 37} className="bench-text" style={{ fill: "#9df0c0", fontSize: 21 }}>{ro(weighed ? massOf(task.bodies[weighed]) : 0, 1)} g</text>
            <rect x={TUBE.x - 50} y={TUBE.bottom + 3} width="100" height="7" rx="3" fill="#7fa3b5" />
          </svg>
          <LiveTable
            className="density-table"
            label="Tabelul tău: masa, nivelul apei, volumul, densitatea și metalul fiecărui corp"
            corner="Corpul"
            rows={TABLE_ROWS}
            columns={[
              { id: "start", head: "fără", cells: { level: water.entries.start?.level }, open: water.open, off: start !== undefined && !startOk && !water.open ? "level" : undefined },
              ...BODY_IDS.map((body) => ({
                id: body,
                head: body,
                cells: { ...entries[body], metal: metals[body] },
                open: id === body ? measures.open : null,
                off: measures.open ? undefined : wrong.find(({ row }) => row.id === body)?.column.key,
              })),
            ]}
          />
          {BODY_IDS.map((body) => {
            const metal = metals[body];
            const h = heightOf(task.bodies[body].volume);
            return (
              <Carry key={body} stage={stage} label={`Corpul ${body}${metal ? `, ${metal}` : ""}`} at={spotOf(body)} width={60} height={Math.max(h, 50)} onTap={() => move(body, NEXT[places[body]])} onDrop={(at) => dropAt(body, at)}>
                <rect x={-BODY_WIDTH / 2} y={-h / 2} width={BODY_WIDTH} height={h} rx="5" fill={metal ? METAL_COLOR[metal] : PAINT} stroke="#2f3947" strokeWidth="1.5" />
                <text dy="0.35em" className="bench-text" style={{ fill: metal === "plumb" ? "#fff" : "#1d1730", fontSize: 20 }}>{body}</text>
              </Carry>
            );
          })}
          {BODY_IDS.map((body) => (
            <span key={body} className="density-name" style={{ position: "absolute", top: SHELF_Y + 8, left: 5 + 110 * BODY_IDS.indexOf(body), width: 110, textAlign: "center", fontSize: 14, fontWeight: 600 }}>{metals[body] ?? "?"}</span>
          ))}
          {/* Sticla și apa sunt peste corpul scufundat */}
          <svg className="bench-art" aria-hidden="true">
            <path d={`M${TUBE.x - 32} ${waterY - 4}Q${TUBE.x - 30} ${waterY} ${TUBE.x - 24} ${waterY}H${TUBE.x + 24}Q${TUBE.x + 30} ${waterY} ${TUBE.x + 32} ${waterY - 4}V${TUBE.bottom}H${TUBE.x - 32}Z`} className="bench-water" />
            <path d={`M${TUBE.x - 36} 2L${TUBE.x - 32} 10V${TUBE.bottom + 3}H${TUBE.x + 32}V10L${TUBE.x + 36} 2`} fill="none" stroke="#5f8296" strokeWidth="3" strokeLinejoin="round" />
            {Array.from({ length: CYLINDER_ML / 2 + 1 }, (_, i) => i * 2).map((ml) => (
              <path key={ml} d={`M${TUBE.x + 32} ${TUBE.bottom - ml * PER_ML}h${ml % 10 === 0 ? -18 : -8}`} className={`bench-tick${ml % 10 === 0 ? " is-main" : ""}`} />
            ))}
            {Array.from({ length: CYLINDER_ML / 10 }, (_, i) => (i + 1) * 10).map((ml) => (
              <text key={ml} x={TUBE.x + 38} y={TUBE.bottom - ml * PER_ML} dy="0.35em" className="bench-scale-number">{ml}</text>
            ))}
            <path d={`M118 62L${TUBE.x - 32} ${waterY}`} stroke="#fff" strokeWidth="2" />
            <ScaleLens at={{ x: 66, y: 62 }} r={58} value={level} max={CYLINDER_ML} minor={1} perLabel={5} gap={14} up water />
            {startOk && sunk && <path d={`M200 ${startY}H${TUBE.x + 32}`} className="density-start" />}
            {rise > 4 && <path d={`M210 ${startY}V${waterY}M205 ${startY - 6}l5 6l5 -6M205 ${waterY + 6}l5 -6l5 6`} className="density-mark" />}
            {rise > 4 && pill((startY + waterY) / 2, "volum")}
            {startOk && sunk && pill(startY + (rise > 4 ? 14 : 0), "fără", "is-start")}
          </svg>
        </>
      )}
    </BenchFrame>
  );
}
