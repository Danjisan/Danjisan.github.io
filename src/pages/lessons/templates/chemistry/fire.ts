import type { Core, Electron, Figure, Name } from "./scheme";
import { smooth, timelineOf, type Setup } from "./sodiumModel";

/**
 * Focul, ca schemă: 2 H₂ + O₂ → 2 H₂O, apoi de ce e flacăra galbenă.
 * Simplificat: în flacără atomii se leagă prin mai mulți pași rapizi, nu toți odată.
 */

export type FireBeat = "air" | "break" | "water" | "heat" | "yellow";
const LASTS: [FireBeat, number][] = [["air", 7], ["break", 8], ["water", 9], ["heat", 8], ["yellow", 13]];
let total = 0;
export const FIRE_BEATS = LASTS.map(([beat, lasts]) => ({ beat, from: total, to: (total += lasts) }));
export const FIRE_END = total;
export const fireBeatAt = (s: number): FireBeat => (FIRE_BEATS.find((b) => s < b.to) ?? FIRE_BEATS[FIRE_BEATS.length - 1]).beat;
const startOf = (beat: FireBeat) => FIRE_BEATS.find((b) => b.beat === beat)!.from;

/** Un experiment care ia foc fără să explodeze, pentru paharul mic, când al tău nu a luat foc */
export const FIRE_SETUP: Setup = { edgeMm: 7, waterMl: 100, paper: true, seed: 3 };

