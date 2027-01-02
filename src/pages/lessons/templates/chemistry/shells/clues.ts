import { diceOf } from "../../bench/measure/variant";
import { outerOf, placeOf } from "./elementTable";
import { ELEMENTS, SHELL_LIMITS, configurationOf, elementAt, type Element } from "./shellModel";

/** „Cine e elementul?”: trei indicii ca în manual, altele la fiecare variantă, și ce e greșit într-un răspuns. */

/** `last` = câți electroni are pe ultimul strat; `z` = numărul atomic; `next` = un electron în plus față de cel dinainte */
export interface Clue {
  kind: "last" | "z" | "next";
  element: Element;
}

/** H și He nu urmează regula grupei, iar pe ceilalți elevul tocmai i-a comparat */
const KNOWN = ["H", "He", "Li", "Na", "K", "F", "Cl"];

/** Trei elemente cu număr diferit de electroni pe ultimul strat, măcar unul din perioada 2 și unul din perioada 3 */
export function cluesOf(variant: number): Clue[] {
  const { shuffled } = diceOf(variant);
  const pool = shuffled(ELEMENTS.filter(({ symbol }) => !KNOWN.includes(symbol)));
  const used: Element[] = [];
  const pick = (fits: (period: number) => boolean) => {
    used.push(pool.find(({ z }) => fits(placeOf(z).period) && used.every((e) => outerOf(e.z) !== outerOf(z)))!);
  };
  pick((period) => period === 2);
  pick((period) => period === 3);
  pick(() => true);
  const kinds: Clue["kind"][] = ["last", "z", "next"];
  return shuffled(used).map((element, i) => ({ kind: kinds[i], element }));
}

export function clueText({ kind, element: { z } }: Clue): string {
  if (kind === "z") return `Are Z = ${z}.`;
  if (kind === "last") return `Pe ultimul strat, al ${configurationOf(z).length}-lea, are ${outerOf(z)} electroni.`;
  return `Are un electron în plus față de ${elementAt(z - 1).name.toLowerCase()} (${configurationOf(z - 1).join(", ")}).`;
}

/** Același indiciu, pentru tabelul din fișă */
export function clueShort({ kind, element: { z } }: Clue): string {
  if (kind === "z") return `Z = ${z}`;
  if (kind === "last") return `${outerOf(z)} pe stratul ${configurationOf(z).length}`;
  return `${elementAt(z - 1).symbol} + 1 electron`;
}

/** `inner` = `shell` e un strat mai aproape de nucleu, cu loc liber; `clue` = nu se potrivește cu indiciul */
export type CountsProblem = { why: "inner"; shell: number } | { why: "clue" };

/** Straturile alese de elev, cu 0 unde nu a pus nimic. Dacă nu lipsește nimic în interior, contează doar câți sunt cu totul. */
export function checkCounts({ element: { z } }: Clue, counts: number[]): CountsProblem | null {
  const last = counts.reduce((at, n, shell) => (n > 0 ? shell : at), -1);
  const inner = SHELL_LIMITS.findIndex((limit, shell) => shell < last && counts[shell] < limit);
  if (inner >= 0) return { why: "inner", shell: inner };
  return counts.reduce((sum, n) => sum + n, 0) === z ? null : { why: "clue" };
}

/** Elevul a atins locul elementului `picked`. Întâi rândul, apoi coloana. */
export function checkPlace(z: number, picked: number): "period" | "group" | null {
  if (placeOf(z).period !== placeOf(picked).period) return "period";
  return z === picked ? null : "group";
}
