import { BufferAttribute, BufferGeometry, Color, PlaneGeometry, type Vector3 } from "three";
import { noise, ridgeAt, soilHeight, type Bed } from "./soil";

/** Pământul săpat, ca plasă: folosit de brazde și de locul în care plantezi un bob. */

/** Cât de des se repetă textura (m) */
export const SOIL_TILE = 0.42;

const WET = new Color("#4a3020");
const DRY = new Color("#a37a55");

/** Culoarea pământului într-un loc: mai închis în șanț și la piciorul plantelor, unde e udat. */
export function soilTint(x: number, z: number, plants: Vector3[], out: Color): Color {
  out.lerpColors(WET, DRY, Math.min(1, Math.max(0, 0.75 * ridgeAt(x, z) + 0.55 * (noise(x * 6, z * 6) - 0.35))));
  let damp = 0;
  for (const { x: px, z: pz } of plants) damp = Math.max(damp, Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / 0.0035));
  return out.multiplyScalar(1 - 0.45 * damp);
}

/** `hole`: aici pământul lasă loc pentru gropița desenată separat. */
export function soilGeometry(bed: Bed, plants: Vector3[], hole?: Vector3): BufferGeometry {
  const width = bed.right - bed.left;
  const depth = bed.front - bed.back;
  // Un punct la 2 cm: destul pentru brazde și bulgări
  const geometry = new PlaneGeometry(width, depth, Math.round(width / 0.02), Math.round(depth / 0.02)).rotateX(-Math.PI / 2);
  geometry.translate((bed.left + bed.right) / 2, 0, (bed.front + bed.back) / 2);
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const colors = new Float32Array(p.count * 3);
  const c = new Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    // Spre margine pământul coboară sub iarbă, pe un contur neregulat
    const edge = Math.min(x - bed.left, bed.right - x, z - bed.back, bed.front - z);
    const sink = Math.max(0, 1 - (edge + 0.05 * (noise(x * 9, z * 9) - 0.5)) / 0.07);
    const inHole = hole && Math.hypot(x - hole.x, z - hole.z) < 0.06;
    p.setY(i, soilHeight(x, z) - 0.05 * sink - (inHole ? 0.06 : 0));
    uv.setXY(i, x / SOIL_TILE, z / SOIL_TILE);
    soilTint(x, z, plants, c);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
