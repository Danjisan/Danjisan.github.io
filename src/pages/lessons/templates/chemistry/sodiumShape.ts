import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import { LUMP, edgeOfCut, squeeze, thickAt } from "./cutting";
import { BALL } from "./sodiumModel";

/** Forma metalului: o felie din bucata mare, cu suprafața mată (materialul 0) și fața proaspăt tăiată (materialul 1). */

const RINGS = 34;
const AROUND = 44;
/** Cercurile feței tăiate, de la margine spre mijloc */
const FACE = [1, 0.82, 0.62, 0.42, 0.2, 0.02];

export interface Slab {
  geometry: BufferGeometry;
  /** Cât de adânc a intrat lama, 0–1 */
  press: (depth: number) => void;
}

/** `side` −1: de la vârf până la tăietură; 1: de la tăietură până la capăt. `cut` 0 cu `side` 1 e bucata întreagă. */
export function makeSlab(cut: number, side: -1 | 1): Slab {
  const rest: number[] = [];
  const point = (x: number, j: number, scale: number) => {
    const angle = (j / AROUND) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    // Pătrat cu colțurile moi, puțin strâmb
    const r = (0.5 / (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** 0.2) * (1 + 0.035 * Math.sin(3.1 * x + 2 * angle) + 0.02 * Math.sin(6.7 * x + 3 * angle));
    const t = thickAt(x);
    rest.push(x, Math.max(0, 0.5 + r * s * scale) * t, r * c * scale * t);
  };
  const skin: number[] = [];
  const face: number[] = [];
  const join = (into: number[], a: number, b: number, flip = false) => {
    for (let j = 0; j < AROUND; j++) {
      const k = (j + 1) % AROUND;
      if (flip) into.push(a + j, b + k, b + j, a + j, a + k, b + k);
      else into.push(a + j, b + j, b + k, a + j, b + k, a + k);
    }
  };
  for (let i = 0; i < RINGS; i++) {
    const k = i / (RINGS - 1);
    // Mai dese lângă lamă, unde se strivește metalul
    const x = side < 0 ? cut * (1 - (1 - k) ** 1.8) : cut + (LUMP.length - cut) * k ** 1.8;
    for (let j = 0; j < AROUND; j++) point(x, j, 1);
    if (i > 0) join(skin, (i - 1) * AROUND, i * AROUND);
  }
  const cap = (x: number, into: number[], outwards: -1 | 1) => {
    const from = rest.length / 3;
    FACE.forEach((scale, i) => {
      for (let j = 0; j < AROUND; j++) point(x, j, scale);
      if (i > 0) join(into, from + (i - 1) * AROUND, from + i * AROUND, outwards < 0);
    });
  };
  if (side > 0) cap(LUMP.length, skin, 1);
  if (cut > 0) cap(cut, face, side < 0 ? 1 : -1);

  const geometry = new BufferGeometry();
  geometry.setIndex([...skin, ...face]);
  geometry.addGroup(0, skin.length, 0);
  if (face.length) geometry.addGroup(skin.length, face.length, 1);
  const position = new Float32BufferAttribute(rest, 3);
  geometry.setAttribute("position", position);
  geometry.computeVertexNormals();
  const original = Float32Array.from(rest);
  const press = (depth: number) => {
    for (let i = 0; i < position.count; i++) {
      const at = { x: original[i * 3], y: original[i * 3 + 1], z: original[i * 3 + 2] };
      const { x, y, z } = cut > 0 ? squeeze(at, cut, side, depth) : at;
      position.setXYZ(i, x, y, z);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  return { geometry, press };
}

/** Mijlocul bucății tăiate, față de vârful bucății mari */
export const middleOf = (cut: number) => new Vector3(cut * 0.68, thickAt(cut * 0.68) / 2, 0);

/** Bucata tăiată, cu volumul 1 și mijlocul în 0. */
export function pieceShape(cut: number): BufferGeometry {
  const { geometry, press } = makeSlab(cut, -1);
  press(1);
  const middle = middleOf(cut);
  const edge = edgeOfCut(cut) / 10;
  return geometry.translate(-middle.x, -middle.y, -middle.z).scale(1 / edge, 1 / edge, 1 / edge);
}

/** Aceeași bucată, care se poate topi în bilă (morph 0). */
export function meltingShape(cut: number): BufferGeometry {
  const geometry = pieceShape(cut);
  const at = geometry.attributes.position;
  const ball: number[] = [];
  const normals: number[] = [];
  const v = new Vector3();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i).normalize();
    ball.push(v.x * BALL, v.y * BALL, v.z * BALL);
    normals.push(v.x, v.y, v.z);
  }
  geometry.morphAttributes.position = [new Float32BufferAttribute(ball, 3)];
  geometry.morphAttributes.normal = [new Float32BufferAttribute(normals, 3)];
  return geometry;
}
