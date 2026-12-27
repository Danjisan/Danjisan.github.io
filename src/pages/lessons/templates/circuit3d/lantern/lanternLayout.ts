import { CubicBezierCurve3, Euler, MathUtils, Quaternion, Vector3 } from "three";
import type { View } from "../view";
import type { CircuitEdge, CircuitNode, CircuitTerminalRef, TerminalId } from "../../circuit/types";
import { LED_AT, LED_REACH, RESISTOR_AT, SIDE_REACH, SWITCH_AT, TERMINAL_Y, initialNodes, terminalKey, type PartId, type Terminal } from "../layout";

/**
 * Lanterna lui Andrei: unde stă fiecare piesă în lanternă și unde ajunge pe masă.
 * În lanternă, axa e pe z: capul spre fundul mesei (z negativ), butonul spre elev. Pe masă, locurile sunt cele din proba 1.
 */

/** Celula LR14 (C): 50 × 26,2 mm, după IEC 60086. Trei în serie = 4,5 V. */
export const CELL_MM = { length: 50, diameter: 26.2 };
export const CELL = { length: 0.9, radius: (0.9 * CELL_MM.diameter) / CELL_MM.length / 2 };
export const CELLS_HALF = (CELL.length * 3) / 2;
export const NIPPLE = 0.05;

/** Conturul corpului: [z, raza], de la coadă spre cap. */
export const WALL = 0.05;
export const SHELL: [number, number][] = [
  [2.58, 0.3], [2.54, 0.34], [2.2, 0.34], [2.18, 0.37], [2.1, 0.37], [2.08, 0.34], [1.98, 0.34], [1.96, 0.37], [1.88, 0.37], [1.86, 0.34],
  [-1.38, 0.34], [-1.8, 0.64], [-2.1, 0.68], [-2.62, 0.68], [-2.7, 0.65],
];
export const HEAD_FRONT = -2.66;
/** Butonul rotund stă pe spatele lanternei, lângă cap (coordonatele lanternei) */
export const KNOB_ON_LANTERN = new Vector3(0, 0.33, -0.85);
/** Seara, din spatele lanternei: se vede și peretele pe care îl luminează */
export const EVENING_VIEW: View = { azimuth: MathUtils.degToRad(13), elevation: MathUtils.degToRad(28), zoom: 1.16, x: 0.1, z: -1.7 };

/** Capul e mai gros decât coada, deci lanterna stă puțin înclinată, sprijinită pe amândouă. */
const TILT = new Quaternion().setFromEuler(new Euler(0.0667, 0, 0));
const AXIS_Y = 0.527;

export type PieceId = "cells" | "button" | "res" | "led";
export const PIECES: PieceId[] = ["cells", "button", "res", "led"];

export interface Pose {
  position: Vector3;
  turn: Quaternion;
  scale: number;
}

const turn = (x: number, y: number) => new Quaternion().setFromEuler(new Euler(x, y, 0));
/** Din coordonatele lanternei în cele ale mesei */
export const LANTERN_FRAME: Pose = { position: new Vector3(0, AXIS_Y, 0), turn: TILT, scale: 1 };
const inLantern = (z: number, own: Quaternion, scale: number): Pose => ({
  position: new Vector3(0, 0, z).applyQuaternion(TILT).add(LANTERN_FRAME.position),
  turn: TILT.clone().multiply(own),
  scale,
});

const QUARTER = Math.PI / 2;
const TABLE_CELLS = 0.9;

