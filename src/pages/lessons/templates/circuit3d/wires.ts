import { CubicBezierCurve3, Vector3 } from "three";
import type { CircuitEdge, CircuitTerminalRef } from "../circuit/types";
import { terminalAt, terminalKey, type Terminal } from "./layout";

/** Firele: ce se poate lega și forma lor (arc fix, calculat). */

const same = (a: CircuitTerminalRef, b: CircuitTerminalRef) => terminalKey(a) === terminalKey(b);

export type WireEnd = "from" | "to";
export const otherEnd = (end: WireEnd): WireEnd => (end === "from" ? "to" : "from");

const ref = ({ nodeId, terminal }: CircuitTerminalRef): CircuitTerminalRef => ({ nodeId, terminal });

/** Aceleași reguli ca în 2D: nu legăm o piesă cu ea însăși și nu dublăm un fir. `ignoreId` = firul care se mută. */
export function canConnect(edges: CircuitEdge[], a: CircuitTerminalRef, b: CircuitTerminalRef, ignoreId?: string): boolean {
  if (a.nodeId === b.nodeId) return false;
  return !edges.some(
    (e) => e.id !== ignoreId && ((same(e.from, a) && same(e.to, b)) || (same(e.from, b) && same(e.to, a))),
  );
}

/** Fără `crypto.randomUUID`: lipsește pe telefon când pagina e deschisă prin http, în rețeaua locală. */
function nextId(edges: CircuitEdge[]): string {
  return `w${1 + Math.max(0, ...edges.map((e) => Number(e.id.slice(1))))}`;
}

export function connect(edges: CircuitEdge[], from: CircuitTerminalRef, to: CircuitTerminalRef): CircuitEdge[] {
  if (!canConnect(edges, from, to)) return edges;
  return [...edges, { id: nextId(edges), from: ref(from), to: ref(to) }];
}

export function moveEnd(edges: CircuitEdge[], id: string, end: WireEnd, to: CircuitTerminalRef): CircuitEdge[] {
  return edges.map((e) =>
    e.id === id && canConnect(edges, e[otherEnd(end)], to, id) ? { ...e, [end]: ref(to) } : e,
  );
}

/** Cleștii prinși de un capăt: care fir și cu ce parte a lui. */
export function clipsOn(edges: CircuitEdge[], at: CircuitTerminalRef): { id: string; end: WireEnd }[] {
  return edges.flatMap((e) =>
    (["from", "to"] as const).filter((end) => same(e[end], at)).map((end) => ({ id: e.id, end })),
  );
}

/* ── Forma ─────────────────────────────────────────────────────────── */

export const CLIP_LENGTH = 0.4;
const CLIP_RISE = 0.09;
/** De unde se apucă un clește: unde intră firul în el, ca să se deosebească de capătul piesei */
const GRIP_ON_CURVE = 0.1;
/** Cât se întoarce cleștele spre celălalt capăt; restul îl face curba, care iese pe lângă piese */
const TURN = 0.6;
const MAX_TURN = (70 * Math.PI) / 180;
const FAN_STEP = (48 * Math.PI) / 180;

/** Capătul unui fir: prins de o piesă sau ținut în aer. */
export type Anchor = { terminal: CircuitTerminalRef } | { free: Vector3 };

export interface WireSpec {
  id: string;
  from: Anchor;
  to: Anchor;
}

export interface ClipPose {
  tip: Vector3;
  tail: Vector3;
  /** Punctul de unde se apucă */
  grip: Vector3;
}

export interface WireShape {
  id: string;
  curve: CubicBezierCurve3;
  from: ClipPose;
  to: ClipPose;
}

/** Unde e un capăt pe masa respectivă */
export type TerminalLookup = (ref: CircuitTerminalRef) => Terminal;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Încotro stă coada cleștelui: spre celălalt capăt, dar nu peste piesă. */
function clipAngle(anchor: Anchor, at: Vector3, towards: Vector3, lookup: TerminalLookup): number {
  const angle = Math.atan2(towards.z - at.z, towards.x - at.x);
  if ("free" in anchor) return angle;
  const { outward } = lookup(anchor.terminal);
  return outward + Math.min(MAX_TURN, Math.max(-MAX_TURN, wrap(angle - outward) * TURN));
}

function clipPose(tip: Vector3, angle: number): Omit<ClipPose, "grip"> {
  const tail = tip.clone().add(new Vector3(Math.cos(angle) * CLIP_LENGTH, CLIP_RISE, Math.sin(angle) * CLIP_LENGTH));
  return { tip, tail };
}

export function wireShapes(wires: WireSpec[], lookup: TerminalLookup = terminalAt): WireShape[] {
  const pointOf = (a: Anchor) => ("free" in a ? a.free : lookup(a.terminal).position);
  const taken = new Map<string, number[]>();
  /** Mai mulți clești pe același capăt se desfac în evantai. */
  const place = (anchor: Anchor, wanted: number): number => {
    if ("free" in anchor) return wanted;
    const key = terminalKey(anchor.terminal);
    const used = taken.get(key) ?? [];
    let angle = wanted;
    for (let k = 1; k < 8 && used.some((u) => Math.abs(wrap(u - angle)) < FAN_STEP * 0.95); k++) {
      angle = wanted + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * FAN_STEP;
    }
    taken.set(key, [...used, angle]);
    return angle;
  };

  return wires.map((wire, index) => {
    const a = pointOf(wire.from);
    const b = pointOf(wire.to);
    const angleA = place(wire.from, clipAngle(wire.from, a, b, lookup));
    const angleB = place(wire.to, clipAngle(wire.to, b, a, lookup));
    const from = clipPose(a, angleA);
    const to = clipPose(b, angleB);
    const span = from.tail.distanceTo(to.tail);
    const reach = Math.min(1.1, span * 0.42);
    // Înălțimi puțin diferite: la încrucișare, un fir trece vizibil peste celălalt.
    const rise = 0.1 + span * 0.13 + (index % 3) * 0.16;
    const handle = (clip: Omit<ClipPose, "grip">, angle: number) =>
      clip.tail.clone().add(new Vector3(Math.cos(angle) * reach, rise, Math.sin(angle) * reach));
    const curve = new CubicBezierCurve3(from.tail, handle(from, angleA), handle(to, angleB), to.tail);
    // Un clește desprins se apucă de mijlocul lui: nu mai are lângă el un capăt cu care să se încurce.
    const grip = (anchor: Anchor, clip: Omit<ClipPose, "grip">, t: number) =>
      "free" in anchor ? clip.tip.clone().lerp(clip.tail, 0.5) : curve.getPoint(t);
    return {
      id: wire.id,
      curve,
      from: { ...from, grip: grip(wire.from, from, GRIP_ON_CURVE) },
      to: { ...to, grip: grip(wire.to, to, 1 - GRIP_ON_CURVE) },
    };
  });
}

export const specOf = (e: CircuitEdge): WireSpec => ({ id: e.id, from: { terminal: e.from }, to: { terminal: e.to } });
