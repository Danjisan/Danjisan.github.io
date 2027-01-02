import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import BenchFrame from "../bench/BenchFrame";
import type { Point, Stage } from "../bench/stage";
import { useDrag, type DragPoint } from "../mechanics/useDrag";
import { LINKS, SPECIES, SPECIES_IDS, judge, linkOf, type Link, type SpeciesId, type Verdict } from "./deltaModel";
import "./biology.css";

const CARD = { width: 104, height: 74 };
const PLACES: Record<SpeciesId, Point> = {
  pelican: { x: 62, y: 60 },
  otter: { x: 278, y: 60 },
  pike: { x: 270, y: 226 },
  rudd: { x: 68, y: 300 },
  plants: { x: 170, y: 432 },
};

/** Unde iese linia din cartonaș, pe drumul spre `to` */
function edgeOf(from: Point, to: Point, gap = 6): Point {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const k = Math.min((CARD.width / 2 + gap) / Math.max(1e-6, Math.abs(dx)), (CARD.height / 2 + gap) / Math.max(1e-6, Math.abs(dy)));
  return { x: from.x + dx * Math.min(1, k), y: from.y + dy * Math.min(1, k) };
}
function arrow(from: Point, to: Point): string {
  const a = Math.atan2(to.y - from.y, to.x - from.x);
  const head = (side: number) => `${to.x - 14 * Math.cos(a + side)} ${to.y - 14 * Math.sin(a + side)}`;
  return `M${from.x} ${from.y}L${to.x} ${to.y}M${head(0.5)}L${to.x} ${to.y}L${head(-0.5)}`;
}

/** Proba Deltei: tragi săgeți de la hrană la cel care o mănâncă. */
export default function DeltaProba() {
  const navigate = useNavigate();
  const [found, setFound] = useState<Link[]>([]);
  const [chosen, setChosen] = useState<SpeciesId | null>(null);
  const [pull, setPull] = useState<{ from: SpeciesId; to: Point } | null>(null);
  const [last, setLast] = useState<{ verdict: Verdict; food: SpeciesId; eater: SpeciesId } | null>(null);
  const done = found.length === LINKS.length;

  const under = ({ x, y }: Point, except: SpeciesId): SpeciesId | null =>
    SPECIES_IDS.find((id) => id !== except && Math.abs(PLACES[id].x - x) < CARD.width / 2 + 10 && Math.abs(PLACES[id].y - y) < CARD.height / 2 + 10) ?? null;
  const link = (food: SpeciesId, eater: SpeciesId) => {
    const verdict = judge(found, food, eater);
    setLast({ verdict, food, eater });
    if (verdict === "right") setFound([...found, linkOf(food, eater)]);
  };
  const tap = (id: SpeciesId) => {
    if (chosen && chosen !== id) link(chosen, id);
    setChosen(chosen ? null : id);
    if (!chosen) setLast(null);
  };

  const say = (): ReactNode => {
    if (done) return <>Ai toate cele {LINKS.length} legături. Ce s-ar întâmpla fără știucă?</>;
    if (chosen) return <>{SPECIES[chosen].name}: atinge acum cine o mănâncă.</>;
    if (!last) return <>Trage o săgeată de la hrană la cel care o mănâncă.</>;
    if (last.verdict === "right") return <>Da. Ai găsit {found.length} din {LINKS.length} legături.</>;
    if (last.verdict === "again") return <>Pe asta o ai deja.</>;
    if (last.verdict === "reversed") return <>Invers: săgeata pleacă de la hrană.</>;
    return <>Aici, {SPECIES[last.eater].name.toLowerCase()} nu mănâncă {SPECIES[last.food].whom}.</>;
  };
  const target = pull && under(pull.to, pull.from);

  return (
    <BenchFrame
      onExit={() => navigate("/proba")}
      color="#bfe0dc"
      say={say()}
      head={found.length > 0 && <button type="button" className="bench-button" onClick={() => { setFound([]); setLast(null); setChosen(null); }}>De la capăt</button>}
    >
      {(stage) => (
        <>
          {SPECIES_IDS.map((id) => (
            <SpeciesCard
              key={id}
              id={id}
              stage={stage}
              chosen={chosen === id || pull?.from === id}
              target={target === id}
              onTap={() => tap(id)}
              onPull={(to) => {
                setChosen(null);
                setLast(null);
                setPull({ from: id, to });
              }}
              onRelease={(to) => {
                setPull(null);
                const eater = to && under(to, id);
                if (eater) link(id, eater);
              }}
            />
          ))}
          <svg className="bench-art" aria-hidden="true">
            {found.map((l) => {
              const [food, eater] = l.split(">") as [SpeciesId, SpeciesId];
              return <path key={l} className="delta-link" d={arrow(edgeOf(PLACES[food], PLACES[eater]), edgeOf(PLACES[eater], PLACES[food]))} />;
            })}
            {pull && <path className="delta-link is-pulled" d={arrow(edgeOf(PLACES[pull.from], pull.to), pull.to)} />}
            <text x="170" y="486" className="bench-text is-small">Aici e un model, cu doar câteva legături.</text>
          </svg>
        </>
      )}
    </BenchFrame>
  );
}

