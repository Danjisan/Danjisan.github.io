import { equationAt, ionsAt, partsOf, type Story } from "./atomStory";
import { smooth } from "./sodiumModel";

/**
 * Schema ca în manual: doi atomi de sodiu și două molecule de apă, cu nucleul și straturile de electroni.
 * Aceeași poveste ca în 3D: sodiul îi dă electronul galben oxigenului, iar hidrogenul care pleacă și-l ia pe al lui.
 * Electronii sunt identici; culoarea arată doar de la ce atom vine fiecare. Mărimile sunt ale desenului, nu cele reale.
 */

/** Ce trebuie să încapă pe ecran; mijlocul e la 0,0, iar y crește în jos */
export const FRAME = { width: 15, height: 17.6 };

const NA_SHELLS = [1.25, 2.1, 3];
const O_SHELLS = [1.05, 1.9];
const H_SHELL = 1.1;
/** Cât de departe stau electronii comuni de direcția legăturii */
const PAIR = 0.17;
/** De la oxigen la hidrogen: cercurile se suprapun puțin, unde stau electronii comuni */
const OH = 2.75;
const HH = 1.9;
const NA_X = -4;
const ROW_Y = 4.1;
const FIRST = (44 * Math.PI) / 180;
const SECOND = FIRST - (104.5 * Math.PI) / 180;

