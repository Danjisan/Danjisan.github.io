import { Quaternion, Vector3, type Ray } from "three";
import { JAR, LUMP_AT, LUMP_IN_JAR, TILE, TONGS_REST } from "./labLayout";
import { VESSELS, BEAKER_VESSEL, JAR_VESSEL, isInside, reach, route } from "./reach";
import { BEAKER, smooth } from "./sodiumModel";
import { depthBelow, fall, isResting, newBody, type Block, type Body } from "./tumble";

/** Cleștele și bucata din el: o apucă, o duce, o scapă. Fără React; `carry` se cheamă la fiecare cadru. */

export interface Load {
  body: Body;
  /** De unde se apucă, față de mijlocul bucății */
  grip: Vector3;
  /** Unde stă la început și unde se întoarce dacă ajunge într-un loc de unde nu se mai poate lua */
  home: { pos: Vector3; turn: Quaternion };
  /** Unde trebuie dusă */
  goal: "tile" | "beaker";
  /** Degetul a trecut peste ea: cleștele o prinde, chiar dacă degetul a mers deja mai departe */
  wanted: boolean;
  state: "rest" | "held" | "falling" | "settling";
  /** Unde se așază singură, după ce s-a oprit la locul bun */
  settle: { from: Vector3; pos: Vector3; turn: Quaternion; laid: boolean } | null;
  settled: number;
}

/** Degetul acoperă ce e sub el, așa că vârful cleștelui (`tip`) merge puțin mai sus decât degetul (`touch`). */
export interface Finger {
  tip: Ray;
  touch: Ray;
}

export interface Tongs {
  at: Vector3;
  speed: Vector3;
}

/** `missed` = a scăpat pe lângă; `back` = a rămas sau s-a întors de unde o luai; `laid` = bucata mare e pe hârtie; `splash` = a atins apa */
export type CarryEvent = "held" | "dropped" | "missed" | "back" | "laid" | "splash";

/** Mijlocul bucății mari, față de vârful ei */
export const LUMP_MIDDLE = new Vector3(2.3, 1, 0);
const UPRIGHT = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2);
const FLAT = new Quaternion();
const BEAKER_MOUTH = new Vector3(0, BEAKER.height, 0);
const PAPER = new Vector3(TILE.x, TILE.y + 0.8, TILE.z);
/** Cât de aproape de bucată trebuie să fie degetul ca să o prindă cleștele (cm) */
const NEAR = { tile: 2.1, beaker: 1.5 };
const FASTEST = 24;

export const lumpLoad = (hull: Vector3[]): Load => {
  const pos = LUMP_MIDDLE.clone().applyQuaternion(UPRIGHT).add(LUMP_IN_JAR);
  return { body: newBody(pos, UPRIGHT, hull), grip: new Vector3(0.3, 0.2, 0).sub(LUMP_MIDDLE), home: { pos, turn: UPRIGHT }, goal: "tile", wanted: false, state: "rest", settle: null, settled: 0 };
};

export const pieceLoad = (hull: Vector3[], pos: Vector3, turn: Quaternion): Load => ({
  body: newBody(pos, turn, hull),
  grip: new Vector3(0, 0.24, 0),
  home: { pos: pos.clone(), turn: turn.clone() },
  goal: "beaker",
  wanted: false,
  state: "rest",
  settle: null,
  settled: 0,
});

export const gripPoint = ({ body, grip }: Load) => grip.clone().applyQuaternion(body.turn).add(body.pos);
const onTile = (p: Vector3) => Math.abs(p.x - TILE.x) < TILE.width / 2 && Math.abs(p.z - TILE.z) < TILE.depth / 2;
/** Jos pe masă și nu în spatele unui vas, deci cleștele ajunge la ea */
const inFront = (p: Vector3) => p.y < 3 && p.z > -2 && VESSELS.every((v) => p.z > v.z + v.radius + 0.4 || Math.abs(p.x - v.x) > v.radius + 0.5);
/** Cât se ridică pe drumul de întoarcere, ca să treacă pe deasupra sticlei (cm) */
const ARC = 9;

function release(load: Load, tongs: Tongs) {
  const { body } = load;
  load.state = "falling";
  body.vel.copy(tongs.speed).clampLength(0, FASTEST);
  // Se întoarce puțin în aer, după cum mișcai mâna
  body.spin.set(body.vel.z * 0.12 + 0.6, 0.4, -body.vel.x * 0.12);
  body.still = body.age = 0;
}

/**
 * `finger` = null când nu ții cleștele; `auto` = de la tastatură, cleștele lucrează singur.
 * `onScreen` = locul se vede, deci bucata poate rămâne unde a căzut.
 * Mută `tongs` și bucata; întoarce ce s-a întâmplat acum.
 */
