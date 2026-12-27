import { Vector3 } from "three";
import type { Counts } from "./atomStory";
import { pickOutward, second } from "./atomPlaces";
import { pick } from "./noise";
import { smooth, timelineOf, type Setup } from "./sodiumModel";

/**
 * Explozia, la nivel de atomi: electronii pleacă aproape deodată, ionii rămași la margine se resping
 * și bucata aruncă țepi în apă. Totul e funcție de `s`, deci merge și înapoi. 1 unitate = 100 pm.
 * E un model: 28 de atomi țin locul unei bucăți întregi, iar ce vezi aici în secunde durează mult mai puțin.
 */

export type BurstBeat = "touch" | "leave" | "repel" | "spikes" | "chain" | "boom";
const LASTS: [BurstBeat, number][] = [["touch", 6], ["leave", 7], ["repel", 7], ["spikes", 8], ["chain", 8.5], ["boom", 9]];
let total = 0;
export const BURST_BEATS = LASTS.map(([beat, lasts]) => ({ beat, from: total, to: (total += lasts) }));
export const BURST_END = total;
export const burstBeatAt = (s: number): BurstBeat => (BURST_BEATS.find((b) => s < b.to) ?? BURST_BEATS[BURST_BEATS.length - 1]).beat;
const startOf = (beat: BurstBeat) => BURST_BEATS.find((b) => b.beat === beat)!.from;
const [LEAVE, REPEL, SPIKES, CHAIN, BOOM] = [startOf("leave"), startOf("repel"), startOf("spikes"), startOf("chain"), startOf("boom")];

/** Ce oră e în pahar: aproape stă pe loc până la explozie */
export function burstLabTime(setup: Setup, s: number): number {
  const { burst, end } = timelineOf(setup);
  if (burst === null) return end;
  if (s < SPIKES) return burst - 1 + (0.85 * s) / SPIKES;
  if (s < BOOM) return burst - 0.15 + (0.14 * (s - SPIKES)) / (BOOM - SPIKES);
  return Math.min(end, burst + (2.6 * (s - BOOM)) / (BURST_END - BOOM));
}

const COLUMNS = 7;
const ROWS = 4;
export const BURST_SODIUM = COLUMNS * ROWS;
const WATER_COLUMNS = 10;
export const BURST_WATERS = WATER_COLUMNS * 3;
export const BURST_PAIRS = BURST_SODIUM / 2;
/** Coloanele care devin țepi */
const isSpike = (column: number) => column % 2 === 1;
const GAP = 3.72;
const xOf = (column: number, row: number) => (column - 3) * GAP + (row % 2 ? 0.93 : -0.93);

interface Grain {
  start: Vector3;
  /** Unde ajunge când țâșnesc țepii */
  spiked: Vector3;
  leaves: number;
  takes: number;
  /** Molecula care primește electronul */
  water: number;
}
const waterStart = Array.from({ length: BURST_WATERS }, (_, w) => new Vector3(((w % WATER_COLUMNS) - 4.5) * 2.75, -1.7 - 2.7 * Math.floor(w / WATER_COLUMNS), 0));

const grains: Grain[] = Array.from({ length: BURST_SODIUM }, (_, i) => {
  const [column, row] = [i % COLUMNS, Math.floor(i / COLUMNS)];
  const start = new Vector3(xOf(column, row), 2 + row * 3.22, 0);
  const spiked = isSpike(column) ? new Vector3(row === 3 ? start.x : xOf(column, 0), [-7.2, -3.7, -0.2, 9.9][row], 0) : start.clone().setY(start.y - (row ? 0.4 : 0));
  return { start, spiked, leaves: LEAVE + 0.6 + 0.9 * pick(i, 31), takes: 1.7, water: -1 };
});
// După primul rând, electronii pleacă tot mai des: întâi din țepi, apoi din rest
grains
  .map((grain, i) => ({ grain, turn: Math.floor(i / COLUMNS) * 10 - (isSpike(i % COLUMNS) && i < 3 * COLUMNS ? 15 : 0) + pick(i, 32) }))
  .slice(COLUMNS)
  .sort((a, b) => a.turn - b.turn)
  .forEach(({ grain }, n, { length }) => {
    grain.leaves = CHAIN + 0.4 + 6.4 * Math.sqrt(n / (length - 1));
    grain.takes = 1.6;
  });
const free = new Set(Array.from({ length: BURST_SODIUM }, (_, w) => w));
for (const grain of [...grains].sort((a, b) => a.leaves - b.leaves)) {
  const from = grain.leaves < REPEL ? grain.start : grain.spiked;
  grain.water = [...free].reduce((best, w) => (waterStart[w].distanceTo(from) < waterStart[best].distanceTo(from) ? w : best));
  free.delete(grain.water);
}

export interface BurstPlaces {
  na: Vector3[];
  ion: number[];
  electrons: Vector3[];
  oxygen: Vector3[];
  hydrogen: [Vector3, Vector3][];
  hydroxide: number[];
  gas: Vector3[];
}
const many = (length: number) => Array.from({ length }, () => new Vector3());
export const newBurstPlaces = (): BurstPlaces => ({
  na: many(BURST_SODIUM),
  ion: Array(BURST_SODIUM).fill(0),
  electrons: many(BURST_SODIUM),
  oxygen: many(BURST_WATERS),
  hydrogen: Array.from({ length: BURST_WATERS }, () => [new Vector3(), new Vector3()]),
  hydroxide: Array(BURST_WATERS).fill(0),
  gas: many(BURST_PAIRS),
});

