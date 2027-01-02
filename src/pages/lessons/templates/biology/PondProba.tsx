import { useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from "react";
import { useNavigate } from "react-router-dom";
import BenchFrame from "../bench/BenchFrame";
import LessonSheet from "../bench/measure/LessonSheet";
import Picks from "../bench/measure/Picks";
import RowBar from "../bench/measure/RowBar";
import { useMeasures } from "../bench/measure/useMeasures";
import { useVariant } from "../bench/measure/variant";
import type { Point, Stage } from "../bench/stage";
import { COLUMNS, DROP, FIELDS, FOCUS_START, KINDS, KIND_IDS, ROWS, SLOWED, amoebaPath, blurAt, dropOf, hitAt, swim, type Kind, type Power, type Swimmer } from "./pondModel";
import "./biology.css";

const VIEW = { x: 170, y: 172, r: 164 };
const TOUCH = 24;

/** Picătura de baltă: faci claritate, cauți viețuitoarele, le urmărești la microscop și completezi tabelul. */
export default function PondProba() {
  const { variant, another } = useVariant();
  // Altă variantă = lecția de la început
  return <Lesson key={variant} variant={variant} another={another} />;
}

function Lesson({ variant, another }: { variant: number; another: () => void }) {
  const navigate = useNavigate();
  const { start, sharp } = useMemo(() => dropOf(variant), [variant]);
  const measures = useMeasures(COLUMNS, ROWS);
  const [guess, setGuess] = useState<Kind | null>(null);
  const [atSheet, setAtSheet] = useState(false);
  const [power, setPower] = useState<Power>(100);
  const [focus, setFocus] = useState(FOCUS_START);
  const [found, setFound] = useState<Kind[]>([]);
  const [last, setLast] = useState<Kind | "blurry" | null>(null);
  const swimmers = useRef<Swimmer[]>(start);
  /** Mijlocul imaginii; se scrie direct în desen, la fiecare cadru */
  const center = useRef<Point>({ x: 0, y: 0 });
  /** Cine e urmărit de microscop, până tragi imaginea */
  const followed = useRef<number | null>(null);
  const view = useRef<SVGSVGElement>(null);
  const nodes = useRef<Record<number, SVGGElement | null>>({});
  const body = useRef<SVGPathElement>(null);
  const drag = useRef<{ pointerId: number; from: Point; center: Point; moved: boolean } | null>(null);

  const perUm = (2 * VIEW.r) / FIELDS[power];
  const blur = blurAt(focus, sharp, power);

  // Mișcarea se scrie direct în desen, fără să redeseneze pagina la fiecare cadru
  const field = FIELDS[power];
  useEffect(() => {
    let before = performance.now();
    let frame = requestAnimationFrame(function next(now) {
      const dt = Math.min(0.05, Math.max(0, (now - before) / 1000));
      before = now;
      swimmers.current = swimmers.current.map((s) => swim(s, dt));
      for (const s of swimmers.current) {
        const sway = s.kind === "paramecium" ? Math.sin(now / 260 + s.id) * 7 : s.kind === "euglena" ? Math.sin(now / 160 + s.id) * 9 : 0;
        nodes.current[s.id]?.setAttribute("transform", `translate(${s.x} ${s.y}) rotate(${(s.heading * 180) / Math.PI + sway})`);
      }
      const target = swimmers.current.find(({ id }) => id === followed.current);
      if (target) {
        const near = Math.min(1, dt * 5);
        center.current = { x: center.current.x + (target.x - center.current.x) * near, y: center.current.y + (target.y - center.current.y) * near };
      }
      view.current?.setAttribute("viewBox", `${center.current.x - field / 2} ${center.current.y - field / 2} ${field} ${field}`);
      body.current?.setAttribute("d", amoebaPath(now / 1000));
      frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [field]);

  const down = (stage: Stage, e: PointerEvent) => {
    if (drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { pointerId: e.pointerId, from: stage.toStage({ x: e.clientX, y: e.clientY }), center: center.current, moved: false };
  };
  const move = (stage: Stage, e: PointerEvent) => {
    const d = drag.current;
    if (d?.pointerId !== e.pointerId) return;
    const at = stage.toStage({ x: e.clientX, y: e.clientY });
    if (!d.moved) {
      if (Math.hypot(at.x - d.from.x, at.y - d.from.y) < 8) return;
      d.moved = true;
      // Imaginea a mers mai departe după viețuitoare cât ai ținut degetul
      d.center = center.current;
      followed.current = null;
    }
    const next = { x: d.center.x - (at.x - d.from.x) / perUm, y: d.center.y - (at.y - d.from.y) / perUm };
    const far = Math.max(1, Math.hypot(next.x, next.y) / DROP);
    center.current = { x: next.x / far, y: next.y / far };
  };
  const up = (stage: Stage, e: PointerEvent) => {
    const d = drag.current;
    if (d?.pointerId !== e.pointerId) return;
    drag.current = null;
    if (d.moved || e.type !== "pointerup") return;
    const at = stage.toStage({ x: e.clientX, y: e.clientY });
    const hit = hitAt(swimmers.current, { x: center.current.x + (at.x - VIEW.x) / perUm, y: center.current.y + (at.y - VIEW.y) / perUm }, TOUCH / stage.scale / perUm);
    if (!hit) return setLast(null);
    if (blur > 1.5) return setLast("blurry");
    setLast(hit.kind);
    followed.current = hit.id;
    measures.work(hit.kind);
    setFound((all) => (all.includes(hit.kind) ? all : [...all, hit.kind]));
  };

  const { moves, color } = measures.entries[measures.row.id] ?? {};
  const say = !guess ? <>În picătură trăiesc trei viețuitoare. <strong>Care crezi că e cea mai rapidă?</strong></>
    : last === "blurry" ? <>E ceva acolo, dar nu e clar. Potrivește claritatea.</>
    : blur > 1.5 ? <>Fă imaginea clară cu bara de jos.</>
    : measures.full ? <>Tabelul e plin. Deschide fișa: cine e cea mai rapidă?</>
    : last && !(moves && color) ? <><strong>{KINDS[last].name}</strong>: cum se mișcă și ce culoare are?{power === 100 && <> Mărește la ×400.</>}</>
    : <>Atinge {found.length ? "altă viețuitoare" : "o viețuitoare"}. Trage imaginea ca să le cauți.</>;

  return (
    <BenchFrame
      onExit={() => navigate("/proba")}
      color="#26323a"
      dark
      say={say}
      head={guess && (
        <div className="pond-head"><div className="bench-choice" role="group" aria-label="Mărirea">
          {([100, 400] as const).map((p) => <button key={p} type="button" aria-pressed={p === power} onClick={() => setPower(p)}>×{p}</button>)}
        </div>
        <button type="button" className="bench-button" aria-pressed={measures.full} onClick={() => setAtSheet(true)}>Fișa</button></div>
      )}
      foot={!guess ? <Picks label="Care e cea mai rapidă?" options={KIND_IDS.map((id) => ({ id, text: KINDS[id].name }))} onPick={setGuess} />
        : found.length ? <RowBar measures={measures} />
        : <div className="measure-foot"><p>Aici scrii ce vezi, după ce atingi o viețuitoare.</p></div>}
      sheet={atSheet && guess && (
        <LessonSheet
          title="Picătura de baltă"
          variant={variant}
          onAnother={another}
          measures={measures}
          predicted={<>Cea mai rapidă e {KINDS[guess].name.toLowerCase()}.</>}
          heading="Ce am văzut la microscop"
          ask="Care s-a mișcat cel mai repede? Prin ce se deosebește euglena de celelalte două?"
          note={`Aici e un model: parameciul și euglena înoată de ${SLOWED} ori mai încet decât în realitate. Mărimile sunt la scară între ele.`}
          onRow={(id) => {
            // Un rând se deschide abia după ce ai găsit viețuitoarea
            if (found.includes(id as Kind)) {
              measures.work(id);
              setLast(id as Kind);
              followed.current = start.find(({ kind }) => kind === id)!.id;
            }
            setAtSheet(false);
          }}
          onClose={() => setAtSheet(false)}
        />
      )}
    >
      {(stage) => (
        <>
          <div className="pond-view" style={{ left: VIEW.x - VIEW.r, top: VIEW.y - VIEW.r, width: 2 * VIEW.r, height: 2 * VIEW.r }} onPointerDown={(e) => down(stage, e)} onPointerMove={(e) => move(stage, e)} onPointerUp={(e) => up(stage, e)} onPointerCancel={(e) => up(stage, e)}>
            <svg ref={view} viewBox="-900 -900 1800 1800" style={{ filter: blur > 0.2 ? `blur(${blur}px)` : undefined }} aria-hidden="true">
              <circle r={DROP * 1.5} fill="#dfeccf" />
              {/* Resturi de plante, ca să vezi că imaginea se mută */}
              {Array.from({ length: 26 }, (_, i) => <circle key={i} cx={Math.cos(i * 2.4) * 235 * Math.sqrt(i)} cy={Math.sin(i * 2.4) * 235 * Math.sqrt(i)} r={5 + (i % 4) * 4} fill={i % 3 ? "#b9c796" : "#a89a6c"} opacity="0.7" />)}
              {start.map(({ id, kind }) => (
                <g key={id} ref={(node) => { nodes.current[id] = node; }}>
                  {kind === "amoeba" ? <Amoeba path={body} /> : kind === "paramecium" ? <g transform={`scale(${KINDS.paramecium.length / 200})`}><Paramecium /></g> : <Euglena />}
                </g>
              ))}
            </svg>
          </div>
          <svg className="bench-art" aria-hidden="true">
            <circle cx={VIEW.x} cy={VIEW.y} r={VIEW.r + 2} fill="none" stroke="#0d1418" strokeWidth="6" />
            <text x="170" y="368" className="bench-text">Claritatea</text>
            {KIND_IDS.map((kind, i) => (
              <g key={kind} transform={`translate(${62 + i * 108} 446)`}>
                <circle r="11" cy="-12" fill={found.includes(kind) ? "#6ee7a0" : "none"} stroke="#fff" strokeWidth="2" />
                {found.includes(kind) && <path d="M-5 -12l4 4l7 -8" fill="none" stroke="#12262f" strokeWidth="3" />}
                <text y="17" className="bench-text">{found.includes(kind) ? KINDS[kind].name : "?"}</text>
              </g>
            ))}
            {/* După prezicere, altfel ar spune cine e rapid */}
            {guess && <text x="170" y="486" className="bench-text is-small">Aici, parameciul și euglena înoată de {SLOWED} ori mai încet.</text>}
          </svg>
          <input type="range" className="bench-slider" style={{ top: 374 }} min="0" max="100" value={focus} aria-label="Claritatea" onChange={(e) => { setFocus(Number(e.target.value)); if (last === "blurry") setLast(null); }} />
        </>
      )}
    </BenchFrame>
  );
}

/* Desenele sunt în µm, cu fața spre dreapta */

function Paramecium() {
  // Desenat la 200 µm, mărit la lungimea din model
  const shape = "M100 4C92 -22 40 -34 -20 -32C-72 -30 -100 -16 -100 2C-100 20 -66 32 -14 32C30 32 96 28 100 4Z";
  return (
    <>
      <path d={shape} className="pond-cilia" />
      <path d={shape} fill="#dcd8c4" stroke="#7c7a68" strokeWidth="3" />
      <path d="M62 -22Q22 -6 -8 8" fill="none" stroke="#8d8970" strokeWidth="6" strokeLinecap="round" />
      <ellipse cx="-22" cy="4" rx="24" ry="13" fill="#9a93a8" />
      <circle cx="66" cy="8" r="8" fill="#f6f7ee" stroke="#a5a28e" strokeWidth="2" />
      <circle cx="-72" cy="2" r="8" fill="#f6f7ee" stroke="#a5a28e" strokeWidth="2" />
    </>
  );
}

function Euglena() {
  return (
    <>
      <path d="M25 0q8 -7 14 0t14 0t12 0" fill="none" stroke="#4c6b35" strokeWidth="1.3" className="pond-flagellum" />
      <path d="M27 0C22 -7 8 -8 -4 -7C-16 -6 -22 -2 -28 0C-22 2 -16 6 -4 7C8 8 22 7 27 0Z" fill="#6fae3f" stroke="#3f6b22" strokeWidth="1.2" />
      <path d="M-12 -2h7M-2 3h8M2 -3h7" stroke="#3f7d22" strokeWidth="3" strokeLinecap="round" />
      <circle cx="20" cy="-1.5" r="2.2" fill="#d2391f" />
    </>
  );
}

function Amoeba({ path }: { path: RefObject<SVGPathElement | null> }) {
  return (
    <>
      <path ref={path} d={amoebaPath(0)} fill="#d5d3c3" fillOpacity="0.85" stroke="#8b8977" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="-22" cy="8" r="26" fill="#a49fb0" />
      <circle cx="58" cy="-18" r="17" fill="#f3f4ea" stroke="#a5a28e" strokeWidth="2" />
      <circle cx="28" cy="38" r="10" fill="#8aa05c" />
    </>
  );
}
