import { Quaternion, Ray, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { LUMP_MIDDLE, carry, gripPoint, lumpLoad, pieceLoad, type CarryEvent, type Load, type Tongs } from "../carrying";
import { LUMP_AT, TILE, TONGS_REST } from "../labLayout";
import { BEAKER, levelOf } from "../sodiumModel";
import { makeSlab, pieceShape } from "../sodiumShape";
import { BEAKER_VESSEL, isInside } from "../reach";
import { hullOf } from "../tumble";

const eye = new Vector3(2, 30, 40);
const at = (p: Vector3) => new Ray(eye, p.clone().sub(eye).normalize());
const level = levelOf(100);
const newTongs = (): Tongs => ({ at: TONGS_REST.at.clone(), speed: new Vector3() });
const lump = () => lumpLoad(hullOf(makeSlab(0, 1).geometry, 1, LUMP_MIDDLE));
const piece = () => pieceLoad(hullOf(pieceShape(0.75), 0.7), new Vector3(-2, 1, TILE.z), new Quaternion());

/** Rulează cadre cu degetul într-un loc (sau ridicat) și strânge ce s-a întâmplat */
function run(load: Load, tongs: Tongs, finger: Vector3 | null, seconds: number, seen = true, auto = false) {
  const events: CarryEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    const event = carry(load, tongs, finger && { tip: at(finger), touch: at(finger) }, auto, 1 / 60, [], level, () => seen);
    if (event) events.push(event);
    if (event === "splash" || event === "laid") break;
  }
  return events;
}

describe("cleștele", () => {
  it("scoate sodiul din borcan și îl lasă pe hârtie", () => {
    const [load, tongs] = [lump(), newTongs()];
    expect(run(load, tongs, gripPoint(load), 2)).toEqual(["held"]);
    run(load, tongs, new Vector3(TILE.x, 3, TILE.z), 2);
    expect(run(load, tongs, null, 5)).toEqual(["dropped", "laid"]);
    expect(load.body.pos.distanceTo(LUMP_AT.clone().add(LUMP_MIDDLE))).toBeLessThan(0.01);
  });
  it("prinde sodiul și dacă degetul doar trece peste el", () => {
    const [load, tongs] = [lump(), newTongs()];
    run(load, tongs, gripPoint(load), 0.05);
    expect(run(load, tongs, new Vector3(TILE.x, 3, TILE.z), 2)).toEqual(["held"]);
  });
  it("prinde bucata și cu degetul pus fix pe ea, deși vârful merge mai sus", () => {
    const [load, tongs] = [piece(), newTongs()];
    const touch = at(load.body.pos);
    const tip = at(load.body.pos.clone().add(new Vector3(0, 3, 0)));
    for (let i = 0; i < 90 && load.state !== "held"; i++) carry(load, tongs, { tip, touch }, false, 1 / 60, [], level, () => true);
    expect(load.state).toBe("held");
  });
  it("bucata lăsată deasupra paharului cade în apă, înăuntru", () => {
    const [load, tongs] = [piece(), newTongs()];
    run(load, tongs, gripPoint(load), 2);
    run(load, tongs, new Vector3(0, BEAKER.height, 0), 2);
    expect(run(load, tongs, null, 5)).toEqual(["dropped", "splash"]);
    expect(isInside(BEAKER_VESSEL, load.body.pos)).toBe(true);
  });
  it("scăpată pe drum rămâne pe masă și se poate lua din nou", () => {
    const [load, tongs] = [piece(), newTongs()];
    run(load, tongs, gripPoint(load), 2);
    run(load, tongs, new Vector3(-7, 3, 9), 2);
    expect(run(load, tongs, null, 5)).toEqual(["dropped", "missed"]);
    expect(load.state).toBe("rest");
    expect(load.body.pos.distanceTo(load.home.pos)).toBeGreaterThan(2);
    expect(run(load, tongs, gripPoint(load), 2)).toEqual(["held"]);
  });
  it("căzută în afara ecranului se întoarce la locul ei", () => {
    const [load, tongs] = [piece(), newTongs()];
    run(load, tongs, gripPoint(load), 2);
    run(load, tongs, new Vector3(-7, 3, 9), 2);
    run(load, tongs, null, 6, false);
    expect(load.body.pos.distanceTo(load.home.pos)).toBeLessThan(0.01);
  });
  it("scăpată înapoi pe hârtie nu e o greșeală", () => {
    const [load, tongs] = [piece(), newTongs()];
    run(load, tongs, gripPoint(load), 2);
    expect(run(load, tongs, null, 5)).toEqual(["dropped", "back"]);
  });
  it("de la tastatură face singur tot drumul", () => {
    const [load, tongs] = [piece(), newTongs()];
    expect(run(load, tongs, null, 4, true, true)).toContain("dropped");
    expect(run(load, tongs, null, 4)).toContain("splash");
  });
});