function SpeciesCard({ id, stage, chosen, target, onTap, onPull, onRelease }: {
  id: SpeciesId;
  stage: Stage;
  chosen: boolean;
  target: boolean;
  onTap: () => void;
  onPull: (to: Point) => void;
  /** `null` = gest întrerupt */
  onRelease: (to: Point | null) => void;
}) {
  // Vârful săgeții stă sub deget: ținta e un cartonaș mare, care se luminează
  const at = (point: DragPoint) => stage.toStage(point);
  const drag = useDrag({ onTap, onStart: (p) => onPull(at(p)), onMove: (p) => onPull(at(p)), onEnd: (p, dropped) => onRelease(dropped ? at(p) : null) });
  const { x, y } = PLACES[id];
  return (
    <button
      type="button"
      className={`delta-node${chosen ? " is-chosen" : ""}${target ? " is-target" : ""}`}
      aria-label={SPECIES[id].name}
      aria-pressed={chosen}
      style={{ ...CARD, transform: `translate(${x - CARD.width / 2}px, ${y - CARD.height / 2}px)` }}
      {...drag}
    >
      <svg width={CARD.width} height={CARD.height} viewBox="-52 -30 104 74" aria-hidden="true">
        {DRAWINGS[id]}
        <text y="37" className="bench-text">{SPECIES[id].name}</text>
      </svg>
    </button>
  );
}

const DRAWINGS: Record<SpeciesId, ReactNode> = {
  plants: (
    <g fill="none" stroke="#3f8f4a" strokeWidth="4" strokeLinecap="round">
      <path d="M-20 20C-26 4 -14 -4 -20 -22M0 20C6 2 -6 -6 0 -24M20 20C14 6 26 -4 20 -20" />
      <path d="M-20 6l-9 -7M-19 -6l9 -6M1 4l9 -7M-1 -9l-9 -6M20 5l9 -6M21 -7l-8 -6" />
    </g>
  ),
  rudd: (
    <g>
      <path d="M-30 0C-16 -20 12 -18 22 -2L36 -14V14L22 2C12 18 -16 18 -30 0Z" fill="#c9b26a" />
      <path d="M-4 14l4 9l9 -10M-2 -14l8 -9l7 11M36 -14V14L24 0Z" fill="#d8482f" />
      <circle cx="-19" cy="-3" r="3" fill="#1d1730" />
    </g>
  ),
  pike: (
    <g>
      <path d="M-46 3C-30 -6 -18 -12 6 -11C20 -10 26 -5 32 -2L45 -13V14L32 5C22 12 -18 14 -46 3Z" fill="#6f8f4e" />
      <path d="M14 -10l6 -8l7 12M14 11l6 7l7 -10" fill="#55733a" />
      <path d="M-14 -4h6M-2 -5h6M10 -3h6M-8 4h6M4 5h6" stroke="#dbe3a8" strokeWidth="3" strokeLinecap="round" />
      <circle cx="-25" cy="-4" r="2.6" fill="#1d1730" />
    </g>
  ),
  pelican: (
    <g>
      <path d="M-4 20C-14 14 34 -12 36 6C36 18 14 24 -4 20Z" fill="#f3f1ea" stroke="#9a968a" strokeWidth="2" />
      <path d="M2 14C-10 4 6 -8 -4 -18" fill="none" stroke="#9a968a" strokeWidth="11" strokeLinecap="round" />
      <path d="M2 14C-10 4 6 -8 -4 -18" fill="none" stroke="#f3f1ea" strokeWidth="7" strokeLinecap="round" />
      <path d="M-7 -21L-42 -6C-32 6 -14 2 -6 -13Z" fill="#f0a63c" stroke="#a8691a" strokeWidth="1.5" />
      <circle cx="-4" cy="-19" r="2.2" fill="#1d1730" />
    </g>
  ),
  otter: (
    <g>
      <path d="M-20 -6C0 -16 22 -6 28 6C36 8 42 12 46 19C34 20 28 18 22 16H-12C-20 14 -24 4 -20 -6Z" fill="#7a5136" />
      <circle cx="-23" cy="-8" r="12" fill="#7a5136" />
      <ellipse cx="-30" cy="-4" rx="8" ry="6" fill="#d9bd9c" />
      <circle cx="-36" cy="-6" r="2.6" fill="#1d1730" />
      <circle cx="-25" cy="-11" r="2" fill="#1d1730" />
      <circle cx="-15" cy="-17" r="4" fill="#5d3b26" />
      <path d="M-10 14v7M12 15v6" stroke="#5d3b26" strokeWidth="6" strokeLinecap="round" />
    </g>
  ),
};
