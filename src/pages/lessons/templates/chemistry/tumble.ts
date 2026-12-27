import { Quaternion, Vector3, type BufferGeometry } from "three";
import { BOTTLE, TAP_AT, TILE } from "./labLayout";
import { VESSELS } from "./reach";

/** Căderea unei bucăți de sodiu: se lovește de masă, de placă și de sticlă, se rostogolește și se oprește. Fără motor de fizică. */

export interface Body {
  pos: Vector3;
  turn: Quaternion;
  vel: Vector3;
  spin: Vector3;
  /** Colțurile care se pot lovi de ceva, față de mijloc */
  hull: Vector3[];
  /** Raza miezului: fără el, un perete subțire ar trece printre colțuri */
  core: number;
  /** De cât timp stă pe loc (s) */
  still: number;
  /** De cât timp cade (s) */
  age: number;
}

/** O cutie din calea bucății: restul de sodiu de pe hârtie */
export interface Block {
  center: Vector3;
  half: Vector3;
}

/** cm/s²; mai puțin decât în realitate, ca să apuci să vezi căderea */
const FALL = 190;
const STEP = 1 / 360;
const WALL = 0.16;
const BOUNCE = 0.32;
const GRIP = 0.55;
/** După atât se oprește oricum */
const LONGEST = 4;
/** Oprit mai sus de atât înseamnă agățat pe marginea unui vas */
const ON_RIM = 3.4;

function pick({ x, z }: Vector3) {
  return { x, z };
}
/** Lucrurile pline și rotunde de pe masă */
const POSTS = [
  { ...pick(BOTTLE), radius: 1.2, height: 5.5 },
  { ...pick(TAP_AT), radius: 0.95, height: 0.8 },
  { ...pick(TAP_AT), radius: 0.35, height: 13 },
];

const boxAt = (x: number, y: number, hx: number, hy: number) => {
  const dx = Math.abs(x) - hx;
  const dy = Math.abs(y) - hy;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
};
const blockAt = (x: number, y: number, z: number, hx: number, hy: number, hz: number) => {
  const [dx, dy, dz] = [Math.abs(x) - hx, Math.abs(y) - hy, Math.abs(z) - hz];
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0);
};

/** Cât e până la cel mai apropiat lucru; negativ = a intrat în el */
export function clearance(x: number, y: number, z: number, blocks: readonly Block[]): number {
  let d = Math.min(y, blockAt(x - TILE.x, y - TILE.y / 2, z - TILE.z, TILE.width / 2, TILE.y / 2, TILE.depth / 2));
  for (const v of VESSELS) {
    const r = Math.hypot(x - v.x, z - v.z);
    d = Math.min(d, Math.hypot(r - v.radius + WALL, Math.max(0, y - v.rim + WALL)) - WALL, boxAt(r, y - 0.1, v.radius, 0.1));
  }
  for (const p of POSTS) d = Math.min(d, boxAt(Math.hypot(x - p.x, z - p.z), y - p.height / 2, p.radius, p.height / 2));
  for (const { center: c, half: h } of blocks) d = Math.min(d, blockAt(x - c.x, y - c.y, z - c.z, h.x, h.y, h.z));
  return d;
}

/** Punctele cele mai ieșite în afară ale unei forme */
export function hullOf(geometry: BufferGeometry, scale = 1, middle = new Vector3()): Vector3[] {
  const at = geometry.attributes.position;
  const v = new Vector3();
  const found = new Set<number>();
  for (let k = 0; k < 26; k++) {
    // Direcții răspândite egal pe o sferă
    const y = 1 - (2 * (k + 0.5)) / 26;
    const a = k * 2.399963;
    const r = Math.sqrt(1 - y * y);
    const dir = new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    let best = 0;
    let far = -Infinity;
    for (let i = 0; i < at.count; i++) {
      const d = v.fromBufferAttribute(at, i).dot(dir);
      if (d > far) [far, best] = [d, i];
    }
    found.add(best);
  }
  return [...found].map((i) => new Vector3().fromBufferAttribute(at, i).sub(middle).multiplyScalar(scale));
}

export const newBody = (pos: Vector3, turn: Quaternion, hull: Vector3[]): Body => ({ pos: pos.clone(), turn: turn.clone(), vel: new Vector3(), spin: new Vector3(), hull, core: 0.85 * Math.min(...hull.map((h) => h.length())), still: 0, age: 0 });