const CENTER = new Vector3(0, 3, 0);
/** Cât s-a depărtat, 0–1: țâșnește, apoi încetinește */
const blownAt = (s: number) => {
  const k = Math.min(1, Math.max(0, (s - BOOM - 0.3) / 6.5));
  return smooth(0, 0.12, k) * (1 - (1 - k) ** 2.4);
};
export const changedAt = (s: number) => smooth(BOOM + 0.6, BOOM + 2.8, s);
/** Lumina exploziei */
export const flashAt = (s: number) => smooth(BOOM, BOOM + 0.4, s) * (1 - smooth(BOOM + 0.8, BOOM + 4, s));
/** Cât de tare se împing ionii: 0–1 */
const pushAt = (s: number) => smooth(REPEL + 0.8, SPIKES, s);

const first = new Vector3();
const other = new Vector3();
const out3 = new Vector3();
const blow = (at: Vector3, id: number, blown: number) => at.add(pickOutward(at, CENTER, id, out3).multiplyScalar(blown * (4 + 9 * pick(id, 41))));

export function placeBurst(s: number, out: BurstPlaces): BurstPlaces {
  const [push, spike, blown, changed] = [pushAt(s), smooth(SPIKES + 0.8, SPIKES + 5.5, s), blownAt(s), changedAt(s)];

  grains.forEach((grain, i) => {
    const row = Math.floor(i / COLUMNS);
    const at = out.na[i].copy(grain.start).lerp(grain.spiked, spike);
    const ion = (out.ion[i] = smooth(grain.leaves, grain.leaves + grain.takes, s));
    // Cei care coboară trec prin fața vecinilor, nu prin ei
    if (isSpike(i % COLUMNS) && row < 3) at.z += 1.5 * Math.sin(Math.PI * spike);
    if (row === 0) at.x *= 1 + 0.06 * push;
    const shake = 0.05 + 0.17 * push * ion;
    at.x += shake * Math.sin(s * 10 + i * 2.4);
    at.y += shake * Math.sin(s * 11.3 + i * 1.7);
    blow(at, i, blown);
  });

  for (let w = 0; w < BURST_WATERS; w++) {
    const at = out.oxygen[w].copy(waterStart[w]);
    // Țepii își fac loc: apa din drumul lor se dă în lături și în spate
    for (let column = 1; column < COLUMNS; column += 2) {
      const dx = at.x - xOf(column, 0);
      if (Math.abs(dx) < 2.1) {
        at.x += ((dx < 0 ? -2.1 : 2.1) - dx) * spike;
        at.z += (w % 2 ? -1.8 : 1.8) * spike * (1 - Math.abs(dx) / 2.1);
      }
    }
    const a = pick(w, 7) * 6.3;
    at.x += 0.16 * Math.sin(s * 1.9 + a);
    at.y += 0.16 * Math.sin(s * 2.3 + a * 2);
    blow(at, w + 40, blown);
    first.set(pick(w, 11) - 0.5, pick(w, 12) - 0.5, (pick(w, 13) - 0.5) * 0.6).normalize();
    other.set(pick(w, 14) - 0.5, -0.6, 0.2);
    out.hydrogen[w][0].copy(at).addScaledVector(first, 0.96);
    out.hydrogen[w][1].copy(at).addScaledVector(second(first, other), 0.96);
    out.hydroxide[w] = w < BURST_SODIUM ? changed : 0;
  }

  /* Electronii: în jurul sodiului, apoi lângă o moleculă de apă */
  grains.forEach(({ water }, i) => {
    const left = out.ion[i];
    const a = s * 2.1 + pick(i, 5) * 6.3;
    const at = out.electrons[i].copy(out.na[i]);
    at.x += 1.5 * Math.cos(a);
    at.y += 1.3 * Math.sin(a);
    at.z += 1.5 * (0.55 + 0.3 * Math.sin(a + 1));
    other.copy(out.oxygen[water]).addScaledVector(first.copy(out.hydrogen[water][0]).sub(out.oxygen[water]), mixed(-1.25, 1, changed));
    other.z += 0.7;
    at.lerp(other, left);
  });

  /* Câte doi hidrogeni se leagă și ies ca gaz */
  for (let k = 0; k < BURST_PAIRS; k++) {
    const [a, b] = [out.hydrogen[k * 2][0], out.hydrogen[k * 2 + 1][0]];
    const gas = out.gas[k].copy(a).add(b).multiplyScalar(0.5);
    gas.y += 1.6 * changed;
    gas.z += 1.2 * changed;
    const turn = pick(k, 21) * 3 + 0.4 * (s - BOOM);
    first.set(Math.cos(turn), Math.sin(turn), 0).multiplyScalar(0.37);
    a.lerp(other.copy(gas).sub(first), changed);
    b.lerp(other.copy(gas).add(first), changed);
  }
  return out;
}
const mixed = (a: number, b: number, k: number) => a + (b - a) * k;

export function burstCounts(s: number): Counts {
  const ions = grains.filter((g) => s >= g.leaves + g.takes).length;
  const done = changedAt(s) > 0.5;
  return { sodium: BURST_SODIUM - ions, ions, water: BURST_WATERS - (done ? BURST_SODIUM : 0), hydroxide: done ? BURST_SODIUM : 0, hydrogen: done ? BURST_PAIRS : 0 };
}
