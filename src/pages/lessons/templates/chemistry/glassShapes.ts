import { BufferAttribute, BufferGeometry, LatheGeometry, Vector2, Vector3 } from "three";
import { pick } from "./noise";
import { BEAKER, G } from "./sodiumModel";

/** Forma paharului: întreg și împărțit în cioburi care știu încotro zboară. */

const LIP = 0.28;
const { radius: R, height: H } = BEAKER;

const PROFILE = [
  [0, 0.02], [R - 0.5, 0.02], [R - 0.22, 0.08], [R - 0.06, 0.24], [R, 0.5], [R, H - 0.75], [R + 0.04, H - 0.4], [R + LIP * 0.55, H - 0.12], [R + LIP, H],
].map(([x, y]) => new Vector2(x, y));

/** Pereții au nevoie de mai multe rânduri de puncte ca să se poată sparge. */
const DENSE = PROFILE.flatMap((from, i) => {
  const to = PROFILE[i + 1];
  if (!to) return [from];
  const parts = Math.max(1, Math.round(from.distanceTo(to) / 0.45));
  return Array.from({ length: parts }, (_, k) => from.clone().lerp(to, k / parts));
});

export function glassShape(profile = PROFILE): LatheGeometry {
  const shape = new LatheGeometry(profile, 72);
  // Ciocul, în stânga: buza iese în afară pe o bucată mică.
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const up = Math.max(0, y - (H - 1));
    if (!up || x >= 0) continue;
    const off = Math.atan2(z, -x) / 0.2;
    const bump = Math.exp(-off * off);
    const push = 1 + 0.17 * up * up * bump;
    at.setXYZ(i, x * push, y - 0.1 * up * bump, z * push);
  }
  shape.computeVertexNormals();
  return shape;
}

const SHARDS = 95;

interface Corner {
  at: Vector3;
  normal: Vector3;
}

/** Păstrează partea poligonului care e mai aproape de `mine` decât de `other`. */
function cut(corners: Corner[], mine: Vector3, other: Vector3): Corner[] {
  const side = ({ at }: Corner) => at.distanceToSquared(other) - at.distanceToSquared(mine);
  const kept: Corner[] = [];
  corners.forEach((from, i) => {
    const to = corners[(i + 1) % corners.length];
    const [a, b] = [side(from), side(to)];
    if (a >= 0) kept.push(from);
    if (a >= 0 !== b >= 0) {
      const k = a / (a - b);
      kept.push({ at: from.at.clone().lerp(to.at, k), normal: from.normal.clone().lerp(to.normal, k) });
    }
  });
  return kept;
}

export function shardShape(): BufferGeometry {
  const whole = glassShape(DENSE);
  const flat = whole.toNonIndexed();
  whole.dispose();
  const { position, normal } = flat.attributes;
  const seeds = Array.from({ length: SHARDS }, (_, i) => {
    const angle = pick(i, 41) * Math.PI * 2;
    return new Vector3(Math.sin(angle) * R, pick(i, 42) * H, Math.cos(angle) * R);
  });

  // Fiecare ciob e partea de sticlă cea mai apropiată de punctul lui: ies colțuri ascuțite, cu margini drepte.
  const shards: Corner[][] = seeds.map(() => []);
  for (let f = 0; f < position.count; f += 3) {
    const face = [0, 1, 2].map((k): Corner => ({ at: new Vector3().fromBufferAttribute(position, f + k), normal: new Vector3().fromBufferAttribute(normal, f + k) }));
    const middle = face[0].at.clone().add(face[1].at).add(face[2].at).divideScalar(3);
    const reach = Math.max(...face.map(({ at }) => at.distanceTo(middle)));
    const away = seeds.map((seed) => seed.distanceTo(middle));
    const limit = Math.min(...away) + 2 * reach;
    const near = seeds.map((_, i) => i).filter((i) => away[i] <= limit);
    for (const i of near) {
      let corners = face;
      for (const j of near) if (j !== i && corners.length) corners = cut(corners, seeds[i], seeds[j]);
      for (let k = 2; k < corners.length; k++) shards[i].push(corners[0], corners[k - 1], corners[k]);
    }
  }
  flat.dispose();

  const count = shards.reduce((sum, corners) => sum + corners.length, 0);
  const shape = new BufferGeometry();
  const make = (name: string, size: number) => {
    const attribute = new BufferAttribute(new Float32Array(count * size), size);
    shape.setAttribute(name, attribute);
    return attribute;
  };
  const [at, out, center, fly, spin] = [make("position", 3), make("normal", 3), make("aCenter", 3), make("aFly", 4), make("aSpin", 4)];
  let slot = 0;
  shards.forEach((corners, i) => {
    const mid = corners.reduce((sum, corner) => sum.add(corner.at), new Vector3()).divideScalar(Math.max(1, corners.length));
    // Fundul și câțiva colți de jos rămân în picioare.
    const stays = mid.y < 0.7 + 0.9 * pick(i, 43);
    const away = new Vector3(mid.x, 0, mid.z).normalize().multiplyScalar(stays ? 0 : 7 + 17 * pick(i, 44));
    const up = stays ? 0 : 3 + 17 * pick(i, 45);
    const lands = stays ? 0 : (up + Math.sqrt(up * up + 2 * G * (mid.y - 0.15))) / G;
    const axis = new Vector3(pick(i, 46) - 0.5, pick(i, 47) - 0.5, pick(i, 48) - 0.5).normalize();
    for (const corner of corners) {
      at.setXYZ(slot, corner.at.x, corner.at.y, corner.at.z);
      out.setXYZ(slot, corner.normal.x, corner.normal.y, corner.normal.z);
      center.setXYZ(slot, mid.x, mid.y, mid.z);
      fly.setXYZW(slot, away.x, up, away.z, lands);
      spin.setXYZW(slot, axis.x, axis.y, axis.z, stays ? 0 : (pick(i, 49) - 0.5) * 22);
      slot += 1;
    }
  });
  return shape;
}
