import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import BenchFrame from "../../bench/BenchFrame";
import Carry from "../../bench/Carry";
import LessonSheet from "../../bench/measure/LessonSheet";
import RowBar from "../../bench/measure/RowBar";
import { useMeasures } from "../../bench/measure/useMeasures";
import { useVariant } from "../../bench/measure/variant";
import { distance, type Point } from "../../bench/stage";
import { COLUMNS, LIGHT_TEXT, lightWith, nameOf, rowsOf, sampleOf, taskOf, type Light, type SampleId } from "./conductModel";

const REST: Point = { x: 262, y: 158 };
const spotAt = (i: number): Point => ({ x: 46 + (i % 4) * 83, y: i < 4 ? 262 : 392 });
const GLOW: Record<Light, number> = { off: 0, faint: 0.35, bright: 1 };
const DOT: Record<string, string> = { [LIGHT_TEXT.bright]: "#ff3b2a", [LIGHT_TEXT.faint]: "#d98a80", [LIGHT_TEXT.off]: "#fff" };

/** „Ce conduce curentul?”: prezici, pui electrozii în probă, te uiți la LED și scrii ce ai văzut. */
export default function ConductProba() {
  const { variant, another } = useVariant();
  // Altă variantă = lecția de la început
  return <Lesson key={variant} variant={variant} another={another} />;
}

