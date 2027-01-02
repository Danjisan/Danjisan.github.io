import { useState } from "react";
import AtomDrawing from "./AtomDrawing";
import PeriodicTable from "./PeriodicTable";
import StepFrame from "./StepFrame";
import { atomLayout } from "./shellLayout";
import { configurationOf, countsOf, elementAt } from "./shellModel";

const ALKALI = [3, 11, 19];
const HALOGENS = [9, 17];

const CHOICES = [
  { id: "shells", text: "Câte straturi au" },
  { id: "outer", text: "Câți electroni au pe ultimul strat" },
  { id: "all", text: "Câți electroni au în total" },
] as const;
type Choice = (typeof CHOICES)[number]["id"];

/** Pasul 2: Li, Na și K unul lângă altul, apoi F și Cl. */
export default function CompareStep({ onDone }: { onDone: () => void }) {
  const [seen, setSeen] = useState<number[]>([]);
  const [choice, setChoice] = useState<Choice | null>(null);
  const known = choice === "outer";
  const second = seen.some((z) => HALOGENS.includes(z));
  const column = second ? HALOGENS : ALKALI;
  const left = (known ? HALOGENS : ALKALI).filter((z) => !seen.includes(z));
  const asking = left.length === 0 && !known;

  const say = asking
    ? choice === "shells" ? <>Numără cercurile: Li are 2, Na are 3, K are 4.</>
      : choice === "all" ? <>În total au 3, 11 și 19. Uită-te doar la ultimul strat.</>
      : <><strong>Ce au la fel Li, Na și K?</strong></>
    : !known ? <>Atinge în tabel Li, Na și K. Caută ce au la fel.</>
    : !second ? <>Da: câte 1 pe ultimul strat. De asta stau în grupa 1. Atinge și F, și Cl.</>
    : left.length ? <>Acum și {elementAt(left[0]).symbol}.</>
    : <>F și Cl au câte 7 pe ultimul strat. De asta stau în aceeași grupă, 17 (VIIA).</>;

  return (
    <StepFrame step={2} name="compari coloanele" say={say}>
      {() => (
        <>
          <svg className="bench-art" aria-hidden="true">
            {column.map((z, i) => {
              const x = 170 + (i - (column.length - 1) / 2) * 114;
              return seen.includes(z) ? (
                <g key={z}>
                  <AtomDrawing layout={atomLayout({ x, y: 58 }, 48)} counts={countsOf(z)} small marked={known} />
                  <text x={x} y="130" className="shells-name is-middle">{elementAt(z).symbol}</text>
                  <text x={x} y="149" className="shells-name is-middle">{configurationOf(z).join(", ")}</text>
                </g>
              ) : (
                <g key={z}>
                  <circle cx={x} cy="58" r="48" className="chem-shell is-empty" />
                  <text x={x} y="64" className="shells-name is-middle">{elementAt(z).symbol}</text>
                </g>
              );
            })}
          </svg>
          {asking && (
            <div className="shells-choices" role="group" aria-label="Ce au la fel Li, Na și K?">
              {CHOICES.map(({ id, text }) => <button key={id} type="button" aria-pressed={choice === id} onClick={() => setChoice(id)}>{text}</button>)}
            </div>
          )}
          <PeriodicTable
            shown={() => true}
            targets={left}
            onPick={left.length ? (z) => setSeen([...seen, z]) : undefined}
            action={known && left.length === 0 && <button type="button" onClick={onDone}>Cine e elementul?</button>}
          />
        </>
      )}
    </StepFrame>
  );
}