export const POSES: Record<PieceId, { lantern: Pose; table: Pose }> = {
  // Culcate pe x, cu + spre stânga
  cells: {
    lantern: inLantern(0.6, turn(0, -QUARTER), 1),
    table: { position: new Vector3(0, CELL.radius * TABLE_CELLS, 2.15), turn: turn(0, 0), scale: TABLE_CELLS },
  },
  // Se apasă pe y
  button: {
    lantern: inLantern(2.42, turn(QUARTER, 0), 1),
    table: { position: new Vector3(SWITCH_AT.x, 0, SWITCH_AT.z), turn: turn(0, 0), scale: 1 },
  },
  res: {
    lantern: inLantern(-1.32, turn(0, -QUARTER), 0.45),
    table: { position: new Vector3(RESISTOR_AT.x, TERMINAL_Y, RESISTOR_AT.z), turn: turn(0, -QUARTER), scale: 1 },
  },
  // Cu + spre stânga, unde e rezistorul
  led: {
    lantern: inLantern(-1.75, turn(-QUARTER, 0).multiply(turn(0, Math.PI)), 0.5),
    table: { position: new Vector3(LED_AT.x, 0, LED_AT.z), turn: turn(0, Math.PI), scale: 1 },
  },
};

/** 0…1, lin la capete, între `from` și `to` */
const ease = (t: number, from: number, to: number) => MathUtils.smoothstep(t, from, to);

/** Drumul are doi timpi: piesele se ridică din lanternă, apoi merg la locul lor. */
export const moveAt = (out: number) => ease(out, 0.22, 1);
const LIFT = 0.95;

export function poseAt(piece: PieceId, out: number): Pose {
  const { lantern, table } = POSES[piece];
  const move = moveAt(out);
  const position = lantern.position.clone().lerp(table.position, move);
  position.y += LIFT * ease(out, 0, 0.35) * (1 - move);
  return {
    position,
    turn: lantern.turn.clone().slerp(table.turn, move),
    scale: MathUtils.lerp(lantern.scale, table.scale, move),
  };
}

export const place = (local: Vector3, { position, turn: q, scale }: Pose) => local.clone().multiplyScalar(scale).applyQuaternion(q).add(position);

/* ── Ce ține loc de fire ───────────────────────────────────────────── */

export type LinkId = "spring" | "band" | "lead" | "contact" | "plus" | "minus";

/** Unde ajung pe masă benzile care ies din baterii */
const STRIP_AT = { x: 1.35, z: 1.45 };
const onCells = (x: number, y: number, z: number) => {
  const { position, scale } = POSES.cells.table;
  return new Vector3(x, y, z).sub(position).divideScalar(scale);
};

interface End {
  piece: PieceId;
  /** Punctul de prindere, în coordonatele piesei */
  lantern: Vector3;
  table: Vector3;
}