function Lesson({ variant, another }: { variant: number; another: () => void }) {
  const navigate = useNavigate();
  const task = useMemo(() => taskOf(variant), [variant]);
  const measures = useMeasures(COLUMNS, useMemo(() => rowsOf(task), [task]));
  const [active, setActive] = useState(false);
  const [held, setHeld] = useState<Point | null>(null);
  const [atSheet, setAtSheet] = useState(false);

  // Proba la care lucrează: aleasă pe masă sau direct din rândul de jos
  const aimed = active || measures.open ? (measures.row.id as SampleId) : null;
  const placeOf = (id: SampleId) => spotAt(task.order.indexOf(id));
  const near = (at: Point): SampleId | null => {
    const best = task.order.reduce((a, b) => (distance(placeOf(b), at) < distance(placeOf(a), at) ? b : a));
    return distance(placeOf(best), at) < 52 ? best : null;
  };
  const dip = (id: SampleId | null) => {
    setActive(id !== null);
    if (!id) return measures.edit(null);
    measures.work(id);
    const { guess, seen } = measures.entries[id] ?? {};
    if (!guess || !seen) measures.edit(guess ? "seen" : "guess");
  };
  const written = aimed ? (measures.entries[aimed] ?? {}) : {};
  // Electrozii așteaptă până prezici
  const inside = aimed && written.guess ? aimed : null;
  /** Electrozii intră cu vârful în probă, deci mânerul stă mai sus */
  const at: Point = inside ? { x: placeOf(inside).x, y: placeOf(inside).y - 26 } : REST;
  const probe = held ?? at;
  const target = held && near({ x: held.x, y: held.y + 26 });
  const light: Light = inside && !held ? lightWith(inside, task) : "off";

  const say = measures.full ? <>Tabelul e plin. Deschide fișa: ce au în comun cele care conduc?</>
    : !aimed ? <>Alege o probă. Întâi prezici, apoi intră electrozii.</>
    : !written.guess ? <>{nameOf(aimed, task)}: <strong>conduce curentul?</strong></>
    : !written.seen ? <>{nameOf(aimed, task)}: cum e LED-ul?</>
    : <>Ai scris. Alege altă probă.</>;

  return (
    <BenchFrame
      onExit={() => navigate("/proba")}
      color="#cddce4"
      say={say}
      head={<button type="button" className="bench-button" aria-pressed={measures.full} onClick={() => setAtSheet(true)}>Fișa</button>}
      foot={<RowBar measures={measures} />}
      sheet={atSheet && (
        <LessonSheet
          title="Ce conduce curentul?"
          variant={variant}
          onAnother={another}
          measures={measures}
          heading="Ce am prezis și ce am văzut"
          ask="Ce probe conduc curentul? Praful alb e sare sau zahăr? De unde știi?"
          note="Aici e un model: LED-ul și apa de la robinet pot fi altfel în realitate. Nu încerca acasă cu apă sărată: poate ieși clor, un gaz toxic."
          onRow={(id) => {
            dip(id as SampleId);
            setAtSheet(false);
          }}
          onClose={() => setAtSheet(false)}
        />
      )}
    >
      {(stage) => (
        <>
          <svg className="bench-art" aria-hidden="true">
            {/* Bateria, rezistorul și LED-ul */}
            <rect x="14" y="52" width="74" height="46" rx="6" fill="#2f3947" />
            <rect x="14" y="52" width="24" height="46" rx="6" fill="#d9a441" />
            <text x="62" y="75" dy="0.35em" className="bench-text" style={{ fill: "#fff" }}>9 V</text>
            <path d="M51 52V28H118M158 28H207" fill="none" stroke="#b3321f" strokeWidth="3" />
            <rect x="118" y="20" width="40" height="16" rx="6" fill="#e8d3a8" stroke="#8a6a1e" />
            <path d="M127 20v16M135 20v16M145 20v16" stroke="#7a4b1e" strokeWidth="3" />
            <text x="138" y="54" className="bench-text is-small">rezistor</text>
            <circle cx="222" cy="28" r="42" fill="#ff5a4a" opacity={GLOW[light] * 0.35} />
            <circle cx="222" cy="28" r="27" fill="#ff7a5c" opacity={GLOW[light] * 0.6} />
            <circle cx="222" cy="28" r="15" fill={light === "bright" ? "#ff3b2a" : light === "faint" ? "#cf4a40" : "#8d5752"} stroke="#5b2a26" strokeWidth="2" />
            <circle cx="217" cy="23" r="4" fill="#fff" opacity={0.35 + GLOW[light] * 0.5} />
            <text x="222" y="62" className="bench-text is-small">LED</text>
            {task.order.map((id) => {
              const { x, y } = placeOf(id);
              const { name, look, color } = sampleOf(id, task);
              const result = measures.entries[id]?.seen;
              return (
                <g key={id} transform={`translate(${x} ${y})`}>
                  {target === id && <rect x="-39" y="-34" width="78" height="68" rx="12" fill="#ffcb3d" opacity="0.6" />}
                  {look === "metal" ? <rect x="-32" y="4" width="64" height="20" rx="3" fill={color} stroke="#7a4318" strokeWidth="1.5" />
                    : <path d={look === "liquid" ? "M-30 -10H30V24Q30 28 26 28H-26Q-30 28 -30 24Z" : "M-30 16Q-16 0 0 2T30 14V24Q30 28 26 28H-26Q-30 28 -30 24Z"} fill={color} stroke={look === "grains" ? "#a8a48f" : "none"} />}
                  {look !== "metal" && <path d="M-32 -26V24Q-32 30 -26 30H26Q32 30 32 24V-26" fill="none" stroke="#5f8296" strokeWidth="2.5" />}
                  <text y="46" className="bench-text is-small">{name[0]}<tspan x="0" dy="14">{name[1]}</tspan></text>
                  {result && (
                    <g transform={`translate(0 ${name[1] ? 74 : 60})`}>
                      <circle cx="-26" cy="0" r="6" fill={DOT[result]} stroke="#5b2a26" strokeWidth="1.5" />
                      <text x="6" dy="0.35em" className="bench-text is-small">{result}</text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
          {task.order.map((id) => {
            const { x, y } = placeOf(id);
            return <button key={id} type="button" className="bench-spot" aria-label={`${nameOf(id, task)}. Pune electrozii aici`} style={{ width: 76, height: 64, transform: `translate(${x - 38}px, ${y - 32}px)` }} onClick={() => dip(id)} />;
          })}
          <Carry stage={stage} label={inside ? `Electrozii, în ${nameOf(inside, task)}. Scoate-i` : "Electrozii, pe masă"} at={at} width={56} height={74} onTap={() => dip(null)} onMove={setHeld} onDrop={(tip) => dip(near({ x: tip.x, y: tip.y + 26 }))}>
            <path d="M-12 -8V36M12 -8V36" stroke="#4a5563" strokeWidth="5" strokeLinecap="round" />
            <rect x="-22" y="-32" width="44" height="26" rx="7" fill="#1f6f8b" stroke="#123f50" strokeWidth="1.5" />
          </Carry>
          {/* Firele urmează electrozii */}
          <svg className="bench-art" aria-hidden="true">
            <path d={`M237 28C300 28 ${probe.x + 14} ${probe.y - 90} ${probe.x + 12} ${probe.y - 32}`} fill="none" stroke="#b3321f" strokeWidth="3" />
            <path d={`M51 98C51 150 ${probe.x - 14} ${probe.y - 90} ${probe.x - 12} ${probe.y - 32}`} fill="none" stroke="#1d1730" strokeWidth="3" />
          </svg>
        </>
      )}
    </BenchFrame>
  );
}