export interface Core {
  kind: "na" | "o" | "h";
  x: number;
  y: number;
  /** Straturile: rază și cât se vede */
  shells: { r: number; alpha: number }[];
  /** Lipsește = se vede de tot */
  alpha?: number;
}
export interface Electron {
  x: number;
  y: number;
  /** Al hidrogenului sau cel dat de sodiu; ceilalți rămân la atomul lor */
  from?: "sodium" | "hydrogen";
  alpha?: number;
}
export interface Name {
  x: number;
  y: number;
  text: string;
  /** Câți electroni are pe fiecare strat */
  shells?: string;
  alpha: number;
}
export interface Figure {
  cores: Core[];
  electrons: Electron[];
  names: Name[];
  /** Locuri goale: la oxigen, până vine electronul sodiului, și la hidrogenii singuri, până îl pun în comun pe al lor */
  gaps: { x: number; y: number; alpha: number; of: "oxygen" | "hydrogen" | "own" }[];
  /** Sarcina ionilor, pe marginea dinspre celălalt */
  charges: { x: number; y: number; sign: "+" | "−"; alpha: number }[];
  /** Ionii se atrag: săgeți una spre alta, între `from` și `to` */
  pulls: { from: number; to: number; y: number; alpha: number }[];
  /** Săgeata „iese ca gaz” */
  rising: { x: number; y: number; alpha: number };
  /** Tot desenul; lipsește = se vede de tot */
  alpha?: number;
  /** Cât e micșorat desenul; lipsește = 1 */
  scale?: number;
  /** Doar la explozie: ionii se resping, săgeți una de lângă alta */
  pushes?: { from: number; to: number; y: number; alpha: number }[];
  /* Doar la foc: căldura, treapta pe care urcă electronul și lumina pe care o dă */
  heat?: { x: number; y: number; r: number; alpha: number }[];
  steps?: { x: number; y: number; r: number; alpha: number }[];
  rays?: { x: number; y: number; angle: number; alpha: number }[];
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function schemeAt(story: Story, s: number): Figure {
  const event = story.pairs[0];
  const near = smooth(...event.approach, s);
  const left = smooth(...event.leave, s);
  const { parted, taken } = partsOf(event, s);
  const joined = smooth(...event.join, s);
  const gone = smooth(event.depart[0], ionsAt(story) + 2.5, s);
  const pulled = smooth(ionsAt(story) + 1, ionsAt(story) + 2.5, s);
  const solved = smooth(equationAt(story), equationAt(story) + 1, s);
  // La sfârșit ionii stau alături, dar nu se ating: n-au nimic în comun
  const naX = NA_X - 0.5 * gone;
  const cores: Core[] = [];
  const electrons: Electron[] = [];
  const names: Name[] = [];
  const charges: Figure["charges"] = [];
  const pulls: Figure["pulls"] = [];
  const gaps: Figure["gaps"] = [];
  const add = (x: number, y: number, from?: Electron["from"]) => electrons.push({ x, y, from });

  // H₂ e gaz: urcă și iese din imagine
  const out = smooth(ionsAt(story) + 2.5, ionsAt(story) + 7.5, s);
  const seen = 1 - smooth(0.25, 0.6, out);
  const gas = { x: mix(4.7, 5.1, gone), y: -2.8 * gone - 6.2 * out };
  // −1 = rândul de sus, 1 = cel de jos, în oglindă: hidrogenii care pleacă sunt spre mijloc
  for (const row of [-1, 1]) {
    const y = row * ROW_Y;
    /* Sodiul: 2, 8 și 1 electroni */
    cores.push({ kind: "na", x: naX, y, shells: NA_SHELLS.map((r, i) => ({ r, alpha: i === 2 ? 1 - left : 1 })) });
    for (const side of [-1, 1]) add(naX + side * NA_SHELLS[0], y);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 4;
      add(naX + NA_SHELLS[1] * Math.cos(a), y + NA_SHELLS[1] * Math.sin(a));
    }
    names.push({ x: naX - 0.3 - 0.5 * (1 - gone), y: y + row * 3.75, text: left > 0.5 ? "Na⁺" : "Na", shells: left > 0.5 ? "2, 8" : "2, 8, 1", alpha: 1 });

    /* Apa */
    const ox = mix(4.2, 1.05, near) + 0.35 * gone;
    const [plus, minus] = [naX + NA_SHELLS[1], ox - O_SHELLS[1]];
    charges.push({ x: plus, y, sign: "+", alpha: smooth(0.6, 1, left) }, { x: minus, y, sign: "−", alpha: smooth(0.6, 1, taken) });
    pulls.push({ from: plus + 0.55, to: minus - 0.55, y, alpha: pulled });
    const at = (angle: number, r: number) => ({ x: ox + r * Math.cos(angle), y: y - row * r * Math.sin(angle) });
    cores.push({ kind: "o", x: ox, y, shells: O_SHELLS.map((r) => ({ r, alpha: 1 })) });
    for (const angle of [Math.PI / 2, -Math.PI / 2]) {
      const p = at(angle, O_SHELLS[0]);
      add(p.x, p.y);
    }
    // Două perechi sunt doar ale oxigenului, două sunt puse în comun: un electron al lui, unul al hidrogenului
    const back = (FIRST + SECOND) / 2 + Math.PI;
    const edge = O_SHELLS[1] - 0.1;
    for (const angle of [back - 0.9 - PAIR, back - 0.9 + PAIR, back + 0.9 - PAIR, back + 0.9 + PAIR, FIRST - PAIR, SECOND + PAIR]) {
      const p = at(angle, edge);
      add(p.x, p.y);
    }
    const kept = at(SECOND - PAIR, edge);
    add(kept.x, kept.y, "hydrogen");
    const stays = at(SECOND, OH);
    cores.push({ kind: "h", ...stays, shells: [{ r: H_SHELL, alpha: 1 }] });
    names.push({ x: ox - 1.2, y: y + row * 2.75, text: taken > 0.5 ? "HO⁻" : "H₂O", alpha: 1 });

    /* Hidrogenul care pleacă își ia electronul; cei doi se leagă punându-i în comun */
    const start = at(FIRST, OH);
    const place = at(FIRST + PAIR, edge);
    const way = 0.55 * parted + 0.45 * joined;
    const h = { x: mix(start.x, gas.x, way), y: mix(start.y, gas.y + (row * HH) / 2, way) };
    cores.push({ kind: "h", ...h, shells: [{ r: H_SHELL, alpha: seen }], alpha: seen });
    // Electronul rămâne pe cercul lui și se întoarce spre celălalt hidrogen
    const [e0, e1] = [{ x: place.x - start.x, y: place.y - start.y }, { x: row * 0.28, y: (-row * HH) / 2 }];
    const turn = Math.atan2(e0.x * e1.y - e0.y * e1.x, e0.x * e1.x + e0.y * e1.y);
    const angle = Math.atan2(e0.y, e0.x) + turn * way;
    const r = mix(Math.hypot(e0.x, e0.y), Math.hypot(e1.x, e1.y), way);
    electrons.push({ x: h.x + r * Math.cos(angle), y: h.y + r * Math.sin(angle), from: "hydrogen", alpha: seen });
    // Lângă el, locul gol: exact unde ajunge electronul celuilalt hidrogen
    const empty = angle - 2 * Math.atan2(0.28, HH / 2) - 0.5 * (1 - joined);
    gaps.push({ x: h.x + r * Math.cos(empty), y: h.y + r * Math.sin(empty), alpha: smooth(0.5, 1, parted) * (1 - smooth(0.7, 1, joined)), of: "hydrogen" });
    names.push({ x: h.x + 1.7, y: h.y, text: "H", alpha: smooth(0.5, 1, parted) * (1 - smooth(0, 0.5, joined)) });
    gaps.push({ ...place, alpha: parted * (1 - taken), of: "oxygen" });

    /* Electronul galben: de pe marginea sodiului, pe lângă oxigen, până în locul rămas gol */
    const path = (k: number) => {
      const [go, enter] = [Math.min(1, k), Math.max(0, k - 1)];
      const r = mix(mix(ox - NA_X - NA_SHELLS[2], 2.75, Math.sqrt(go) * go), edge, enter);
      return at(mix(mix(Math.PI, 1.75, go), FIRST + PAIR, enter), r);
    };
    const now = path(left + taken);
    add(now.x, now.y, "sodium");
  }
  names.push({ x: gas.x, y: gas.y + 2.9, text: "H₂", alpha: joined * seen });
  names.push({ x: -1.6, y: 0, text: "2 NaOH", alpha: solved });
  return { cores, electrons, names, gaps, charges, pulls, rising: { x: gas.x + 1.7, y: gas.y, alpha: gone * seen } };
}
