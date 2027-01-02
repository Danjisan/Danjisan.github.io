import { useMemo, useState, type ReactNode } from "react";
import { invalidate } from "@react-three/fiber";
import SceneBubble from "../../garden/lessons/scene/SceneBubble";
import SceneNext from "../../garden/lessons/scene/SceneNext";
import { colorOf, type FreePart } from "../free/freeTable";
import { examine, isLantern, looseEnd, type ChallengeId, type Circuit, type Verdict } from "../free/mission";
import type { useFreeTable } from "../free/useFreeTable";

/** Pasul 1 din „Lanterna ta”: misiunea de pe masa liberă, provocările și ajutorul. La „Circuitul tău” (`free`), doar masa și provocările. Scena e în `FreeStage`. */

type Challenge = { name: string; goal: ReactNode; done: ReactNode };
const CHALLENGES: Record<ChallengeId, Challenge> = {
  both: {
    name: "2 butoane",
    goal: <>Pune două întrerupătoare, iar lumina să se aprindă <strong>doar când sunt apăsate amândouă.</strong></>,
    done: <>Sunt unul după altul, așa că unul singur deschis oprește tot drumul.</>,
  },
  dims: {
    name: "Reglaj",
    goal: <>Fă lumina <strong>mai slabă sau mai puternică</strong> din butonul portocaliu al potențiometrului.</>,
    done: <>Potențiometrul lungește drumul prin carbon, deci trece mai puțin curent.</>,
  },
  colors: {
    name: "2 culori",
    goal: <>Aprinde <strong>două culori deodată.</strong> Ce culoare o să aibă lumina lanternei?</>,
    done: <>În lanternă, cele două lumini se amestecă. O să vezi pe perete!</>,
  },
  series: {
    name: "6 baterii",
    goal: <>Leagă cele două suporturi <strong>unul după altul</strong>, fără să arzi nimic.</>,
    done: <>4,5 V și încă 4,5 V fac 9 V. De aceea curentul a avut nevoie de mai multă rezistență.</>,
  },
};
/** Fără lanternă, nu e nici lumina ei */
const FREE_COLORS: Challenge = {
  name: "2 culori",
  goal: <>Aprinde <strong>două culori deodată.</strong></>,
  done: <>Fiecare LED are drumul lui, cu destul curent pentru amândouă.</>,
};
const IDS = Object.keys(CHALLENGES) as ChallengeId[];

/** Ce s-a stricat, de ce și ce mai ai */
function broken(part: FreePart, spare: boolean): ReactNode {
  if (part.kind === "battery") {
    return spare
      ? <>Bateriile s-au golit: au dat tot curentul deodată. Acasă nu încerca, se încing tare! <strong>Folosește celălalt suport.</strong></>
      : <>Ai golit toate bateriile! Acasă nu încerca, se încing tare. <strong>Ia altă cutie.</strong></>;
  }
  if (part.kind === "pot") {
    const why = <>Potențiometrul s-a ars: la maximum nu mai oprește curentul.</>;
    return spare ? <>{why} <strong>Ia altul și pune și un rezistor pe drum.</strong></> : <>{why} <strong>Încearcă fără el sau ia altă cutie.</strong></>;
  }
  return spare
    ? <>LED-ul s-a ars și așa rămâne. <strong>Mai ai altele în cutie.</strong></>
    : <>Ai ars toate LED-urile! <strong>Ia altă cutie și încearcă din nou.</strong></>;
}

