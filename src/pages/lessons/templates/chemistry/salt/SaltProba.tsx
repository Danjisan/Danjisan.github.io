import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import BenchFrame from "../../bench/BenchFrame";
import Carry from "../../bench/Carry";
import { distance, type Point } from "../../bench/stage";
import { CELLS, SIDE, countOf, emptyCrystal, firstFit, place, rejectionAt, type Ion, type Rejection } from "./saltModel";
import "../chemistry.css";
import "./salt.css";

const NA = { x: 78, y: 92 };
const CL = { x: 252, y: 92 };
const RINGS = [26, 47, 70];
/** Locul gol de pe ultimul strat al clorului, spre sodiu */
const GAP: Point = { x: CL.x - RINGS[2], y: CL.y };
const HOME: Point = { x: NA.x + RINGS[2], y: NA.y };

const PITCH = 48;
const GRID = { x: 98, y: 264 };
const cellPlace = (cell: number): Point => ({ x: GRID.x + (cell % SIDE) * PITCH, y: GRID.y + Math.floor(cell / SIDE) * PITCH });
const PILES: Record<Ion, Point> = { na: { x: 32, y: 336 }, cl: { x: 308, y: 336 } };
const NAMES: Record<Ion, string> = { na: "Na⁺", cl: "Cl⁻" };

const REASONS: Record<Rejection, string> = {
  taken: "Locul e ocupat.",
  repelled: "Sarcinile de același fel se resping. Pune-l lângă unul opus.",
  alone: "Aici nu-l atrage nimic. Pune-l lângă un ion cu sarcină opusă.",
};

/** Electronii unui strat, la distanțe egale, pornind de la un unghi */
const ring = (center: Point, r: number, n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => ({ x: center.x + r * Math.cos(from + (i * 2 * Math.PI) / n), y: center.y + r * Math.sin(from + (i * 2 * Math.PI) / n) }));
/** Al clorului: opt locuri, iar cel dinspre sodiu e gol */
const CL_OUTER = ring(CL, RINGS[2], 8, Math.PI).slice(1);
const FIXED = [...ring(NA, RINGS[0], 2, Math.PI / 2), ...ring(NA, RINGS[1], 8, Math.PI / 8), ...ring(CL, RINGS[0], 2, Math.PI / 2), ...ring(CL, RINGS[1], 8, Math.PI / 8), ...CL_OUTER];

function IonShape({ ion }: { ion: Ion }) {
  // Raportul razelor e cel real, cam 0,56
  return (
    <>
      <circle r={ion === "na" ? 15 : 27} className={`salt-${ion}`} stroke="#12262f" strokeWidth="1" />
      <text dy="0.35em" className="bench-text is-ion" style={{ fontSize: ion === "na" ? 11.5 : 16 }}>{NAMES[ion]}</text>
    </>
  );
}

