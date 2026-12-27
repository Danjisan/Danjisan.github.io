import { Vector3 } from "three";
import { PAIRS, SODIUM, WATERS, partsOf, storyOf } from "./atomStory";
import { pick } from "./noise";
import { smooth, type Setup } from "./sodiumModel";

/** Unde e fiecare atom și fiecare electron la un moment dat. 1 unitate = 100 pm; distanțele dintre atomi sunt cele reale. */

/** Latura cubului din rețeaua sodiului (cub centrat intern): 429 pm */
const CELL = 4.29;
/** Raza sodiului în metal și raza ionului Na⁺, rămas fără electronul de la margine */
export const ATOM_R = 1.86;
export const ION_R = 1.02;
export const OXYGEN_R = 0.74;
export const HYDROGEN_R = 0.46;
const OH = 0.96;
const HH = 0.74;
const ANGLE = (104.5 * Math.PI) / 180;
/** Unde se învârte electronul de la margine */
const ORBIT = 1.5;

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** O felie prin cristal, ca atomii să nu se ascundă unul după altul. Rândurile din felie sunt la CELL · √2 / 2. */
const ROW = (CELL * Math.SQRT2) / 2;
const grid = (x: number, row: number) => v((x * CELL) / 2, -0.25 + row * ROW, 0);
/** Perechile, în ordinea în care reacționează: de jos, de unde e apa, în sus */
const LATTICE = [grid(-1, 0), grid(1, 0), grid(0, 1), grid(2, 1), grid(-2, 1), grid(-1, 2), grid(1, 2), grid(0, 3)];
/** Apa e o tablă cu 4 coloane; rândul 0 e sus. La început sunt ocupate rândurile 2–4, la sfârșit toate. */
const slot = (column: number, row: number) => v((column - 1.5) * 3.8, -2.4 * row, 0);
const WATER_START = [slot(1, 2), slot(2, 2), slot(3, 3), slot(3, 2), slot(0, 2), slot(0, 3), slot(1, 3), slot(2, 3), slot(0, 4), slot(1, 4), slot(2, 4), slot(3, 4)];
/** Ionii ajung alternativ, Na⁺ lângă HO⁻, ca în apă, unde se atrag */
const NA_END = [slot(0, 1), slot(1, 2), slot(2, 1), slot(3, 2), slot(0, 3), slot(1, 0), slot(2, 3), slot(3, 0)];
const WATER_END = [slot(2, 2), slot(3, 1), slot(1, 1), slot(3, 3), slot(0, 2), slot(0, 0), slot(1, 3), slot(2, 0), ...WATER_START.slice(8)];
/** Unde se adună hidrogenul, deasupra apei */
const GAS = [v(5.7, 9, 0), v(-5.7, 9, 0), v(5.7, 6.6, 0), v(-5.7, 6.6, 0)];
/** Cât coboară bucata pe măsură ce se micșorează, ca să rămână în apă */
const SINK = 4;
/** Reacția iese puțin în față */
const OUT = v(0, -0.78, 0.62);

interface PairSite {
  na: [Vector3, Vector3];
  oxygen: [Vector3, Vector3];
  /** Spre hidrogenul care pleacă și spre cel care rămâne */
  away: [Vector3, Vector3];
  stays: [Vector3, Vector3];
  /** Unde se întâlnesc hidrogenii */
  middle: Vector3;
  /** Din apă spre locul moleculei H₂, în aer */
  gas: Vector3;
  axis: Vector3;
  up: Vector3;
}

/** Direcția spre al doilea hidrogen, la 104,5° de primul, în planul care se vede din față */
export function second(first: Vector3, toward: Vector3): Vector3 {
  const side = toward.clone().addScaledVector(first, -toward.dot(first));
  if (side.lengthSq() < 1e-4) side.set(first.y, -first.x, 0);
  return first.clone().multiplyScalar(Math.cos(ANGLE)).addScaledVector(side.normalize(), Math.sin(ANGLE));
}

/** Direcția în care sare la explozie: dinspre mijloc, puțin la întâmplare */
export function pickOutward(at: Vector3, center: Vector3, id: number, out: Vector3): Vector3 {
  out.copy(at).sub(center).normalize();
  out.x += 0.7 * (pick(id, 42) - 0.5);
  out.y += 0.7 * (pick(id, 43) - 0.5);
  out.z += 1.1 * (pick(id, 44) - 0.5);
  return out.normalize();
}