export function carry(load: Load, tongs: Tongs, finger: Finger | null, auto: boolean, dt: number, blocks: readonly Block[], level: number, onScreen: (at: Vector3) => boolean): CarryEvent | null {
  const { body } = load;
  const before = tongs.at.clone();
  const follow = (to: Vector3, seconds: number) => {
    tongs.at.lerp(to, 1 - Math.exp(-dt / seconds));
    if (dt > 0) tongs.speed.lerp(before.sub(tongs.at).divideScalar(-dt), 0.5);
  };
  let event: CarryEvent | null = null;
  if (!finger && !auto) load.wanted = false;

  if (load.state === "held") {
    if (!finger && !auto) {
      release(load, tongs);
      event = "dropped";
    } else {
      const upright = load.goal === "tile" && Math.hypot(tongs.at.x - JAR.x, tongs.at.z - JAR.z) < JAR.radius + 1;
      body.turn.slerp(load.goal === "tile" ? (upright ? UPRIGHT : FLAT) : load.home.turn, 1 - Math.exp(-dt / 0.14));
      const arm = load.grip.clone().applyQuaternion(body.turn);
      const below = arm.y + depthBelow(body.hull, body.turn);
      const target = finger
        ? reach(finger.tip, load.goal === "tile" ? [TONGS_REST.at, load.home.pos, PAPER] : [TONGS_REST.at, PAPER, BEAKER_MOUTH])
        : load.goal === "tile" ? LUMP_AT.clone().add(new Vector3(0.3, below + 0.25, 0)) : BEAKER_MOUTH.clone().setY(BEAKER.height + 1.6);
      if (load.goal === "tile" && isInside(BEAKER_VESSEL, target)) target.z = BEAKER.radius + 2.6;
      const floor = isInside(BEAKER_VESSEL, target) ? level + 0.4 : onTile(target) ? TILE.y : 0;
      target.y = Math.max(target.y, floor + below + 0.06);
      follow(route(tongs.at, target, below), 0.055);
      const want = tongs.at.clone().sub(arm);
      body.pos.lerp(want, 1 - Math.exp(-dt / 0.03));
      if (auto && tongs.at.distanceTo(target) < 0.3) {
        tongs.speed.set(0, 0, 0);
        release(load, tongs);
        event = "dropped";
      }
    }
  } else if ((finger || auto) && load.state === "rest") {
    const grip = gripPoint(load);
    load.wanted ||= auto || [finger!.tip, finger!.touch].some((ray) => ray.distanceToPoint(body.pos) < NEAR[load.goal] || ray.distanceToPoint(grip) < 1.4);
    const target = load.wanted ? grip : reach(finger!.tip, [TONGS_REST.at, body.pos, load.goal === "tile" ? PAPER : BEAKER_MOUTH]);
    follow(route(tongs.at, target, 0), 0.055);
    if (load.wanted && tongs.at.distanceTo(grip) < 0.35) {
      load.state = "held";
      load.wanted = false;
      event = "held";
    }
  } else if (finger) {
    follow(route(tongs.at, reach(finger.tip, [TONGS_REST.at, PAPER, BEAKER_MOUTH]), 0), 0.055);
  }

  if (load.state === "falling") {
    const oil = isInside(JAR_VESSEL, body.pos) && body.pos.y < JAR.oil;
    fall(body, dt, blocks, oil ? 9 : 0);
    const inBeaker = isInside(BEAKER_VESSEL, body.pos) && body.pos.y < BEAKER.height;
    if (inBeaker && load.goal === "beaker" && body.pos.y - 0.4 * depthBelow(body.hull, body.turn) < level) return "splash";
    if (isResting(body) || (inBeaker && load.goal === "tile")) {
      const paper = load.goal === "tile" && onTile(body.pos) && !inBeaker;
      const stays = !paper && !inBeaker && inFront(body.pos) && onScreen(body.pos);
      if (stays) load.state = "rest";
      else {
        load.state = "settling";
        load.settled = 0;
        load.settle = paper ? { from: body.pos.clone(), pos: LUMP_AT.clone().add(LUMP_MIDDLE), turn: FLAT, laid: true } : { from: body.pos.clone(), ...load.home, laid: false };
      }
      const back = isInside(JAR_VESSEL, body.pos) || (load.goal === "beaker" && onTile(body.pos));
      if (!paper) event = back ? "back" : "missed";
    }
  } else if (load.state === "settling" && load.settle) {
    load.settled = Math.min(1, load.settled + dt / (load.settle.laid ? 0.45 : 0.8));
    const k = smooth(0, 1, load.settled);
    body.pos.lerpVectors(load.settle.from, load.settle.pos, k);
    if (!load.settle.laid) body.pos.y += ARC * Math.sin(Math.PI * k);
    body.turn.slerp(load.settle.turn, 1 - Math.exp(-dt / 0.08));
    if (load.settled === 1) {
      body.pos.copy(load.settle.pos);
      body.turn.copy(load.settle.turn);
      load.state = "rest";
      if (load.settle.laid) event = "laid";
    }
  }
  return event;
}
