import { useState, type PointerEvent, type ReactNode } from "react";
import Carry from "../../bench/Carry";
import type { Point, Stage } from "../../bench/stage";
import AtomDrawing, { ElectronMark } from "./AtomDrawing";
import PeriodicTable from "./PeriodicTable";
import StepFrame from "./StepFrame";
import { groupText, outerOf, placeOf } from "./elementTable";
import { ATOM, WAITING, spotAt } from "./shellLayout";
import { MAX_Z, SHELL_LIMITS, configurationOf, countsOf, elementAt, refusalAt, type Refusal } from "./shellModel";

/** Li, Na, K: aici începe un strat nou, deci electronul îl pune elevul */
const STOPS = [3, 11, 19];

type Problem = { shell: number; refusal: Refusal } | "nucleus" | "how";

function reason(problem: Problem, symbol: string): ReactNode {
  if (problem === "nucleus") return <>Electronii stau pe straturi, nu în nucleu.</>;
  if (problem === "how") return <>Trage electronul pe un strat sau atinge stratul.</>;
  const { why, shell } = problem.refusal;
  if (why === "stable") return <>Stratul 3 e stabil cu 8. La {symbol}, electronul merge mai departe.</>;
  if (why === "full") return <>Pe stratul {shell + 1} încap cel mult {SHELL_LIMITS[shell]} electroni.</>;
  return <>Mai e loc pe stratul {shell + 1}, mai aproape de nucleu.</>;
}

/** Ce are nou elementul care tocmai și-a ocupat locul */
function news(z: number): ReactNode {
  if (z === 2) return <>H și He sunt la locul lor. Apasă butonul: unde apare următorul?</>;
  const { subject } = elementAt(z);
  const { group, period } = placeOf(z);
  if (STOPS.includes(z)) return <><strong>Strat nou, rând nou!</strong> {subject} începe perioada {period}, în grupa {groupText(group)}.</>;
  if (z === 10) return <>{subject} are 8 pe ultimul strat, care e plin: grupa {groupText(group)}.</>;
  if (z === 18) return <>{subject} are 8 pe ultimul strat, deci e stabil: grupa {groupText(group)}.</>;
  return <>{subject} are {outerOf(z)} pe ultimul strat: grupa {groupText(group)}, perioada {period}.</>;
}

/** Pasul 1: de la heliu la calciu, câte un proton și un electron. */
export default function BuildStep({ onDone }: { onDone: () => void }) {
  const [z, setZ] = useState(2);
  /** Electronul nou așteaptă lângă atom */
  const [waiting, setWaiting] = useState(false);
  const [target, setTarget] = useState<number | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const counts = countsOf(waiting ? z - 1 : z);
  const { symbol, name } = elementAt(z);

  const shellAt = (at: Point) => {
    const spot = spotAt(ATOM, at);
    return spot.on === "shell" ? spot.shell : null;
  };
  const put = (shell: number) => {
    if (!waiting) return;
    const refusal = refusalAt(counts, shell);
    setProblem(refusal && { shell, refusal });
    if (!refusal) setWaiting(false);
  };
  const drop = (at: Point) => {
    const spot = spotAt(ATOM, at);
    if (spot.on === "shell") put(spot.shell);
    else if (spot.on === "nucleus") setProblem("nucleus");
  };
  const add = () => {
    setZ(z + 1);
    setWaiting(STOPS.includes(z + 1));
    setProblem(null);
  };
  const tap = (stage: Stage, e: PointerEvent) => {
    const shell = shellAt(stage.toStage({ x: e.clientX, y: e.clientY }));
    if (shell !== null) put(shell);
  };

  return (
    <StepFrame
      step={1}
      name="umpli tabelul"
      say={problem ? reason(problem, symbol) : waiting ? <>{name}: a venit încă un electron. <strong>Pe ce strat merge?</strong> Trage-l acolo.</> : news(z)}
    >
      {(stage) => (
        <>
          {/* Nu `onClick`: după o tragere, telefonul poate înghiți clicul următoarei atingeri */}
          <div className="shells-space" onPointerUp={(e) => tap(stage, e)} />
          <svg className="bench-art" aria-hidden="true">
            <AtomDrawing layout={ATOM} counts={counts} symbol={symbol} charge={`${z}+`} target={target} refused={problem && typeof problem === "object" ? problem.shell : null} />
            <text x="4" y="18" className="shells-name">{name}</text>
            {!waiting && <text x="336" y="18" className="shells-name is-right">{configurationOf(z).join(", ")}</text>}
            <text x="4" y="276" className="shells-model">Model: mărimile</text>
            <text x="4" y="291" className="shells-model">nu sunt reale.</text>
          </svg>
          {waiting && (
            <>
              {/* Degetul atinge direct cercul; butoanele sunt pentru tastatură și pentru cititorul de ecran */}
              {ATOM.radii.map((r, shell) => (
                <button key={shell} type="button" className="shells-pick" aria-label={`Pune electronul pe stratul ${shell + 1}`} style={{ left: ATOM.center.x, top: ATOM.center.y - r }} onClick={() => put(shell)} />
              ))}
              <Carry stage={stage} label="Electronul nou" at={WAITING} onTap={() => setProblem("how")} onMove={(at) => setTarget(at && shellAt(at))} onDrop={drop}>
                <circle r="15" className="shells-halo" />
                <ElectronMark radius={ATOM.electron} />
              </Carry>
            </>
          )}
          <PeriodicTable
            shown={(other) => other < z || (other === z && !waiting)}
            fresh={waiting || z === 2 ? undefined : z}
            action={z === MAX_Z
              ? <button type="button" onClick={onDone}>Compară o coloană</button>
              : <button type="button" disabled={waiting} onClick={add}>+1 proton, +1 electron</button>}
          />
        </>
      )}
    </StepFrame>
  );
}