/** Ce oră e în pahar: se aprinde când se rup legăturile, apoi arde până aproape de sfârșit */
export function fireLabTime(setup: Setup, s: number): number {
  const { ignite, burst, gone } = timelineOf(setup);
  if (ignite === null) return gone;
  const lasts = (burst ?? gone) - ignite;
  const lit = startOf("break") + 2;
  if (s < lit) return ignite - 0.4 + (0.4 * s) / lit;
  return ignite + (0.75 * lasts * (s - lit)) / (FIRE_END - lit);
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const deg = Math.PI / 180;
const O_SHELLS = [1.05, 1.9];
const O_EDGE = 1.8;
const H_SHELL = 1.1;
const OH = 2.75;
const HALF = 52.25 * deg;
/** Unde stau pe oxigen electronul lui și cel al hidrogenului, în legătură */
const OWN = HALF - 9.75 * deg;
const GUEST = HALF + 9.75 * deg;
const O_X = 3.7;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function moleculesAt(s: number): Figure {
  const [apart, meet, blaze] = [startOf("break"), startOf("water"), startOf("heat")];
  const bump = smooth(1.3, 3.5, s) * (1 - smooth(3.5, 5.7, s));
  const hot = smooth(apart + 0.3, apart + 2, s);
  const broken = smooth(apart + 2, apart + 5.5, s);
  const joined = smooth(meet + 1, meet + 5.5, s);
  const blazing = smooth(blaze, blaze + 1.5, s);
  const shake = 0.1 * hot * (1 - joined) + 0.08 * blazing;
  const [cores, electrons, names, gaps]: [Core[], Electron[], Name[], Figure["gaps"]] = [[], [], [], []];
  const alone = smooth(0.5, 1, broken);
  const empty = alone * (1 - smooth(0.7, 1, joined));

  for (const side of [-1, 1]) {
    const ox = side * mix(1.9, O_X, broken) + shake * Math.sin(s * 8 + side);
    const oy = shake * Math.sin(s * 9.3 + side * 2);
    /** Unghiul 0 = spre mijloc */
    const at = (angle: number, r: number) => ({ x: ox - side * r * Math.cos(angle), y: oy + r * Math.sin(angle) });
    cores.push({ kind: "o", x: ox, y: oy, shells: O_SHELLS.map((r) => ({ r, alpha: 1 })) });
    for (const row of [-1, 1]) {
      electrons.push(at((row * Math.PI) / 2, O_SHELLS[0]), at(row * 120 * deg, O_EDGE), at(row * 140 * deg, O_EDGE), at(row * mix(25 * deg, OWN, broken), O_EDGE));
      gaps.push({ ...at(row * GUEST, O_EDGE), alpha: empty, of: "hydrogen" });

      const place = { x: side * (O_X - OH * Math.cos(HALF)), y: row * OH * Math.sin(HALF) };
      const h = {
        x: mix(side * mix(0.95, 2.3, broken), place.x, joined) + shake * Math.sin(s * 8.7 + side * 3 + row),
        y: mix(row * mix(5.5 - 2.4 * bump, 5.3, broken), place.y, joined) + shake * Math.sin(s * 7.9 + side + row * 4),
      };
      cores.push({ kind: "h", ...h, shells: [{ r: H_SHELL, alpha: 1 }] });
      /* Electronul lui rămâne pe cerc; lângă el e locul în care vine electronul oxigenului */
      const spot = (angle: number) => ({ x: side * (O_X - O_EDGE * Math.cos(angle)) - place.x, y: row * O_EDGE * Math.sin(angle) - place.y });
      const [mine, his, first] = [spot(GUEST), spot(OWN), { x: -side * 0.95, y: side * 0.28 }];
      const start = Math.atan2(first.y, first.x);
      const turned = Math.atan2(mine.y, mine.x);
      const angle = start + wrap(turned - start) * joined;
      const r = mix(Math.hypot(first.x, first.y), Math.hypot(mine.x, mine.y), joined);
      const next = angle + wrap(Math.atan2(his.y, his.x) - turned);
      electrons.push({ x: h.x + r * Math.cos(angle), y: h.y + r * Math.sin(angle), from: "hydrogen" });
      gaps.push({ x: h.x + r * Math.cos(next), y: h.y + r * Math.sin(next), alpha: empty, of: "own" });
      names.push({ x: h.x + side * 1.7, y: h.y, text: "H", alpha: alone * (1 - smooth(0, 0.4, joined)) });
      if (side === 1) names.push({ x: 0, y: h.y + row * 1.95, text: "H₂", alpha: 1 - smooth(0, 0.3, broken) });
    }
    names.push({ x: side * 6.4, y: 0, text: "O", alpha: alone * (1 - smooth(0, 0.4, joined)) });
    names.push({ x: side * 5.1, y: 2.9, text: "H₂O", alpha: smooth(0.7, 1, joined) });
  }
  names.push({ x: 4.9, y: 0, text: "O₂", alpha: 1 - smooth(0, 0.3, broken) });
  names.push({ x: 0, y: 6.4, text: "2 H₂ + O₂ → 2 H₂O", alpha: blazing });

  const heat: Figure["heat"] = [{ x: 0, y: 0, r: 8.5, alpha: 0.45 * hot * (1 - 0.8 * joined) }];
  for (const x of [-3, 3]) heat.push({ x, y: 0, r: mix(3, 6.2, blazing), alpha: smooth(0.6, 1, joined) * (0.35 + 0.5 * blazing + 0.12 * Math.sin(s * 3 + x)) });
  return { ...EMPTY, cores, electrons, names, gaps, heat };
}

const EMPTY: Figure = { cores: [], electrons: [], names: [], gaps: [], charges: [], pulls: [], rising: { x: 0, y: 0, alpha: 0 } };

const NA_SHELLS = [1.25, 2.1, 3];
const NA_Y = -0.4;
/** Treapta pe care urcă electronul: tot în stratul 3, dar cu mai multă energie */
const RAISED = 4.3;
const CYCLE = 3.6;
const UP = -40 * deg;

/** De când începe sodiul să dea lumină */
export const YELLOW_FROM = startOf("yellow") + 2;
/** Electronul urcă, cade și pleacă raza: `t` = secunde de la început, de trei ori la rând */
export function liftAt(t: number) {
  const p = t < 0 ? 0 : Math.min(0.9999, t / CYCLE - Math.min(2, Math.floor(t / CYCLE)));
  return { p, raised: smooth(0.12, 0.32, p) * (1 - smooth(0.5, 0.6, p)), flies: Math.max(0, (p - 0.55) / 0.45) };
}

function sodiumAt(s: number): Figure {
  const { p, raised, flies } = liftAt(s - YELLOW_FROM);
  const at = (r: number) => ({ x: r * Math.cos(UP), y: NA_Y + r * Math.sin(UP) });
  const electrons: Electron[] = [-1, 1].map((side) => ({ x: side * NA_SHELLS[0], y: NA_Y }));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    electrons.push({ x: NA_SHELLS[1] * Math.cos(a), y: NA_Y + NA_SHELLS[1] * Math.sin(a) });
  }
  electrons.push({ ...at(mix(NA_SHELLS[2], RAISED, raised)), from: "sodium" });
  return {
    ...EMPTY,
    cores: [{ kind: "na", x: 0, y: NA_Y, shells: NA_SHELLS.map((r) => ({ r, alpha: 1 })) }],
    electrons,
    names: [{ x: 0, y: NA_Y + 5.6, text: "Na", shells: "2, 8, 1", alpha: 1 }],
    steps: [{ x: 0, y: NA_Y, r: RAISED, alpha: 0.7 }],
    heat: [
      { x: 0, y: NA_Y, r: 8.5, alpha: 0.35 },
      { ...at(NA_SHELLS[2]), r: 1.9, alpha: smooth(0, 0.12, p) * (1 - smooth(0.25, 0.4, p)) },
    ],
    rays: [{ ...at(mix(3.6, 7.4, flies)), angle: UP, alpha: smooth(0, 0.12, flies) * (1 - smooth(0.75, 1, flies)) }],
  };
}

export function fireAt(s: number): Figure {
  const turn = startOf("yellow");
  if (s < turn + 0.8) return { ...moleculesAt(s), alpha: 1 - smooth(turn, turn + 0.8, s) };
  return { ...sodiumAt(s), alpha: smooth(turn + 0.8, turn + 1.6, s) };
}