function makeSites(setup: Setup): PairSite[] {
  const { pairs, beats } = storyOf(setup);
  const rest = beats.find((b) => b.beat === "rest")!;
  return pairs.map((event, k): PairSite => {
    const na = [0, 1].map((i) => {
      const at = LATTICE[k * 2 + i].clone();
      at.y -= SINK * smooth(rest.from, rest.to, event.leave[0]);
      return at;
    }) as [Vector3, Vector3];
    const between = na[0].clone().add(na[1]).multiplyScalar(0.5);
    const axis = na[1].clone().sub(na[0]).normalize();
    const middle = between.clone().addScaledVector(OUT, 3.5);
    const oxygen = na.map((at, i) => at.clone().addScaledVector(OUT.clone().addScaledVector(axis, i ? 0.08 : -0.08).normalize(), 2.65)) as [Vector3, Vector3];
    const away = oxygen.map((at) => middle.clone().sub(at).normalize()) as [Vector3, Vector3];
    const stays = away.map((d, i) => second(d, v(i ? 0.5 : -0.5, -1, 0.1))) as [Vector3, Vector3];
    return { na, oxygen, away, stays, middle, gas: GAS[k], axis, up: new Vector3().crossVectors(OUT, axis).normalize() };
  });
}

const known = new WeakMap<Setup, PairSite[]>();
function sitesOf(setup: Setup): PairSite[] {
  let sites = known.get(setup);
  if (!sites) known.set(setup, (sites = makeSites(setup)));
  return sites;
}

export interface Places {
  /** Miezul atomului de sodiu */
  na: Vector3[];
  /** 0 = atom, 1 = ion Na⁺ */
  ion: number[];
  oxygen: Vector3[];
  /** Hidrogenul care pleacă (la primele 8 molecule), apoi cel care rămâne */
  hydrogen: [Vector3, Vector3][];
  /** 1 = i-a plecat hidrogenul, e HO⁻ */
  hydroxide: number[];
  /** Electronii de la marginea sodiului; ajung la oxigen */
  electrons: Vector3[];
  /** Drumul lor: întâi până lângă apă, apoi în locul hidrogenului plecat. `gone`: 0–1 prima parte, 1–2 a doua */
  roads: { wait: Vector3; spot: Vector3; gone: number }[];
  /** Electronii hidrogenilor plecați, puși în comun în H₂ */
  shared: Vector3[];
  /** Mijlocul fiecărei molecule H₂ */
  gas: Vector3[];
}

export const newPlaces = (): Places => ({
  na: Array.from({ length: SODIUM }, () => new Vector3()),
  ion: Array(SODIUM).fill(0),
  oxygen: Array.from({ length: WATERS }, () => new Vector3()),
  hydrogen: Array.from({ length: WATERS }, () => [new Vector3(), new Vector3()]),
  hydroxide: Array(WATERS).fill(0),
  electrons: Array.from({ length: SODIUM }, () => new Vector3()),
  roads: Array.from({ length: SODIUM }, () => ({ wait: new Vector3(), spot: new Vector3(), gone: 0 })),
  shared: Array.from({ length: SODIUM }, () => new Vector3()),
  gas: Array.from({ length: PAIRS }, () => new Vector3()),
});

/** Un punct de pe drumul electronului `i`, la fel ca `gone` */
function roadAt({ na, roads }: Places, i: number, k: number, out: Vector3): Vector3 {
  const { wait, spot } = roads[i];
  return k < 1 ? out.copy(na[i]).lerp(wait, k) : out.copy(wait).lerp(spot, k - 1);
}

const wobble = (at: Vector3, s: number, id: number, size: number) => {
  const a = pick(id, 7) * 6.3;
  at.x += size * Math.sin(s * 1.9 + a);
  at.y += size * Math.sin(s * 2.3 + a * 2);
  at.z += size * Math.sin(s * 1.6 + a * 3);
};

const first = new Vector3();
const other = new Vector3();
const hydrogenAt = new Vector3();

