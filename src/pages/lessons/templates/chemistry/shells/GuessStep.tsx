import { useMemo, useState, type ReactNode } from "react";
import LessonSheet from "../../bench/measure/LessonSheet";
import { isFull, type Column, type Row } from "../../bench/measure/table";
import { useMeasures } from "../../bench/measure/useMeasures";
import AtomDrawing from "./AtomDrawing";
import PeriodicTable from "./PeriodicTable";
import StepFrame from "./StepFrame";
import { checkCounts, checkPlace, clueShort, clueText, cluesOf, type Clue, type CountsProblem } from "./clues";
import { groupText, outerOf, placeOf } from "./elementTable";
import { ATOM } from "./shellLayout";
import { SEATS, SHELL_LIMITS, STABLE_SHELL, configurationOf } from "./shellModel";

const COLUMNS: Column[] = [
  { key: "clue", name: "Indiciul", unit: "", within: 0, help: "" },
  { key: "shells", name: "Straturile", unit: "", within: 0, help: "" },
  { key: "group", name: "Grupa", unit: "", within: 0, help: "" },
  { key: "period", name: "Perioada", unit: "", within: 0, help: "" },
];

/** Cât a aflat elevul despre un element: `shells` = pune electronii, `place` = îi caută locul, `found` = gata */
interface Try {
  counts: number[];
  stage: "shells" | "place" | "found";
}

function countsHint({ kind, element: { z } }: Clue, problem: CountsProblem, counts: number[]): ReactNode {
  if (problem.why === "inner") return <>Mai e loc pe stratul {problem.shell + 1}, mai aproape de nucleu.</>;
  const total = counts.reduce((sum, n) => sum + n, 0);
  if (kind === "z") return <>Ai pus {total} din {z}. Z spune câți protoni are și tot atâția electroni.</>;
  if (kind === "next") return <>Ai pus {total}. Elementul dinainte are {z - 1}, iar acesta are unul în plus.</>;
  return <>Indiciul cere {outerOf(z)} pe stratul {configurationOf(z).length}, care e ultimul. Pune atâția.</>;
}

