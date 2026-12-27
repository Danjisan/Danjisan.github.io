import { BURST_BEATS, type BurstBeat } from "./burst";
import type { Core, Electron, Figure, Name } from "./scheme";
import { smooth } from "./sodiumModel";

/**
 * Explozia ca schemă, pe același timp ca în 3D: trei atomi de la marginea bucății își dau electronul aproape deodată,
 * rămân cu plus și se resping. Cel din mijloc e aruncat în apă, iar în locul lui vine al patrulea.
 */

const from = (beat: BurstBeat) => BURST_BEATS.find((b) => b.beat === beat)!.from;
const [LEAVE, REPEL, SPIKES, CHAIN, BOOM] = [from("leave"), from("repel"), from("spikes"), from("chain"), from("boom")];

/** Mai mic decât celelalte scheme, ca să încapă trei atomi alături */
export const BURST_SCALE = 0.78;
const NA_SHELLS = [1.25, 2.1, 3];
const O_SHELLS = [1.05, 1.9];
const O_EDGE = 1.8;
const H_SHELL = 1.1;
const OH = 2.75;
const PAIR = 0.17;
const deg = Math.PI / 180;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

interface Point {
  x: number;
  y: number;
}
const TOP = -6.4;
const SODIUM: { start: Point; leaves: number; /** Locul electronului în apă */ rests: Point; /** Pe unde trece */ via: Point; flies: Point }[] = [
  { start: { x: -6.1, y: TOP }, leaves: LEAVE + 0.9, rests: { x: -8.2, y: -0.8 }, via: { x: -6.6, y: -2.2 }, flies: { x: -7, y: -4 } },
  { start: { x: 0, y: TOP }, leaves: LEAVE + 0.6, rests: { x: 0, y: 5.3 }, via: { x: 0.8, y: 1 }, flies: { x: -1.5, y: 5 } },
  { start: { x: 6.1, y: TOP }, leaves: LEAVE + 1.2, rests: { x: 8.2, y: -0.8 }, via: { x: 6.6, y: -2.2 }, flies: { x: 7, y: -4 } },
  { start: { x: 0, y: TOP }, leaves: CHAIN + 4, rests: { x: 3, y: 4 }, via: { x: 4.4, y: -2.6 }, flies: { x: 1, y: -7 } },
];
/** Unde ajunge cel aruncat în apă */
const THROWN = 0.9;
/** Apa: hidrogenii stau la 104,5° unul de altul */
const WATER = [
  { x: -5.6, y: 2, bonds: [90 * deg, 194.5 * deg], name: { x: -2.6, y: 2.9 }, moves: { x: -2, y: 2 } },
  { x: 0, y: 8, bonds: [-37.75 * deg, -142.25 * deg], name: { x: 0, y: 2.8 }, moves: { x: 0, y: 2.5 } },
  { x: 5.6, y: 2, bonds: [90 * deg, -14.5 * deg], name: { x: 2.6, y: 2.9 }, moves: { x: 2, y: 2 } },
];