/** Cât coboară forma sub mijlocul ei */
export const depthBelow = (hull: readonly Vector3[], turn: Quaternion) => {
  const v = new Vector3();
  return -Math.min(...hull.map((h) => v.copy(h).applyQuaternion(turn).y));
};

const arm = new Vector3();
const speed = new Vector3();
const normal = new Vector3();
const slide = new Vector3();
const push = new Vector3();
const turnBy = new Quaternion();

function tick(body: Body, blocks: readonly Block[], inertia: number, thick: number) {
  const { pos, turn, vel, spin } = body;
  vel.y -= FALL * STEP;
  vel.multiplyScalar(1 - thick * STEP);
  spin.multiplyScalar(1 - thick * STEP);
  pos.addScaledVector(vel, STEP);
  const angle = spin.length() * STEP;
  if (angle > 1e-7) turn.premultiply(turnBy.setFromAxisAngle(push.copy(spin).normalize(), angle)).normalize();
  let touching = false;
  // −1 = miezul, apoi colțurile
  for (let i = -1; i < body.hull.length; i++) {
    if (i < 0) arm.set(0, 0, 0);
    else arm.copy(body.hull[i]).applyQuaternion(turn);
    const [x, y, z] = [pos.x + arm.x, pos.y + arm.y, pos.z + arm.z];
    const gap = clearance(x, y, z, blocks);
    const d = i < 0 ? gap - body.core : gap;
    if (d >= 0) continue;
    touching = true;
    const e = 0.01;
    normal.set(clearance(x + e, y, z, blocks) - gap, clearance(x, y + e, z, blocks) - gap, clearance(x, y, z + e, blocks) - gap);
    if (normal.lengthSq() < 1e-12) normal.set(0, 1, 0);
    normal.normalize();
    if (i < 0) arm.copy(normal).multiplyScalar(-body.core);
    pos.addScaledVector(normal, -d * 0.6);
    speed.crossVectors(spin, arm).add(vel);
    const into = speed.dot(normal);
    if (into >= 0) continue;
    const lever = push.crossVectors(arm, normal).lengthSq() / inertia;
    const hit = (-(1 + (into < -9 ? BOUNCE : 0)) * into) / (1 + lever);
    slide.copy(speed).addScaledVector(normal, -into);
    const sideways = slide.length();
    push.copy(normal).multiplyScalar(hit);
    if (sideways > 1e-6) {
      slide.divideScalar(sideways);
      const drag = Math.min(GRIP * hit, sideways / (1 + new Vector3().crossVectors(arm, slide).lengthSq() / inertia));
      push.addScaledVector(slide, -drag);
    }
    vel.add(push);
    spin.addScaledVector(new Vector3().crossVectors(arm, push), 1 / inertia);
  }
  if (touching) spin.multiplyScalar(1 - 3 * STEP);
  // Pe marginea unui vas nu rămâne în echilibru: alunecă înăuntru sau afară.
  if (body.still > 0.08 && pos.y > ON_RIM) {
    const vessel = VESSELS.reduce((a, b) => (Math.hypot(pos.x - a.x, pos.z - a.z) < Math.hypot(pos.x - b.x, pos.z - b.z) ? a : b));
    const out = Math.hypot(pos.x - vessel.x, pos.z - vessel.z);
    const way = (out > vessel.radius - WALL ? 14 : -14) / Math.max(out, 0.01);
    vel.set((pos.x - vessel.x) * way, 6, (pos.z - vessel.z) * way);
    body.still = 0;
  }
  body.age += STEP;
  body.still = touching && vel.length() < 4 && spin.length() < 1.6 ? body.still + STEP : 0;
}

/** `thick` = cât frânează lichidul din jur (ulei); 0 = aer */
export function fall(body: Body, dt: number, blocks: readonly Block[] = [], thick = 0): void {
  const inertia = 0.4 * Math.max(...body.hull.map((h) => h.lengthSq()));
  for (let left = dt; left > STEP / 2; left -= STEP) tick(body, blocks, inertia, thick);
}

export const isResting = (body: Body) => body.still > 0.2 || body.age > LONGEST;