/** Ce urmează de făcut, după ce e deja pe masă */
function hint(circuit: Circuit, verdict: Verdict, end: ReturnType<typeof looseEnd>): ReactNode {
  const has = (kind: string) => circuit.parts.some((p) => p.at && !p.burned && p.kind.startsWith(kind));
  if (circuit.parts.some((p) => p.burned && circuit.edges.some((e) => e.from.nodeId === p.id || e.to.nodeId === p.id))) {
    return <>O piesă stricată ține drumul întrerupt. <strong>Pune-o în cutie și ia alta.</strong></>;
  }
  if (!has("battery")) return <>Începe cu bateriile: <strong>trage-le din cutie pe masă.</strong> Ele împing curentul.</>;
  if (!has("led-")) return <>Pune un LED bun, <strong>în ce culoare vrei.</strong></>;
  if (!has("resistor")) return <>Pune și <strong>un rezistor</strong>, ca LED-ul să nu se ardă.</>;
  if (!has("switch")) return <>Mai trebuie <strong>un întrerupător</strong>, ca s-o poți stinge.</>;
  if (isLantern(verdict)) return <>Drumul e gata. <strong>Mai apasă un întrerupător.</strong></>;
  if (verdict.burns) return <>Curentul trebuie să treacă <strong>și prin rezistor</strong>, înainte să ajungă înapoi la baterii.</>;
  if (verdict.lights) return <>Curentul ocolește întrerupătorul. <strong>Pune-l pe drum, între două piese.</strong></>;
  if (verdict.reversed) return <>LED-ul e invers: + al lui trebuie să fie spre + al bateriilor. <strong>Rotește-l de două ori.</strong></>;
  if (end) return <>Drumul se oprește la: {end.name.toLowerCase().replace("led", "LED")}. <strong>Trage un fir din capătul arătat.</strong></>;
  return <>Pornește cu degetul de la + și mergi pe fire până la −. <strong>Toate piesele trebuie să fie una după alta.</strong></>;
}

