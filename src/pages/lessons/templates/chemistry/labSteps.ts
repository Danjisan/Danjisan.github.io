import { edgeOfCut } from "./cutting";
import { WATER_ML, type Entry, type Setup } from "./sodiumModel";

/** Pașii experimentului, fără React: ce ai făcut până acum și ce se poate face mai departe. */

export type Phase =
  | "show" // vezi reacția
  | "goggles"
  | "water"
  | "drops" // picăturile de indicator cad
  | "wet" // au căzut; aștepți să citească
  | "jar" // sodiul e în ulei; îl duci cu cleștele pe hârtie
  | "cut"
  | "carry" // duci bucata tăiată la pahar
  | "react"
  | "atoms" // aceeași reacție, la nivel de atomi
  | "burnt"; // ai pus mâna pe sodiu

export interface Lab {
  phase: Phase;
  waterMl: number;
  /** Unde ai tăiat, în cm de la vârf */
  cut: number;
  seed: number;
  /** Unde a căzut bucata în apă */
  entry: Entry;
  /** Bucata mare e deja pe hârtie */
  out: boolean;
  /** Unde te întorci după greșeală */
  back: "jar" | "carry";
}

export type Act =
  | { type: "begin" | "wear" | "drip" | "dripped" | "read" | "laid" | "recut" | "touch" | "retry" | "again" | "zoom" | "back" }
  | { type: "pour"; ml: number }
  | { type: "sliced"; cut: number }
  | { type: "splash"; seed: number; entry: Entry };

export const START: Lab = { phase: "show", waterMl: 0, cut: 0.75, seed: 0, entry: { x: 0, z: 0 }, out: false, back: "jar" };

export const snapWater = (ml: number) => Math.min(WATER_ML.max, Math.max(WATER_ML.min, Math.round(ml / WATER_ML.step) * WATER_ML.step));

/** O acțiune care nu se potrivește pasului curent nu schimbă nimic. */
export function step(lab: Lab, act: Act): Lab {
  const to = (phase: Phase, more: Partial<Lab> = {}): Lab => ({ ...lab, ...more, phase });
  switch (`${lab.phase}:${act.type}`) {
    case "show:begin":
      return to("goggles");
    case "goggles:wear":
      return to("water");
    case "water:pour":
      return act.type === "pour" ? to("water", { waterMl: snapWater(act.ml) }) : lab;
    case "water:drip":
      return lab.waterMl > 0 ? to("drops") : lab;
    case "drops:dripped":
      // A doua oară textul e cunoscut.
      return to(lab.out ? "cut" : "wet");
    case "wet:read":
      return to("jar");
    case "jar:laid":
      return to("cut", { out: true });
    case "cut:sliced":
      return act.type === "sliced" ? to("carry", { cut: act.cut }) : lab;
    case "carry:recut":
      return to("cut");
    case "carry:splash":
      return act.type === "splash" ? to("react", { seed: act.seed, entry: act.entry }) : lab;
    case "jar:touch":
    case "carry:touch":
      return to("burnt", { back: lab.phase === "jar" ? "jar" : "carry" });
    case "burnt:retry":
      return to(lab.back);
    case "react:zoom":
      return to("atoms");
    case "atoms:back":
      return to("react");
    case "react:again":
    case "atoms:again":
      return to("water", { waterMl: 0, seed: 0 });
    default:
      return lab;
  }
}

/** Reacția de la început: bucată destul de mare cât să ia foc și să pocnească, dar paharul rămâne întreg. */
export const SHOW_CUT = 1.55;
export const SHOW: Setup = { edgeMm: edgeOfCut(SHOW_CUT), waterMl: 120, paper: false, seed: 45 };

/** Pasul mare, pentru progresul de sus */
export const STAGE_OF: Record<Phase, number> = { show: 0, goggles: 1, water: 1, drops: 1, wet: 1, jar: 2, cut: 2, carry: 2, burnt: 2, react: 3, atoms: 4 };
export const STAGES = 5;
