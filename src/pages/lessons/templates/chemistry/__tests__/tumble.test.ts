import { Quaternion, Ray, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { LUMP } from "../cutting";
import { JAR, TILE } from "../labLayout";
import { BEAKER_VESSEL, JAR_VESSEL, isInside, reach, route } from "../reach";
import { BEAKER, pieceAt, CONTACT } from "../sodiumModel";
import { makeSlab, pieceShape } from "../sodiumShape";
import { clearance, depthBelow, fall, hullOf, isResting, newBody } from "../tumble";

const small = hullOf(pieceShape(0.75), 0.7);
const big = hullOf(makeSlab(0, 1).geometry, 1, new Vector3(LUMP.length * 0.55, 1, 0));
const dropped = (hull: Vector3[], at: Vector3, vel = new Vector3()) => {
  const body = newBody(at, new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0.3).normalize(), 0.7), hull);
  body.vel.copy(vel);
  for (let i = 0; i < 400 && !isResting(body); i++) fall(body, 1 / 60);
  return body;
};
/** Cât de adânc a intrat în ceva, după ce s-a oprit */
const sunk = (body: ReturnType<typeof dropped>) => Math.min(...body.hull.map((h) => {
  const p = h.clone().applyQuaternion(body.turn).add(body.pos);
  return clearance(p.x, p.y, p.z, []);
}));

describe("căderea", () => {
  it("se oprește pe masă și pe placă, fără să intre în ele", () => {
    for (const [hull, at] of [[small, new Vector3(-5, 6, 9)], [small, new Vector3(TILE.x, 6, TILE.z)], [big, new Vector3(TILE.x, 6, TILE.z)], [big, new Vector3(4, 7, 14)]] as const) {
      const body = dropped([...hull], at);
      expect(body.age).toBeLessThan(3.5);
      expect(sunk(body)).toBeGreaterThan(-0.08);
      expect(body.pos.y).toBeLessThan(2.6);
    }
  });
  it("prin gura paharului ajunge înăuntru, iar pe lângă rămâne afară", () => {
    const inside = dropped(small, new Vector3(1, 12, 0.5));
    expect(isInside(BEAKER_VESSEL, inside.pos)).toBe(true);
    const outside = dropped(small, new Vector3(0, 5, 5), new Vector3(0, 0, -25));
    expect(isInside(BEAKER_VESSEL, outside.pos)).toBe(false);
  });
  it("pe marginea paharului cade într-o parte, nu rămâne în sticlă", () => {
    for (let x = 2.9; x < 3.9; x += 0.2) expect(dropped(small, new Vector3(x, 12, 0)).pos.y).toBeLessThan(2);
  });
});

describe("degetul", () => {
  const eye = new Vector3(2, 30, 40);
  const mouth = new Vector3(0, BEAKER.height, 0);
  const paper = new Vector3(TILE.x, 1, TILE.z);
  const through = (p: Vector3) => reach(new Ray(eye, p.clone().sub(eye).normalize()), [mouth, paper]);
  it("ajunge exact la lucrul peste care e", () => {
    expect(through(mouth).distanceTo(mouth)).toBeLessThan(0.8);
    expect(through(paper).distanceTo(paper)).toBeLessThan(0.8);
  });
  it("rămâne în fața sticlei cât e sub marginea paharului", () => {
    const p = through(new Vector3(0, 4, BEAKER.radius));
    expect(p.z).toBeGreaterThan(BEAKER.radius);
  });
  it("intră și iese din vase doar pe deasupra", () => {
    const inJar = new Vector3(JAR.x, 4, JAR.z);
    const up = route(inJar, paper, 4);
    expect([up.x, up.z]).toEqual([inJar.x, inJar.z]);
    expect(up.y).toBeGreaterThan(JAR_VESSEL.rim + 4);
    expect(route(new Vector3(0, 11, 5), mouth, 0.5).y).toBeGreaterThan(BEAKER.height);
    expect(route(paper, new Vector3(5, 2, 9), 0)).toEqual(new Vector3(5, 2, 9));
  });
});

it("reacția pornește de unde a căzut bucata și nu iese din pahar", () => {
  const setup = { edgeMm: 7, waterMl: 100, paper: false, seed: 3, entry: { x: -2.4, z: 1.1 } };
  expect(pieceAt(setup, CONTACT + 0.001).x).toBeCloseTo(-2.4, 1);
  for (let t = CONTACT; t < 4; t += 0.05) {
    const { x, z } = pieceAt(setup, t);
    expect(Math.hypot(x, z)).toBeLessThan(BEAKER.inner);
  }
  expect(depthBelow(small, new Quaternion())).toBeGreaterThan(0.1);
});