export function useMission(board: ReturnType<typeof useFreeTable>, { free = false } = {}) {
  const { parts, edges, run, hot, full } = board;
  // Butoanele apăsate și învârtite nu schimbă ce știe circuitul să facă, deci nu cer alt calcul.
  const key = JSON.stringify([parts.map((p) => (p.at ? [p.id, p.burned] : 0)), edges]);
  const verdict = useMemo(() => examine({ parts, edges }), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [helpAt, setHelpAt] = useState<string | null>(null);
  const [asked, setAsked] = useState<{ id: ChallengeId; at: string } | null>(null);
  const [done, setDone] = useState<ReadonlySet<ChallengeId>>(new Set());
  /** A mers măcar o dată: abia atunci apar provocările */
  const [proved, setProved] = useState(false);

  const lit = run.ledOn.size > 0;
  const works = isLantern(verdict);
  const ready = works && lit;
  const fresh = ready ? IDS.find((id) => verdict.can[id] && !done.has(id)) : undefined;
  if (fresh) {
    setDone(new Set([...done, ...IDS.filter((id) => verdict.can[id])]));
    // Prima reușită e misiunea; provocarea prinsă din mers primește doar steaua.
    if (proved) setAsked({ id: fresh, at: key });
  }
  if (ready && !proved) setProved(true);

  const helping = helpAt === key && !ready;
  const end = helping && !verdict.lights ? looseEnd({ parts, edges }) : null;
  const onTable = parts.filter((p) => p.at);
  const wired = (id: string) => edges.some((e) => e.from.nodeId === id || e.to.nodeId === id);

  const text = (): ReactNode => {
    if (full) return <>Nu mai e loc pe masă. <strong>Pune ceva înapoi în cutie.</strong></>;
    if (run.ledOvercurrent.size > 0) return <><strong>Prea mult curent!</strong> LED-ul se încinge.</>;
    if (parts.some((p) => p.kind === "pot" && hot.has(p.id))) return <><strong>Prea mult curent!</strong> Potențiometrul se încinge. <strong>Desfă repede un fir!</strong></>;
    if (run.shortCircuited) return <>Scurtcircuit! Curentul merge de la + la − fără nimic care să-l limiteze, iar bateriile se încing. <strong>Desfă repede un fir!</strong></>;
    if (helping) return hint({ parts, edges }, verdict, end);
    const bad = onTable.find((p) => p.burned && wired(p.id));
    if (bad) return broken(bad, parts.some((p) => !p.burned && (colorOf(bad.kind) ? colorOf(p.kind) !== null : p.kind === bad.kind)));
    if (asked?.at === key) {
      const { goal, done: after } = free && asked.id === "colors" ? FREE_COLORS : CHALLENGES[asked.id];
      return done.has(asked.id) ? <><strong>Ai reușit!</strong> {after}</> : goal;
    }
    if (ready) return <>Merge! Se aprinde și se stinge din buton. <strong>{free ? "Mai încearcă ceva sau alege o provocare." : "Strânge lanterna sau încearcă o provocare."}</strong></>;
    if (works) {
      return onTable.filter((p) => p.kind === "switch" && wired(p.id)).length > 1
        ? <>Acum e stinsă. <strong>Apasă întrerupătoarele și vezi când se aprinde.</strong></>
        : <>Acum e stinsă. <strong>Apasă întrerupătorul.</strong></>;
    }
    if (lit && verdict.burns) return <>Luminează, dar nu e sigură: din butoane, curentul poate să crească prea mult. <strong>Mai pune un rezistor pe drum.</strong></>;
    if (lit) return <>Luminează! Dar cum o stingi? <strong>Pune și un întrerupător pe drum.</strong></>;
    if (free && onTable.length < 2) return <>Masa e a ta. <strong>Trage piese din cutie și leagă-le cum vrei.</strong></>;
    if (onTable.length < 2) return <>Fă-ți lanterna ta! Trebuie să se aprindă și să se stingă din buton. <strong>Trage din cutie ce ai nevoie.</strong></>;
    if (edges.length === 0) return <>Pune ce mai ai nevoie. Apoi, ca să le legi, <strong>trage un fir de la un capăt auriu la altul.</strong></>;
    return <>Leagă piesele, ca lumina să se aprindă din buton. <strong>Atinge o piesă ca s-o rotești.</strong></>;
  };

  return {
    ready, proved, done, mark: end?.terminal ?? null, text: text(),
    asked: asked?.at === key ? asked.id : null,
    help: () => {
      setHelpAt(key);
      invalidate();
    },
    ask: (id: ChallengeId) => {
      setHelpAt(null);
      setAsked({ id, at: key });
    },
  };
}

type Mission = ReturnType<typeof useMission>;

export function BuildTop({ mission }: { mission: Mission }) {
  return (
    <>
      <SceneBubble>{mission.text}</SceneBubble>
      {mission.proved && (
        <div className="c3d-dares" role="group" aria-label="Provocări">
          {IDS.map((id) => (
            <button key={id} type="button" aria-pressed={mission.asked === id} data-done={mission.done.has(id)} onClick={() => mission.ask(id)}>
              {mission.done.has(id) ? "★" : "☆"} {CHALLENGES[id].name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export function BuildBottom({ board, mission, onPack, onHome }: { board: ReturnType<typeof useFreeTable>; mission: Mission; /** Lipsește la „Circuitul tău”: nu e nimic de strâns */ onPack?: () => void; /** Vederea de la început, când masa se golește */ onHome: () => void }) {
  const { chosen, parts, undo } = board;
  const thenHome = (act: () => void) => () => {
    act();
    onHome();
  };
  const burned = parts.some((p) => p.burned);
  // Fără baterii sau LED-uri bune nu se mai poate aprinde nimic.
  const stuck = [parts.filter((p) => p.kind === "battery"), parts.filter((p) => colorOf(p.kind))].some((group) => group.every((p) => p.burned));
  const messy = parts.filter((p) => p.at).length > 1;
  const left = chosen ? { label: "În cutie", act: () => board.putBack(chosen) }
    : undo ? { label: "Pune la loc", act: undo }
      : messy && !stuck ? { label: "Golește masa", act: thenHome(board.clear) }
        : burned ? { label: "Ia altă cutie", act: thenHome(board.restart) } : null;
  return (
    // Un singur rând, mereu la fel de înalt: masa nu se mișcă sub deget când se schimbă butoanele.
    <div className="scene-row c3d-build">
      {left ? <button type="button" className="scene-quiet" onClick={left.act}>{left.label}</button> : <span />}
      {mission.ready && onPack ? <SceneNext label="Strânge lanterna" onClick={onPack} /> : mission.ready ? <span /> : <button type="button" className="scene-quiet" onClick={mission.help}>Ajută-mă</button>}
    </div>
  );
}