/** Proba sării: muți electronul de la sodiu la clor, apoi așezi ionii în cristal. */
export default function SaltProba() {
  const navigate = useNavigate();
  const [given, setGiven] = useState(false);
  const [near, setNear] = useState(false);
  const [crystal, setCrystal] = useState(emptyCrystal);
  const [target, setTarget] = useState<number | null>(null);
  const [rejection, setRejection] = useState<Rejection | null>(null);
  const filled = CELLS - crystal.filter((c) => c === null).length;
  const done = filled === CELLS;

  const cellAt = (at: Point): number | null => {
    const cells = Array.from({ length: CELLS }, (_, i) => i);
    const best = cells.reduce((a, b) => (distance(cellPlace(b), at) < distance(cellPlace(a), at) ? b : a));
    return distance(cellPlace(best), at) < PITCH * 0.75 ? best : null;
  };
  const isAtChlorine = (at: Point) => distance(at, CL) < RINGS[2] + 26;
  const drop = (ion: Ion, cell: number | null) => {
    if (cell === null) return setRejection(null);
    const why = rejectionAt(crystal, cell, ion);
    setRejection(why);
    if (!why) setCrystal(place(crystal, cell, ion));
  };
  const restart = () => {
    setGiven(false);
    setCrystal(emptyCrystal());
    setRejection(null);
  };

  const say = (): ReactNode => {
    if (rejection) return REASONS[rejection];
    if (!given) return <>Sodiul are un singur electron pe ultimul strat. Dă-l clorului.</>;
    if (filled === 0) return <>Acum sunt ioni: Na⁺ și Cl⁻. Pune unul în cristal.</>;
    if (!done) return <>Continuă cristalul. Lângă ce ion stă fiecare?</>;
    return <>{countOf(crystal, "na")} Na⁺ și {countOf(crystal, "cl")} Cl⁻: câte unul la unul. Sarea nu are molecule.</>;
  };

  return (
    <BenchFrame
      onExit={() => navigate("/proba")}
      color="#1f3b4d"
      dark
      say={say()}
      head={given && <button type="button" className="bench-button" onClick={restart}>De la capăt</button>}
    >
      {(stage) => (
        <>
          <svg className="bench-art" aria-hidden="true">
            {([["na", NA, "Na", "11+"], ["cl", CL, "Cl", "17+"]] as const).map(([ion, c, symbol, charge]) => (
              <g key={ion} transform={`translate(${c.x} ${c.y})`}>
                {RINGS.map((r, i) => (i === 2 && ion === "na" && given ? null : <circle key={r} r={r} className={`salt-ring${near && ion === "cl" && i === 2 ? " is-target" : ""}`} />))}
                <circle r="17" className={`salt-${ion}`} />
                <text y="-3" dy="0.35em" className="bench-text is-ion" style={{ fontSize: 13 }}>{symbol}</text>
                <text y="8" dy="0.35em" className="bench-text is-ion" style={{ fontSize: 9.5 }}>{charge}</text>
                <text y="91" className="bench-text">{given ? NAMES[ion] : symbol}: {ion === "na" ? (given ? "2, 8" : "2, 8, 1") : given ? "2, 8, 8" : "2, 8, 7"}</text>
              </g>
            ))}
            {FIXED.map(({ x, y }, i) => <circle key={i} cx={x} cy={y} r="5.5" className="chem-electron" />)}
            {!given && <circle cx={GAP.x} cy={GAP.y} r="8" fill="none" stroke="#ffcb2e" strokeWidth="2" strokeDasharray="4 3" />}
            {given && (
              <>
                {crystal.map((ion, cell) => {
                  const { x, y } = cellPlace(cell);
                  return (
                    <g key={cell} transform={`translate(${x} ${y})`}>
                      {ion ? <IonShape ion={ion} /> : <rect x="-22" y="-22" width="44" height="44" rx="10" className={`salt-cell${target === cell ? " is-target" : ""}`} />}
                    </g>
                  );
                })}
                <text x="170" y="474" className="bench-text is-small">Un strat din cristal. Aici e un model, mărit mult.</text>
              </>
            )}
          </svg>
          <Carry
            stage={stage}
            label={given ? "Electronul, acum la clor. Dă-l înapoi sodiului" : "Electronul sodiului. Dă-l clorului"}
            at={given ? GAP : HOME}
            onTap={() => (given ? restart() : setGiven(true))}
            onMove={(at) => setNear(at !== null && isAtChlorine(at))}
            onDrop={(at) => {
              if (isAtChlorine(at)) setGiven(true);
              else if (filled === 0) setGiven(false);
            }}
          >
            <circle r="13" className="chem-electron-glow" />
            <circle r="8" className="chem-electron is-from-sodium" />
          </Carry>
          {given && !done && (["na", "cl"] as const).map((ion) => (
            <Carry
              key={ion}
              stage={stage}
              label={`Ion ${NAMES[ion]}. Pune-l în cristal`}
              at={PILES[ion]}
              width={58}
              height={58}
              onTap={() => drop(ion, firstFit(crystal, ion))}
              onMove={(at) => setTarget(at && cellAt(at))}
              onDrop={(at) => drop(ion, cellAt(at))}
            >
              <IonShape ion={ion} />
            </Carry>
          ))}
        </>
      )}
    </BenchFrame>
  );
}
