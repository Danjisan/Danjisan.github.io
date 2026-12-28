import { Color, Quaternion, Vector3 } from "three";
import { growthAt, simulatePot, type PotTimeline } from "../lab/potTimeline";
import { plantShape, type PartName, type TubePath } from "../lab/plantShape";

/**
 * Creșterea unei plante, calculată o singură dată și păstrată pe cadre-cheie, ca o grădină întreagă
 * să o poată desena fără să mai simuleze nimic. Aceleași plante ca în lecții, doar cu forma simplificată.
 */

/** O frunză, floare sau păstaie, urmărită de la un cadru la altul. */
export interface PieceTrack {
  part: PartName;
  /** Pe cadre: poziția (3), orientarea (4), mărimea (1), culoarea (3) */
  values: Float32Array;
}
export const PIECE_STRIDE = 11;

/** O codiță sau tulpina, cu același număr de puncte la orice vârstă. */
export interface TubeTrack {
  /** Pe cadre, pe puncte: poziția (3), raza (1) */
  values: Float32Array;
  color: Color;
}
export const TUBE_POINTS = 6;
export const TUBE_STRIDE = 4 * TUBE_POINTS;

export interface PlantTrack {
  /** Câte cadre-cheie are, de la prima la ultima zi */
  frames: number;
  pieces: PieceTrack[];
  tubes: TubeTrack[];
}

export const FIELD_DAYS = 60;
const DAYS_PER_FRAME = 2;
/** Ora din zi la care se fotografiază planta: mereu aceeași, ca frunzele să nu tremure între zi și noapte */
const HOUR = 4;

/** Mută punctele tubului la distanțe egale, câte vrem noi. */
function resample({ points, radii }: TubePath, out: Float32Array, offset: number) {
  for (let i = 0; i < TUBE_POINTS; i++) {
    const at = (i / (TUBE_POINTS - 1)) * (points.length - 1);
    const a = Math.min(points.length - 2, Math.floor(at));
    const t = at - a;
    const p = points[a].clone().lerp(points[a + 1], t);
    out.set([p.x, p.y, p.z, radii[a] + (radii[a + 1] - radii[a]) * t], offset + i * 4);
  }
}

/**
 * O piesă lipsă dintr-un cadru stă, cu mărimea zero, acolo unde e în cadrul cel mai apropiat:
 * așa crește din locul ei și dispare tot acolo.
 */
function fillGaps(values: Float32Array, stride: number, present: boolean[], hide: (offset: number) => void) {
  present.forEach((has, f) => {
    if (has) return;
    let from = present.indexOf(true, f);
    if (from < 0) from = present.lastIndexOf(true);
    values.copyWithin(f * stride, from * stride, (from + 1) * stride);
    hide(f * stride);
  });
}

export function growPlant(seed: number): PlantTrack {
  const pot: PotTimeline = {
    id: `field-${seed}`,
    seed,
    start: { place: "afara", soil: "neutru", watering: "normal" },
    changes: [],
  };
  const frames = FIELD_DAYS / DAYS_PER_FRAME + 1;
  const pieces = new Map<string, PieceTrack & { present: boolean[] }>();
  const tubes = new Map<string, TubeTrack & { present: boolean[] }>();
  const absent = () => Array.from({ length: frames }, () => false);

  for (let f = 0; f < frames; f++) {
    const hour = f * DAYS_PER_FRAME * 24 + HOUR;
    const run = simulatePot(pot, hour);
    const { structure, light } = growthAt(run, hour, 0);
    const shape = plantShape(structure, run.plant, light);

    for (const { key, part, position: p, quaternion: q, scale, color, fallen } of shape.parts) {
      if (fallen || part === "part_cotyledon") continue;
      let track = pieces.get(key);
      if (!track) pieces.set(key, (track = { part, values: new Float32Array(frames * PIECE_STRIDE), present: absent() }));
      const c = new Color(color);
      track.values.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w, scale, c.r, c.g, c.b], f * PIECE_STRIDE);
      track.present[f] = true;
    }

    const all = shape.stem ? [{ ...shape.stem, key: "stem" }, ...shape.petioles] : shape.petioles;
    for (const tube of all) {
      if (!tube.key) continue;
      let track = tubes.get(tube.key);
      if (!track) {
        tubes.set(tube.key, (track = { values: new Float32Array(frames * TUBE_STRIDE), color: new Color(), present: absent() }));
      }
      // Culoarea de la ultima apariție; mijlocul tubului e deasupra pământului
      track.color.copy(tube.colors[Math.floor(tube.colors.length / 2)]);
      resample(tube, track.values, f * TUBE_STRIDE);
      track.present[f] = true;
    }
  }

  for (const { values, present } of pieces.values()) {
    fillGaps(values, PIECE_STRIDE, present, (at) => (values[at + 7] = 0));
  }
  for (const { values, present } of tubes.values()) {
    fillGaps(values, TUBE_STRIDE, present, (at) => {
      // Tot tubul strâns în punctul din care pornește
      const [x, y, z] = values.slice(at, at + 3);
      for (let i = 0; i < TUBE_POINTS; i++) values.set([x, y, z, 0], at + i * 4);
    });
  }
  return { frames, pieces: [...pieces.values()], tubes: [...tubes.values()] };
}

const from = new Quaternion();
const to = new Quaternion();

/** Doar mărimea piesei la momentul `t`: zero cât încă n-a apărut sau după ce a dispărut */
export function sizeAt({ values }: PieceTrack, frames: number, t: number): number {
  const at = Math.min(1, Math.max(0, t)) * (frames - 1);
  const f = Math.min(frames - 2, Math.floor(at));
  const a = f * PIECE_STRIDE + 7;
  return values[a] + (values[a + PIECE_STRIDE] - values[a]) * (at - f);
}

/** Piesa la momentul `t` (0 = sămânță, 1 = ultima zi), între două cadre-cheie. */
export function pieceAt(
  { values }: PieceTrack,
  frames: number,
  t: number,
  out: { position: Vector3; quaternion: Quaternion; color: Color },
): number {
  const at = Math.min(1, Math.max(0, t)) * (frames - 1);
  const f = Math.min(frames - 2, Math.floor(at));
  const k = at - f;
  const a = f * PIECE_STRIDE;
  const b = a + PIECE_STRIDE;
  const mix = (i: number) => values[a + i] + (values[b + i] - values[a + i]) * k;
  out.position.set(mix(0), mix(1), mix(2));
  out.quaternion.slerpQuaternions(from.fromArray(values, a + 3), to.fromArray(values, b + 3), k);
  out.color.setRGB(mix(8), mix(9), mix(10));
  return mix(7);
}
