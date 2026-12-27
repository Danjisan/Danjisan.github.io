import { Vector3 } from "three";
import { FIRE_BEATS, YELLOW_FROM, liftAt } from "./fire";
import { pick } from "./noise";
import { smooth } from "./sodiumModel";

/**
 * Focul în 3D, pe același timp ca schema: o grupă (2 H₂ + O₂) se rupe și se leagă în apă, iar căldura ei
 * le aprinde pe celelalte. La sfârșit, câțiva atomi de sodiu care dau lumină galbenă. 1 unitate = 100 pm.
 */

const from = (beat: string) => FIRE_BEATS.find((b) => b.beat === beat)!.from;
const [BREAK, WATER, HEAT, YELLOW] = [from("break"), from("water"), from("heat"), from("yellow")];

const CENTERS = [[0, 0], [-5.2, -3], [5.3, -2.7], [-5.3, 2.8], [5.2, 3.1], [0.1, 5.8], [0, -5.9]].map(([x, y]) => new Vector3(x, y, 0));
export const GROUPS = CENTERS.length;
interface Turn {
  broken: [number, number];
  joined: [number, number];
}
/** Prima grupă merge odată cu textul; celelalte se aprind una după alta, dinspre ea spre margini */
const TURNS: Turn[] = CENTERS.map((_, g) => {
  if (g === 0) return { broken: [BREAK + 2, BREAK + 5.5], joined: [WATER + 1, WATER + 5.5] };
  const at = HEAT + 0.6 + 4 * ((g - 1) / (GROUPS - 2));
  return { broken: [at, at + 1.3], joined: [at + 1.1, at + 2.7] };
});

const OO = 1.21;
const HH = 0.74;
const OH = 0.96;
const HALF = (52.25 * Math.PI) / 180;
const WATER_X = 1.75;

/** Atomii de sodiu din flacără: unul la mijloc, apoi și alții, fiecare cu ritmul lui */
export const LAMPS = [[0, 0, 0], [-4.8, 4.6, 1.1], [4.5, 4.1, 2.3], [-4.6, -4.3, 2.8], [4.7, -4.8, 0.7]].map(([x, y, wait]) => ({ at: new Vector3(x, y, 0), wait }));

export interface FirePlaces {
  oxygen: Vector3[];
  hydrogen: Vector3[];
  /** Pe grupă: cât s-a rupt, cât s-a legat la loc, câtă lumină dă */
  broken: number[];
  joined: number[];
  light: number[];
}
export const newFirePlaces = (): FirePlaces => ({
  oxygen: Array.from({ length: GROUPS * 2 }, () => new Vector3()),
  hydrogen: Array.from({ length: GROUPS * 4 }, () => new Vector3()),
  broken: Array(GROUPS).fill(0),
  joined: Array(GROUPS).fill(0),
  light: Array(GROUPS).fill(0),
});

/** Cât de aproape e camera: de prima grupă, apoi de primul atom de sodiu */
export const closeToFire = (s: number) => Math.max(smooth(BREAK - 1.5, BREAK + 1, s) * (1 - smooth(HEAT - 1.5, HEAT + 0.8, s)), smooth(YELLOW - 0.2, YELLOW + 1.8, s) * (1 - smooth(YELLOW + 5.6, YELLOW + 8, s)));
/** Moleculele pleacă din imagine când vine rândul sodiului */
export const moleculesSeen = (s: number) => 1 - smooth(YELLOW, YELLOW + 1.2, s);
export function lampAt(i: number, s: number) {
  const seen = i === 0 ? smooth(YELLOW + 0.9, YELLOW + 1.9, s) : smooth(YELLOW + 5.8, YELLOW + 7.4, s);
  return { seen, ...liftAt(s - YELLOW_FROM - (i ? LAMPS[i].wait - 3.6 : 0)) };
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function placeFire(s: number, out: FirePlaces): FirePlaces {
  CENTERS.forEach((center, g) => {
    const { broken: b, joined: j } = TURNS[g];
    const broken = (out.broken[g] = smooth(...b, s));
    const joined = (out.joined[g] = smooth(...j, s));
    const made = smooth(mix(j[0], j[1], 0.5), j[1], s);
    out.light[g] = Math.max(0.3 * smooth(b[0] - 1.6, b[0], s) * (1 - joined), made * (1 - 0.5 * smooth(j[1] + 1, j[1] + 5, s)));
    const hot = Math.max(smooth(b[0] - 1.6, b[0], s), smooth(HEAT, HEAT + 2, s) * 0.6);
    const seed = pick(g, 3) * 6.3;
    /** Se ciocnesc, dar cât e rece sar înapoi neschimbate */
    const bump = Math.sin(((s + seed) * Math.PI) / 3.4) ** 4 * (1 - smooth(b[0] - 1, b[0], s));
    const tilt = (g === 0 ? 0 : (pick(g, 4) - 0.5) * 1.6) + 0.12 * Math.sin(s * 0.7 + seed) + 0.25 * made * Math.sin(s * 0.9 + seed);
    const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
    const put = (at: Vector3, x: number, y: number, id: number, shake: number) => {
      const a = pick(g * 8 + id, 9) * 6.3;
      at.set(x * cos - y * sin, x * sin + y * cos, 0.25 * Math.sin(s * 1.3 + a)).add(center);
      at.x += shake * Math.sin(s * 9 + a);
      at.y += shake * Math.sin(s * 10.4 + a * 2);
    };
    const shake = 0.02 + 0.05 * hot;
    for (const side of [0, 1]) {
      const sign = side * 2 - 1;
      put(out.oxygen[g * 2 + side], sign * mix(OO / 2, WATER_X, broken), 0, 0, shake);
      for (const row of [0, 1]) {
        const up = row * 2 - 1;
        const place = { x: sign * (WATER_X - OH * Math.cos(HALF)), y: up * OH * Math.sin(HALF) };
        const x = mix(sign * mix(HH / 2, 1.2, broken), place.x, joined);
        const y = mix(up * mix(2.35 - 0.75 * bump, 2.15, broken), place.y, joined);
        put(out.hydrogen[g * 4 + side * 2 + row], x, y, 0, shake);
      }
    }
  });
  return out;
}

export function fireCounts(s: number) {
  const whole = TURNS.filter((t) => smooth(...t.broken, s) < 0.2).length;
  const water = TURNS.filter((t) => smooth(...t.joined, s) > 0.8).length;
  return { hydrogen: whole * 2, oxygen: whole, water: water * 2 };
}