export function burstSchemeAt(s: number): Figure {
  const [cores, electrons, names, charges]: [Core[], Electron[], Name[], Figure["charges"]] = [[], [], [], []];
  const near = smooth(0.5, 4, s);
  const push = smooth(REPEL + 0.8, REPEL + 5, s);
  const thrown = smooth(SPIKES + 1, SPIKES + 4.5, s);
  const comes = smooth(CHAIN + 0.6, CHAIN + 3.4, s);
  const time = Math.min(1, Math.max(0, (s - BOOM - 0.4) / 6));
  const blown = smooth(0, 0.2, time) * (1 - (1 - time) ** 2);
  const lefts = SODIUM.map(({ leaves }) => smooth(leaves, leaves + 2.6, s));

  WATER.forEach((water, w) => {
    const x = water.x + water.moves.x * blown + 0.07 * Math.sin(s * 1.7 + w * 2);
    const y = water.y + 0.6 * (1 - near) + water.moves.y * blown + 0.07 * Math.sin(s * 2.1 + w);
    const at = (angle: number, r: number) => ({ x: x + r * Math.cos(angle), y: y + r * Math.sin(angle) });
    cores.push({ kind: "o", x, y, shells: O_SHELLS.map((r) => ({ r, alpha: 1 })) });
    const [a, b] = water.bonds;
    // Fiecare legătură: un electron al oxigenului și unul al hidrogenului; cel al oxigenului e spre celălalt hidrogen
    const inward = Math.sign(b - a);
    const back = (a + b) / 2 + Math.PI;
    electrons.push(at(back, O_SHELLS[0]), at(back + Math.PI, O_SHELLS[0]));
    for (const angle of [back - 0.9 - PAIR, back - 0.9 + PAIR, back + 0.9 - PAIR, back + 0.9 + PAIR]) electrons.push(at(angle, O_EDGE));
    [a, b].forEach((angle, k) => {
      const turn = PAIR * inward * (k ? -1 : 1);
      cores.push({ kind: "h", ...at(angle, OH), shells: [{ r: H_SHELL, alpha: 1 }] });
      electrons.push(at(angle + turn, O_EDGE), { ...at(angle - turn, O_EDGE), from: "hydrogen" });
    });
    names.push({ x: x + water.name.x, y: y + water.name.y, text: "H₂O", alpha: 1 });
  });

  SODIUM.forEach(({ start, rests, via, flies }, i) => {
    const left = lefts[i];
    const alpha = i === 3 ? smooth(CHAIN + 0.6, CHAIN + 2, s) : 1;
    const side = Math.sign(start.x);
    // Se împing: cei de pe margini se dau în lături, iar cei înghesuiți tremură
    const shake = 0.09 * push * left * (1 - blown);
    const x = start.x + side * 0.9 * push + flies.x * blown + shake * Math.sin(s * 11 + i * 2);
    const y = start.y + (i === 1 ? (THROWN - TOP) * thrown : i === 3 ? -2.2 * (1 - comes) : -0.5 * push) + flies.y * blown + shake * Math.sin(s * 12.7 + i * 3);
    cores.push({ kind: "na", x, y, shells: NA_SHELLS.map((r, k) => ({ r, alpha: alpha * (k === 2 ? 1 - left : 1) })), alpha });
    for (const turn of [-1, 1]) electrons.push({ x: x + turn * NA_SHELLS[0], y, alpha });
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) * Math.PI) / 4;
      electrons.push({ x: x + NA_SHELLS[1] * Math.cos(a), y: y + NA_SHELLS[1] * Math.sin(a), alpha });
    }
    /* Electronul galben: de pe margine, printr-o curbă, până în apă, unde rămâne */
    const edge = { x, y: y + NA_SHELLS[2] };
    const water = WATER[i === 0 ? 0 : i === 1 ? 1 : 2].moves;
    const drift = 0.12 * left;
    const curve = (p: "x" | "y") => (1 - left) ** 2 * edge[p] + 2 * left * (1 - left) * via[p] + left ** 2 * (rests[p] + water[p] * blown);
    electrons.push({ x: curve("x") + drift * Math.sin(s * 1.9 + i), y: curve("y") + drift * Math.sin(s * 2.3 + i * 2), from: "sodium", alpha });
    names.push({ x, y: y - mix(3.75, 2.85, left), text: left > 0.5 ? "Na⁺" : "Na", shells: left > 0.5 ? "2, 8" : "2, 8, 1", alpha });
    charges.push({ x: x + NA_SHELLS[1] * Math.SQRT1_2, y: y + NA_SHELLS[1] * Math.SQRT1_2, sign: "+", alpha: alpha * smooth(0.7, 1, left) });
  });

  /* Săgețile stau între ionii vecini de sus: întâi cel din mijloc, apoi cel care îi ia locul */
  const pushed = Math.max(smooth(REPEL + 0.8, REPEL + 2, s) * (1 - smooth(SPIKES + 0.6, SPIKES + 1.6, s)), smooth(0.8, 1, lefts[3]) * (1 - smooth(BOOM, BOOM + 0.8, s)));
  const pushes = [-1, 1].map((side) => ({ from: side * (NA_SHELLS[1] + 0.35), to: side * (6.1 + 0.9 * push - NA_SHELLS[1] - 0.35), y: TOP - 0.25 * push, alpha: pushed }));
  const heat = [{ x: 0, y: -1, r: 13, alpha: smooth(BOOM, BOOM + 0.8, s) * (1 - 0.7 * smooth(BOOM + 2, BOOM + 7, s)) }];
  return { cores, electrons, names, charges, gaps: [], pulls: [], rising: { x: 0, y: 0, alpha: 0 }, pushes, heat, scale: BURST_SCALE };
}
