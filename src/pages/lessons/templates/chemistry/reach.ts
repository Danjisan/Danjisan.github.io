import { Vector3, type Ray } from "three";
import { JAR } from "./labLayout";
import { BEAKER } from "./sodiumModel";

/**
 * De la deget la un loc din scenă. Degetul are doar două direcții; adâncimea vine din lucrurile spre care mergi:
 * aproape de borcan obiectul e la adâncimea borcanului, aproape de pahar la a paharului, iar între ele trece lin.
 */

export interface Vessel {
  x: number;
  z: number;
  radius: number;
  rim: number;
}

export const BEAKER_VESSEL: Vessel = { x: 0, z: 0, radius: BEAKER.radius, rim: BEAKER.height };
export const JAR_VESSEL: Vessel = { x: JAR.x, z: JAR.z, radius: JAR.radius, rim: JAR.height };
export const VESSELS = [BEAKER_VESSEL, JAR_VESSEL];

/** Cât loc rămâne între obiect și sticlă */
const GAP = 0.7;
const LOWEST = 0.3;

const across = (v: Vessel, p: { x: number; z: number }) => Math.hypot(p.x - v.x, p.z - v.z);
export const isInside = (v: Vessel, p: { x: number; z: number }) => across(v, p) < v.radius;

/** Unde lovește raza peretele din față al unui vas, sau null dacă trece pe deasupra ori pe lângă el */
function wallHit(ray: Ray, v: Vessel): Vector3 | null {
  const { origin: o, direction: d } = ray;
  const r = v.radius + GAP;
  const [ox, oz] = [o.x - v.x, o.z - v.z];
  const a = d.x * d.x + d.z * d.z;
  const b = ox * d.x + oz * d.z;
  const inside = b * b - a * (ox * ox + oz * oz - r * r);
  if (a < 1e-9 || inside <= 0) return null;
  const t = (-b - Math.sqrt(inside)) / a;
  const hit = ray.at(t, new Vector3());
  return t > 0 && hit.y > 0 && hit.y < v.rim ? hit : null;
}

/** `anchors` = lucrurile de la care pleci și spre care poți merge */
export function reach(ray: Ray, anchors: readonly Vector3[]): Vector3 {
  let sum = 0;
  let depth = 0;
  for (const anchor of anchors) {
    const weight = 1 / (ray.distanceSqToPoint(anchor) + 0.4) ** 1.5;
    sum += weight;
    depth += weight * anchor.z;
  }
  const { origin: o, direction: d } = ray;
  let t = (depth / sum - o.z) / d.z;
  // Nu coboară sub masă
  if (o.y + d.y * t < LOWEST) t = (LOWEST - o.y) / d.y;
  const point = ray.at(t, new Vector3());
  // Nu trece prin sticlă: alunecă pe peretele din față până ajunge deasupra marginii.
  for (const vessel of VESSELS) {
    const hit = wallHit(ray, vessel);
    if (hit && hit.distanceToSquared(o) < point.distanceToSquared(o)) point.copy(hit);
  }
  return point;
}

/** Următorul loc spre care merge vârful cleștelui: într-un vas se intră și se iese doar pe deasupra. `below` = cât atârnă sub vârf. */
export function route(at: Vector3, goal: Vector3, below: number): Vector3 {
  for (const vessel of VESSELS) {
    if (isInside(vessel, at) === isInside(vessel, goal)) continue;
    const high = vessel.rim + 0.35 + below;
    if (at.y < high - 0.15) return new Vector3(at.x, high + 0.4, at.z);
    return new Vector3(goal.x, Math.max(goal.y, high), goal.z);
  }
  return goal;
}