interface Link {
  from: End;
  to: End;
  /** Încotro pleacă și de unde vine, față de capete (coordonatele lanternei, respectiv ale mesei) */
  bend: { lantern: [Vector3, Vector3]; table: [Vector3, Vector3] };
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const end = (piece: PieceId, lantern: Vector3, table = lantern): End => ({ piece, lantern, table });

export const LED_PLUS = end("led", v(0.68, TERMINAL_Y, 0));
export const LED_MINUS = end("led", v(-0.68, TERMINAL_Y, 0));
export const RES_A = end("res", v(-SIDE_REACH, 0, 0));
export const RES_B = end("res", v(SIDE_REACH, 0, 0));
/** Capetele benzilor: în lanternă stau lipite de baterii, pe masă ies în față, ca să se poată prinde un clește. */
export const CELLS_PLUS = end("cells", v(-CELLS_HALF - NIPPLE - 0.012, 0.1, 0), onCells(-STRIP_AT.x, TERMINAL_Y, STRIP_AT.z));
export const CELLS_MINUS = end("cells", v(CELLS_HALF + 0.012, 0.1, 0), onCells(STRIP_AT.x, TERMINAL_Y, STRIP_AT.z));
export const BUTTON_A = end("button", v(0, -0.02, 0), v(0, TERMINAL_Y, SIDE_REACH));
export const BUTTON_B = end("button", v(0.265, -0.07, 0), v(0, TERMINAL_Y, -SIDE_REACH));

export const LINKS: Record<LinkId, Link> = {
  spring: {
    from: CELLS_MINUS,
    to: BUTTON_A,
    bend: { lantern: [v(0, 0, 0.14), v(0, 0, -0.14)], table: [v(0, 0.1, -0.4), v(0, 0.1, 0.4)] },
  },
  band: {
    from: BUTTON_B,
    to: LED_MINUS,
    bend: { lantern: [v(0, 0, -1.4), v(-0.07, 0, 1.2)], table: [v(0.12, 0.2, -0.75), v(0.6, 0.2, 0)] },
  },
  lead: {
    from: LED_PLUS,
    to: RES_A,
    bend: { lantern: [v(0, 0, 0.08), v(0, 0, -0.05)], table: [v(-0.45, 0.12, 0), v(0, 0.12, -0.6)] },
  },
  // Lamela din față ar trebui să atingă + de la prima baterie. Aici e îndoită: asta e problema lanternei.
  contact: {
    from: RES_B,
    to: end("res", v(0.92, 0.38, 0), v(1.28, 0.16, 0)),
    bend: { lantern: [v(0, -0.02, 0.05), v(0, -0.06, -0.02)], table: [v(0, 0, 0.18), v(0, -0.04, -0.15)] },
  },
  plus: {
    from: end("cells", v(-CELLS_HALF - NIPPLE - 0.012, -0.1, 0)),
    to: CELLS_PLUS,
    bend: { lantern: [v(0, 0.06, 0), v(0, -0.06, 0)], table: [v(-0.12, 0.1, 0), v(0, 0, 0.35)] },
  },
  minus: {
    from: end("cells", v(CELLS_HALF + 0.012, -0.1, 0)),
    to: CELLS_MINUS,
    bend: { lantern: [v(0, 0.06, 0), v(0, -0.06, 0)], table: [v(0.12, 0.1, 0), v(0, 0, 0.35)] },
  },
};

/** După reparație, lamela din față ajunge la banda de la +. */
const REPAIRED: Link = {
  from: RES_B,
  to: CELLS_PLUS,
  bend: { lantern: [v(0, 0.05, 0.03), v(0, 0.05, -0.03)], table: [v(0, 0.12, 0.4), v(0, 0.12, -0.4)] },
};

export function linkCurve(id: LinkId, out: number, repaired = false): CubicBezierCurve3 {
  const { from, to, bend } = id === "contact" && repaired ? REPAIRED : LINKS[id];
  const move = moveAt(out);
  const at = (e: End) => place(e.lantern.clone().lerp(e.table, move), poseAt(e.piece, out));
  const handle = (i: 0 | 1) => bend.lantern[i].clone().applyQuaternion(TILT).lerp(bend.table[i], move);
  const a = at(from);
  const b = at(to);
  return new CubicBezierCurve3(a, a.clone().add(handle(0)), b.clone().add(handle(1)), b);
}

/* ── Circuitul de pe masă ──────────────────────────────────────────── */

const FRONT = Math.PI / 2;
const terminal = (nodeId: PartId, id: TerminalId, x: number, z: number, outward: number): Terminal =>
  ({ nodeId, terminal: id, position: v(x, TERMINAL_Y, z), outward });

export const LANTERN_TERMINALS: readonly Terminal[] = [
  terminal("bat", "+", -STRIP_AT.x, STRIP_AT.z, -FRONT),
  terminal("bat", "-", STRIP_AT.x, STRIP_AT.z, -FRONT),
  terminal("sw", "a", SWITCH_AT.x, SWITCH_AT.z + SIDE_REACH, FRONT),
  terminal("sw", "b", SWITCH_AT.x, SWITCH_AT.z - SIDE_REACH, -FRONT),
  terminal("led", "+", LED_AT.x - LED_REACH, LED_AT.z, Math.PI),
  terminal("led", "-", LED_AT.x + LED_REACH, LED_AT.z, 0),
  terminal("res", "a", RESISTOR_AT.x, RESISTOR_AT.z - SIDE_REACH, -FRONT),
  terminal("res", "b", RESISTOR_AT.x, RESISTOR_AT.z + SIDE_REACH, FRONT),
];

const BY_KEY = new Map(LANTERN_TERMINALS.map((t) => [terminalKey(t), t]));
export function lanternTerminalAt(ref: CircuitTerminalRef): Terminal {
  const found = BY_KEY.get(terminalKey(ref));
  if (!found) throw new Error(`Capăt necunoscut: ${terminalKey(ref)}`);
  return found;
}

/** Piesele lanternei; `on` = butonul e apăsat. La 4,5 V, rezistorul potrivit din catalog e cel de 100 Ω. */
export function lanternNodes(on: boolean): CircuitNode[] {
  const state: Record<string, CircuitNode["state"]> = {
    bat: { partId: "battery-4v5" },
    sw: { partId: "switch", on },
    res: { partId: "resistor-100" },
    led: { partId: "led-red" },
  };
  return initialNodes().map((n) => ({ ...n, state: state[n.id] }));
}

const at = (nodeId: PartId, id: TerminalId): CircuitTerminalRef => ({ nodeId, terminal: id });
export const RED_WIRE_ID = "red";
export const RED_FROM = at("bat", "+");
export const GAP_AT = at("res", "b");
/** Firele care țin loc de arc, bandă, lamelă și piciorul LED-ului. La început, cel roșu e desprins de la `GAP_AT`. */
export const LANTERN_WIRES: CircuitEdge[] = [
  { id: "w1", from: at("res", "a"), to: at("led", "+") },
  { id: "w2", from: at("led", "-"), to: at("sw", "b") },
  { id: "w3", from: at("sw", "a"), to: at("bat", "-") },
  { id: RED_WIRE_ID, from: RED_FROM, to: GAP_AT },
];
/** Unde stă la început cleștele desprins */
export const LOOSE_AT = v(-0.55, 0.1, 0.55);

/** Cleștele nu cade sub masă și nu se pierde: rămâne unde l-ai lăsat, în limitele mesei. */
export const restingAt = (free: Vector3) => free.clone().setY(LOOSE_AT.y).clamp(v(-1.6, 0, -2), v(1.6, 1, 1.9));
/** Unde ajunge un clește scos cu o atingere: puțin spre mijlocul gol al mesei. */
export const besideHome = (home: CircuitTerminalRef) => lanternTerminalAt(home).position.clone().lerp(v(0, 0, -0.4), 0.45).setY(LOOSE_AT.y);

/* ── Etichetele ────────────────────────────────────────────────────── */

export interface Callout {
  id: string;
  label: string;
  side: "left" | "right";
  at: Vector3;
}

const onPiece = (piece: PieceId, out: number, local = v(0, 0, 0)) => place(local, poseAt(piece, out));

export const CUT_CALLOUTS: Callout[] = [
  { id: "led", label: "LED-ul", side: "left", at: onPiece("led", 0, v(0, 0.7, 0)) },
  { id: "res", label: "Rezistor", side: "left", at: onPiece("res", 0) },
  { id: "cells", label: "Bateriile", side: "left", at: onPiece("cells", 0) },
  { id: "spring", label: "Arcul", side: "left", at: linkCurve("spring", 0).getPoint(0.5) },
  { id: "button", label: "Butonul", side: "left", at: onPiece("button", 0, v(0, 0.12, 0)) },
  { id: "band", label: "Banda", side: "right", at: linkCurve("band", 0).getPoint(0.55) },
];

export const TABLE_CALLOUTS: Callout[] = [
  { id: "band", label: "Banda de metal", side: "left", at: linkCurve("band", 1).getPoint(0.14) },
  { id: "spring", label: "Arcul", side: "left", at: linkCurve("spring", 1).getPoint(0.6) },
];