/** Scrie în `out` unde e totul la momentul `s` */
export function placeAtoms(setup: Setup, s: number, out: Places): Places {
  const { pairs, beats } = storyOf(setup);
  const sites = sitesOf(setup);
  const rest = beats.find((b) => b.beat === "rest")!;
  const done = beats[beats.length - 1];
  for (let k = 0; k < PAIRS; k++) {
    const event = pairs[k];
    const site = sites[k];
    const [left, joined, gone] = [event.leave, event.join, event.depart].map((span) => smooth(...span, s));
    const { parted, taken } = partsOf(event, s);
    const near = smooth(...event.approach, s);

    // Mijlocul viitoarei molecule H₂: din apă iese în față, apoi urcă pe lângă bucată
    hydrogenAt.copy(site.middle).lerp(site.gas, gone);
    hydrogenAt.z += 2 * Math.sin(Math.PI * gone);
    if (gone > 0) wobble(hydrogenAt, s * gone, k + 60, 0.18 * gone);
    // La sfârșit gazul iese din apă și se pierde în aer, pe sus
    hydrogenAt.y += 26 * smooth(done.from + 0.3, done.to - 0.2, s);
    out.gas[k].copy(hydrogenAt);
    const spin = gone * 2 + 0.5 * gone * (s - event.depart[0]);

    for (let i = 0; i < 2; i++) {
      const id = k * 2 + i;
      const sign = i ? 1 : -1;
      const na = out.na[id].copy(LATTICE[id]);
      na.y -= SINK * smooth(rest.from, rest.to, Math.min(s, event.leave[0]));
      na.lerp(NA_END[id], gone);
      na.z += 1.6 * Math.sin(Math.PI * gone);
      wobble(na, s, id, 0.06 + 0.1 * gone);
      out.ion[id] = left;

      /* Apa: vine lângă sodiu, cu un hidrogen spre mijloc */
      const oxygen = out.oxygen[id].copy(WATER_START[id]).lerp(site.oxygen[i], near).lerp(WATER_END[id], gone);
      oxygen.z += 1.6 * Math.sin(Math.PI * near) + 2 * Math.sin(Math.PI * gone);
      wobble(oxygen, s, id + 20, 0.14 * (1 - 0.7 * near + 0.7 * gone));
      // De la început pe jumătate întoarsă cum trebuie, ca să nu se răsucească brusc
      first.set(pick(id, 11) - 0.5, pick(id, 12) - 0.5, (pick(id, 13) - 0.5) * 0.6).normalize().addScaledVector(site.away[i], 1.2).normalize().lerp(site.away[i], near).normalize();
      other.set(pick(id, 14) - 0.5, -0.6, 0.2).multiplyScalar(0.5).add(site.stays[i]).lerp(site.stays[i], near);
      const [leaving, staying] = out.hydrogen[id];
      staying.copy(oxygen).addScaledVector(second(first, other), OH);
      // Hidrogenii pleacă pe jumătate la „split” și se ating la „join”
      leaving.copy(oxygen).addScaledVector(first, OH);
      const way = 0.55 * parted + 0.45 * joined;
      const turned = site.axis.clone().multiplyScalar(Math.cos(spin)).addScaledVector(site.up, Math.sin(spin));
      leaving.lerp(other.copy(hydrogenAt).addScaledVector(turned, (sign * HH) / 2), way);
      out.hydroxide[id] = taken;

      /* Electronul hidrogenului: spre celălalt hidrogen, apoi între ei, dar în față, ca să se vadă */
      const across = site.up.clone().multiplyScalar(Math.cos(spin)).addScaledVector(site.axis, -Math.sin(spin));
      const shared = out.shared[id].copy(leaving).addScaledVector(first, 0.35);
      shared.z += 0.4;
      shared.lerp(other.copy(hydrogenAt).addScaledVector(across, sign * 0.2).setZ(hydrogenAt.z + 0.42), joined);

      /* Electronul sodiului: în jurul lui, apoi spre apă, apoi în locul hidrogenului plecat */
      const road = out.roads[id];
      road.wait.copy(na).sub(oxygen).normalize().multiplyScalar(1.3).add(oxygen).addScaledVector(site.axis, -sign * 0.95);
      road.wait.z += 0.5;
      road.spot.copy(oxygen).addScaledVector(first, 0.95);
      road.spot.z += 0.3;
      road.gone = left + taken;
      const a = s * 2.1 + pick(id, 5) * 6.3;
      const electron = roadAt(out, id, road.gone, out.electrons[id]);
      electron.x += ORBIT * Math.cos(a) * (1 - left);
      electron.y += ORBIT * Math.sin(a) * 0.85 * (1 - left);
      electron.z += ORBIT * (0.55 + 0.3 * Math.sin(a + 1)) * (1 - left);
    }
  }
  /* Apa care nu mai apucă să reacționeze */
  for (let id = SODIUM; id < WATERS; id++) {
    const oxygen = out.oxygen[id].copy(WATER_START[id]);
    wobble(oxygen, s, id + 20, 0.14);
    first.set(pick(id, 11) - 0.5, pick(id, 12) - 0.5, (pick(id, 13) - 0.5) * 0.6).normalize();
    other.set(pick(id, 14) - 0.5, -0.6, 0.2);
    out.hydrogen[id][0].copy(oxygen).addScaledVector(first, OH);
    out.hydrogen[id][1].copy(oxygen).addScaledVector(second(first, other), OH);
  }
  return out;
}