/** Pasul 3: trei indicii; elevul pune electronii pe straturi, apoi atinge locul în tabelul gol. */
export default function GuessStep({ variant, another }: { variant: number; another: () => void }) {
  const clues = useMemo(() => cluesOf(variant), [variant]);
  const [tries, setTries] = useState<Try[]>(() => clues.map(() => ({ counts: [0, 0, 0, 0], stage: "shells" })));
  const [now, setNow] = useState(0);
  const [hint, setHint] = useState<ReactNode>(null);
  const [atSheet, setAtSheet] = useState(false);
  const clue = clues[now];
  const { element } = clue;
  const { counts, stage } = tries[now];
  const { group, period } = placeOf(element.z);
  const change = (next: Partial<Try>) => setTries(tries.map((t, i) => (i === now ? { ...t, ...next } : t)));
  const go = (index: number) => {
    setNow(index);
    setHint(null);
  };

  const step = (shell: number, by: 1 | -1) => {
    const most = shell === STABLE_SHELL + 1 ? SEATS[shell] : SHELL_LIMITS[shell];
    const next = counts[shell] + by;
    if (next < 0) return;
    if (next > most) {
      setHint(shell === STABLE_SHELL ? <>La primele 20 de elemente, stratul 3 e stabil cu 8.</> : <>Pe stratul {shell + 1} încap cel mult {most} electroni.</>);
      return;
    }
    setHint(null);
    change({ counts: counts.map((n, i) => (i === shell ? next : n)) });
  };
  const check = () => {
    const problem = checkCounts(clue, counts);
    setHint(problem && countsHint(clue, problem, counts));
    if (!problem) change({ stage: "place" });
  };
  const place = (picked: number) => {
    const problem = checkPlace(element.z, picked);
    setHint(problem === "period" ? <>Are electroni pe {period} straturi. Compară cu numărul rândului.</>
      : problem === "group" ? <>Are {outerOf(element.z)} pe ultimul strat. Li, cu 1, e în grupa 1, iar F, cu 7, e în grupa 17.</>
      : null);
    if (!problem) change({ stage: "found" });
  };

  // Fișa comună, cu ce a aflat elevul
  const rows: Row[] = clues.map(({ element: { symbol } }, i) => ({ id: String(i), tag: tries[i].stage === "found" ? symbol : String(i + 1), name: "", expect: {} }));
  const measures = useMeasures(COLUMNS, rows);
  const entries = Object.fromEntries(clues.map((c, i) => {
    const at = placeOf(c.element.z);
    const found = tries[i].stage === "found";
    return [String(i), {
      clue: clueShort(c),
      ...(tries[i].stage !== "shells" && { shells: configurationOf(c.element.z).join(", ") }),
      ...(found && { group: groupText(at.group), period: String(at.period) }),
    }];
  }));
  const full = isFull(COLUMNS, rows, entries);
  const left = tries.findIndex((t) => t.stage !== "found");

  const say = hint ? hint
    : stage === "shells" ? <><strong>{clueText(clue)}</strong> Pune-i pe straturi.</>
    : stage === "place" ? <>Corect: {configurationOf(element.z).join(", ")}. <strong>Acum atinge locul lui în tabel.</strong></>
    : <><strong>E {element.subject.toLowerCase()}!</strong> Grupa {groupText(group)}, perioada {period}.</>;

  return (
    <StepFrame
      step={3}
      name={`elementul ${now + 1} din 3`}
      say={say}
      head={<button type="button" className="bench-button" aria-pressed={full} onClick={() => setAtSheet(true)}>Fișa</button>}
      sheet={atSheet && (
        <LessonSheet
          title="Electronii pe straturi"
          variant={variant}
          onAnother={another}
          measures={{ ...measures, entries, full }}
          heading="Cele trei elemente"
          ask="Cum afli grupa și perioada unui element, dacă știi câți electroni are pe fiecare strat?"
          note="Aici e un model: electronii nu se mișcă pe cercuri, iar mărimile nu sunt cele reale. Heliul e o excepție: are 2 electroni, dar stă în grupa 18 (VIIIA)."
          onRow={(id) => {
            go(Number(id));
            setAtSheet(false);
          }}
          onClose={() => setAtSheet(false)}
        />
      )}
    >
      {() => (
        <>
          <svg className="bench-art" aria-hidden="true">
            <AtomDrawing layout={ATOM} counts={counts} symbol={stage === "found" ? element.symbol : "?"} charge={stage === "found" || clue.kind === "z" ? `${element.z}+` : undefined} />
            {stage === "found" && <text x="4" y="18" className="shells-name">{element.name}</text>}
            {/* Indiciul rămâne la vedere și când bula spune altceva */}
            <text x="336" y="18" className="shells-name is-right">{clueShort(clue)}</text>
            <text x="4" y="276" className="shells-model">Model: mărimile</text>
            <text x="4" y="291" className="shells-model">nu sunt reale.</text>
          </svg>
          {stage === "shells" ? (
            <div className="shells-steppers">
              {counts.map((n, shell) => (
                <div key={shell} role="group" aria-label={`Stratul ${shell + 1}`}>
                  <span>Stratul {shell + 1}</span>
                  <button type="button" aria-label={`Scoate un electron de pe stratul ${shell + 1}`} disabled={n === 0} onClick={() => step(shell, -1)}>−</button>
                  <output>{n}</output>
                  <button type="button" aria-label={`Pune un electron pe stratul ${shell + 1}`} onClick={() => step(shell, 1)}>+</button>
                </div>
              ))}
              <button type="button" className="shells-check" onClick={check}>Verifică</button>
            </div>
          ) : (
            <PeriodicTable
              shown={(z) => clues.some((c, i) => c.element.z === z && tries[i].stage === "found")}
              fresh={stage === "found" ? element.z : undefined}
              onPick={stage === "place" ? place : undefined}
              action={stage === "found" && (left < 0
                ? <button type="button" onClick={() => setAtSheet(true)}>Deschide fișa</button>
                : <button type="button" onClick={() => go(left)}>Următorul element</button>)}
            />
          )}
        </>
      )}
    </StepFrame>
  );
}
