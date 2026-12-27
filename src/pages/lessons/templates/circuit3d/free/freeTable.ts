import { MathUtils, Matrix4, Vector3 } from "three";
import { simulateCircuit } from "../../circuit/logic/simulateCircuit";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import type { CircuitEdge, CircuitNode, CircuitTerminalRef, ComponentType, TerminalId } from "../../circuit/types";
import { SIDE_REACH, TERMINAL_Y, terminalKey, type Terminal } from "../layout";
import { POT_OHMS } from "../limit/limitCircuit";
import type { LedColor } from "../pieces/ledMaterials";
import type { Body } from "../useTableGestures";
import { START_VIEW, type Roam, type View } from "../view";

/**
 * Masa liberă: piesele stau într-o cutie, câte are cutia, și se pun oriunde pe masă.
 * Aici sunt doar regulile: ce e în cutie, unde încape o piesă, unde îi sunt capetele și ce face circuitul.
 */

export type FreeKind = "battery" | "switch" | "pot" | "resistor" | `led-${LedColor}`;

export interface FreePart {
  id: string;
  kind: FreeKind;
  /** Locul de pe masă; null = în cutie */
  at: { x: number; z: number } | null;
  /** Sferturi de tură, în sensul acelor de ceasornic; poate fi și între ele, și peste 4 */
  turn: number;
  /** Întrerupătorul pornit */
  on: boolean;
  /** Cât e dat butonul rotund, 0…1 */
  amount: number;
  /** Stricată până la o cutie nouă: LED sau potențiometru ars, baterii golite */
  burned: boolean;
}

export const colorOf = (kind: FreeKind): LedColor | null => (kind.startsWith("led-") ? (kind.slice(4) as LedColor) : null);

export const NAMES: Record<FreeKind, string> = {
  battery: "Bateriile",
  switch: "Întrerupător",
  pot: "Potențiometru",
  resistor: "Rezistor",
  "led-red": "LED roșu",
  "led-yellow": "LED galben",
  "led-green": "LED verde",
  "led-blue": "LED albastru",
  "led-white": "LED alb",
};

/** Câte două din fiecare, ca să se poată combina */
const STOCK: Record<FreeKind, number> = {
  battery: 2, switch: 2, pot: 2, resistor: 2, "led-red": 2, "led-yellow": 2, "led-green": 2, "led-blue": 2, "led-white": 2,
};
export const KINDS = Object.keys(STOCK) as FreeKind[];

export const newBox = (): FreePart[] =>
  KINDS.flatMap((kind) => Array.from({ length: STOCK[kind] }, (_, i) => ({ id: `${kind}-${i + 1}`, kind, at: null, turn: 0, on: false, amount: 0.5, burned: false })));

/** Masa de la început: un suport cu baterii bune e deja pe ea, restul în cutie. */
const START_AT = { x: 0, z: -3 };
export function startTable(burned: ReadonlySet<string> = new Set()): FreePart[] {
  const box = newBox().map((p) => ({ ...p, burned: burned.has(p.id) }));
  const pack = takeFrom(box, "battery");
  return box.map((p) => (p === pack && !p.burned ? { ...p, at: START_AT } : p));
}

/* ── Masa și cutia ─────────────────────────────────────────────────── */

/** Locul de lucru: mult mai mare decât se vede la început; restul se găsește mutând sau depărtând camera. */
export const TABLE = { x: 5, minZ: -9, maxZ: 3.8 };
export const BOX = { x: 2.3, minZ: 2.1, maxZ: 3.8, middle: 2.95 };
/** Cât de mici sunt piesele în cutie */
export const IN_BOX = 0.5;

/** Compartimentele: [stânga, dreapta] pe rândul din spate, apoi pe cel din față */
const ROWS: { kind: FreeKind; from: number; to: number }[][] = [
  [
    { kind: "battery", from: -2.3, to: -0.85 }, { kind: "switch", from: -0.85, to: 0.2 },
    { kind: "pot", from: 0.2, to: 1.4 }, { kind: "resistor", from: 1.4, to: 2.3 },
  ],
  (["red", "yellow", "green", "blue", "white"] as const).map((c, i) => ({ kind: `led-${c}` as const, from: -2.3 + i * 0.92, to: -2.3 + (i + 1) * 0.92 })),
];
export interface Slot { kind: FreeKind; minX: number; maxX: number; minZ: number; maxZ: number }
export const SLOTS: Slot[] = ROWS.flatMap((row, r) => row.map(({ kind, from, to }) => ({
  kind, minX: from, maxX: to, minZ: r ? BOX.middle : BOX.minZ, maxZ: r ? BOX.maxZ : BOX.middle,
})));
const SLOT = new Map(SLOTS.map((s) => [s.kind, s]));

/** Ce se vede la început: cutia întreagă și masa din fața ei */
export const FIT: Vector3[] = [-BOX.x, BOX.x].flatMap((x) => [new Vector3(x, 0, -5), new Vector3(x, 0.2, BOX.maxZ + 0.1)]);

export const ROAM: Roam = { x: 4, minZ: -8, maxZ: 3, maxZoom: 1.8 };
export const FREE_VIEW: View = { ...START_VIEW, z: -0.5 };

export interface Pose { x: number; y: number; z: number; turn: number; scale: number }

export function poseOf(part: FreePart): Pose {
  if (part.at) return { ...part.at, y: 0, turn: part.turn, scale: 1 };
  const slot = SLOT.get(part.kind)!;
  const second = part.id.endsWith("-2");
  // Bateriile stau una în fața celeilalte, restul una lângă alta
  const packs = part.kind === "battery";
  const spread = part.kind === "pot" ? 0.28 : 0.2;
  // Culcate în lungul compartimentului, ca să încapă câte două
  const turn = colorOf(part.kind) || part.kind === "resistor" ? 1 : 0;
  return { x: (slot.minX + slot.maxX) / 2 + (packs ? 0 : second ? spread : -spread), y: 0.04, z: (slot.minZ + slot.maxZ) / 2 + (packs ? (second ? 0.19 : -0.19) : 0), turn, scale: part.kind === "pot" ? IN_BOX / POT.scale : IN_BOX };
}

/* ── Capetele și locul ocupat ──────────────────────────────────────── */

export const LED_REACH = 0.62;
/** Potențiometrul e mai lat decât în lecția 5: de marginea gri se apucă, cu butonul portocaliu se reglează. */
export const POT = { scale: 1.3, reach: SIDE_REACH * 1.3 };
/** Suportul cu trei baterii, cu + spre stânga */
export const PACK = { half: 1.08, reach: 1.3, depth: 0.27 };

type Family = "battery" | "switch" | "pot" | "resistor" | "led";
const familyOf = (kind: FreeKind): Family => (colorOf(kind) ? "led" : (kind as Family));

/** Capetele fiecărei piese, neîntoarse. Al treilea picior al potențiometrului rămâne nefolosit. */
const ENDS: Record<Family, { id: TerminalId; x: number; z: number }[]> = {
  battery: [{ id: "+", x: -PACK.reach, z: 0 }, { id: "-", x: PACK.reach, z: 0 }],
  switch: [{ id: "a", x: 0, z: SIDE_REACH }, { id: "b", x: 0, z: -SIDE_REACH }],
  pot: [{ id: "a", x: 0, z: POT.reach }, { id: "wiper", x: 0, z: -POT.reach }],
  resistor: [{ id: "a", x: -SIDE_REACH, z: 0 }, { id: "b", x: SIDE_REACH, z: 0 }],
  led: [{ id: "+", x: LED_REACH, z: 0 }, { id: "-", x: -LED_REACH, z: 0 }],
};
/** Jumătate din corp, fără capete: pentru deget și pentru cât loc ocupă */
const BODY: Record<Family, { x: number; y: number; z: number }> = {
  battery: { x: PACK.half, y: 0.45, z: PACK.depth },
  switch: { x: 0.28, y: 0.45, z: 0.5 },
  pot: { x: 0.68, y: 0.45, z: 0.68 },
  resistor: { x: 0.42, y: 0.32, z: 0.2 },
  led: { x: 0.3, y: 1.12, z: 0.3 },
};

const spin = (x: number, z: number, turn: number) => {
  const v = new Vector3(x, 0, z).applyAxisAngle(new Vector3(0, 1, 0), (-turn * Math.PI) / 2);
  return { x: v.x, z: v.z };
};

export function terminalsOf(part: FreePart): Terminal[] {
  const { at } = part;
  if (!at) return [];
  return ENDS[familyOf(part.kind)].map(({ id, x, z }) => {
    const p = spin(x, z, part.turn);
    return { nodeId: part.id, terminal: id, position: new Vector3(at.x + p.x, TERMINAL_Y, at.z + p.z), outward: Math.atan2(p.z, p.x) };
  });
}

export function bodyOf(part: FreePart): Body {
  const { x, y, z } = BODY[familyOf(part.kind)];
  const at = part.at!;
  const toLocal = new Matrix4().makeRotationY((part.turn * Math.PI) / 2).multiply(new Matrix4().makeTranslation(-at.x, 0, -at.z));
  return { min: new Vector3(-x, 0, -z), max: new Vector3(x, y, z), toLocal };
}

/** Jumătate din dreptunghiul ocupat, în axele piesei, cu tot cu capete și cu puțin aer pentru clești */
export function footprint(part: FreePart): { x: number; z: number } {
  const body = BODY[familyOf(part.kind)];
  const ends = ENDS[familyOf(part.kind)];
  const x = Math.max(body.x, ...ends.map((e) => Math.abs(e.x) + 0.1)) + 0.05;
  // Semnele + și − stau în fața capetelor și trebuie să rămână la vedere.
  const signs = ends.some((e) => e.id === "+") ? 0.45 : 0;
  const z = Math.max(body.z, signs, ...ends.map((e) => Math.abs(e.z) + 0.1)) + 0.05;
  return { x, z };
}

/** Dreptunghiul ocupat, rotit: cele două axe ale lui, fiecare cât jumătate din latură */
function sidesOf(part: FreePart) {
  const { x, z } = footprint(part);
  return [spin(x, 0, part.turn), spin(0, z, part.turn)];
}
type Sides = ReturnType<typeof sidesOf>;
/** Cât se întinde dreptunghiul pe o direcție */
const along = (sides: Sides, x: number, z: number) => sides.reduce((sum, s) => sum + Math.abs(s.x * x + s.z * z), 0);

/** Două dreptunghiuri rotite se ating dacă nicio latură a lor nu dă o direcție care să le despartă. */
const overlap = (a: Sides, b: Sides, dx: number, dz: number) =>
  [...a, ...b].every((s) => {
    const length = Math.hypot(s.x, s.z);
    const [x, z] = [s.x / length, s.z / length];
    return Math.abs(dx * x + dz * z) < along(a, x, z) + along(b, x, z) - 0.01;
  });

const STEP = 0.2;
const snap = (v: number) => Math.round(v / STEP) * STEP;

const BOX_GAP = 0.2;
const BOX_SPACE = {
  at: { x: 0, z: (BOX.minZ + BOX.maxZ) / 2 },
  sides: [{ x: BOX.x + BOX_GAP, z: 0 }, { x: 0, z: (BOX.maxZ - BOX.minZ) / 2 + BOX_GAP }] as Sides,
};

/** Cel mai apropiat loc liber de cel dorit; null = nu mai încape. */
export function freeSpot(part: FreePart, wanted: { x: number; z: number }, parts: readonly FreePart[]): { x: number; z: number } | null {
  const sides = sidesOf(part);
  const mine = { x: along(sides, 1, 0), z: along(sides, 0, 1) };
  // Cutia ocupă și ea loc: piesele stau în jurul ei.
  const others = [BOX_SPACE, ...parts.filter((p) => p.at && p.id !== part.id).map((p) => ({ at: p.at!, sides: sidesOf(p) }))];
  let best: { x: number; z: number } | null = null;
  let bestDistance = Infinity;
  const left = Math.ceil((-TABLE.x + mine.x) / STEP);
  const right = Math.floor((TABLE.x - mine.x) / STEP);
  const far = Math.ceil((TABLE.minZ + mine.z) / STEP);
  const close = Math.floor((TABLE.maxZ - mine.z) / STEP);
  const from = { x: snap(wanted.x), z: snap(wanted.z) };
  for (let i = left; i <= right; i++) {
    for (let k = far; k <= close; k++) {
      const spot = { x: i * STEP, z: k * STEP };
      const distance = Math.hypot(spot.x - from.x, spot.z - from.z);
      if (distance >= bestDistance) continue;
      if (others.some((o) => overlap(sides, o.sides, o.at.x - spot.x, o.at.z - spot.z))) continue;
      best = spot;
      bestDistance = distance;
    }
  }
  return best;
}

export const overBox = (at: { x: number; z: number }) => Math.abs(at.x) < BOX.x + 0.1 && at.z > BOX.minZ - 0.1;
/** Cât o ții în mână, piesa nu iese de pe masă. */
export const heldAt = (to: Vector3) => ({ x: MathUtils.clamp(to.x, -TABLE.x, TABLE.x), z: MathUtils.clamp(to.z, TABLE.minZ, TABLE.maxZ) });

/** Piesa care iese din cutie: întâi una bună, abia apoi una arsă */
export const takeFrom = (parts: readonly FreePart[], kind: FreeKind): FreePart | undefined => {
  const inside = parts.filter((p) => p.kind === kind && !p.at);
  return inside.find((p) => !p.burned) ?? inside[0];
};

/** Aproape de un sfert de tură, piesa se îndreaptă singură. */
export const settleTurn = (turn: number) => (Math.abs(turn - Math.round(turn)) < 0.09 ? Math.round(turn) : turn);
/** O atingere duce piesa la următorul sfert de tură. */
export const nextTurn = (turn: number) => Math.floor(turn + 0.001) + 1;

/** Locurile posibile ale iconiței de rotire, în jurul piesei; întâi dreapta-sus, unde nu o acoperă mâna. */
export function gripSpots(part: FreePart): Vector3[] {
  const far = part.kind === "battery" ? 1 : 0.78;
  return [[1, -1], [-1, -1], [1, 1], [-1, 1]].map(([x, z]) => new Vector3(part.at!.x + x * far, TERMINAL_Y, part.at!.z + z * far));
}

/* ── Circuitul ─────────────────────────────────────────────────────── */

/** Practic izolator: leagă bateriile între ele doar pentru calcul (vezi `leaksOf`). Pe masa asta nu sunt motoare. */
const LEAK_OHMS = 1e9;

export const METADATA = parseCircuitMetadata({ models: { potentiometer: { electrical: { total_resistance_ohm: POT_OHMS } }, dc_motor: { electrical: { winding_resistance_ohm: LEAK_OHMS } } } });

const TYPE: Record<Family, ComponentType> = { battery: "battery", switch: "switch", pot: "potentiometer", resistor: "resistor", led: "led" };
/** La 4,5 V, rezistorul potrivit din catalog e cel de 100 Ω. */
const PART_ID: Record<Family, string> = { battery: "battery-4v5", switch: "switch", pot: "pot-10k", resistor: "resistor-100", led: "" };

export function nodesOf(parts: readonly FreePart[]): CircuitNode[] {
  return parts.filter((p) => p.at).map((p) => {
    const family = familyOf(p.kind);
    // Pentru simulator, `value` e partea din carbon dintre `a` și cursor.
    const state = { partId: PART_ID[family] || p.kind, on: p.on, burned: p.burned, value: 1 - p.amount };
    return { id: p.id, type: TYPE[family], position: { x: 0, y: 0 }, state };
  });
}

/** Piciorul nefolosit al potențiometrului e legat de cursor, cum se face și în realitate; simulatorul le cere pe toate trei. */
const tiesOf = (parts: readonly FreePart[]): CircuitEdge[] =>
  parts.filter((p) => p.at && p.kind === "pot").map((p) => ({ id: `tie-${p.id}`, from: { nodeId: p.id, terminal: "wiper" }, to: { nodeId: p.id, terminal: "b" } }));

/**
 * Simulatorul caută drumul închis și scurtcircuitul doar la prima baterie. Când sunt mai multe, o legătură
 * aproape izolatoare între toate bornele le face pe toate parte din aceeași rețea; curentul prin ea e neglijabil.
 */
function leaksOf(batteries: readonly FreePart[]): { nodes: CircuitNode[]; edges: CircuitEdge[] } {
  const nodes: CircuitNode[] = [];
  const edges: CircuitEdge[] = [];
  if (batteries.length < 2) return { nodes, edges };
  const leak = (from: CircuitTerminalRef, to: CircuitTerminalRef) => {
    const id = `leak-${nodes.length}`;
    nodes.push({ id, type: "dc_motor", position: { x: 0, y: 0 }, state: {} });
    edges.push({ id: `${id}+`, from, to: { nodeId: id, terminal: "+" } }, { id: `${id}-`, from: { nodeId: id, terminal: "-" }, to });
  };
  for (const { id } of batteries) {
    leak({ nodeId: id, terminal: "+" }, { nodeId: id, terminal: "-" });
    if (id !== batteries[0].id) leak({ nodeId: batteries[0].id, terminal: "-" }, { nodeId: id, terminal: "-" });
  }
  return { nodes, edges };
}

/** Curentul care iese dintr-un capăt al piesei în firele legate acolo */
const drawn = (id: string, terminal: TerminalId, edges: CircuitEdge[], currents: ReadonlyMap<string, number>) => edges.reduce((sum, e) => {
  const out = (end: CircuitTerminalRef) => (end.nodeId === id && end.terminal === terminal ? 1 : 0);
  return sum + (out(e.from) - out(e.to)) * (currents.get(e.id) ?? 0);
}, 0);

/** Bateriile goale și potențiometrul ars nu mai lasă curentul să treacă; de LED-ul ars știe simulatorul. */
const isDead = (p: FreePart) => p.burned && (p.kind === "battery" || p.kind === "pot");

export function runFree(all: readonly FreePart[], wired: CircuitEdge[]) {
  const dead = new Set(all.filter(isDead).map((p) => p.id));
  const parts = all.filter((p) => !dead.has(p.id));
  const edges = wired.filter((e) => !dead.has(e.from.nodeId) && !dead.has(e.to.nodeId));
  const batteries = parts.filter((p) => p.at && p.kind === "battery");
  const leaks = leaksOf(batteries);
  const run = simulateCircuit([...nodesOf(parts), ...leaks.nodes], [...edges, ...tiesOf(parts), ...leaks.edges], METADATA);
  if (batteries.length < 2 || run.shortCircuited) return run;
  const shorted = batteries.some((b) => Math.abs(drawn(b.id, "+", edges, run.wireCurrents)) > METADATA.simulation.short_circuit_current_a);
  return shorted ? { ...run, shortCircuited: true } : run;
}

/** Peste atât, cursorul arde stratul subțire de carbon. */
const POT_MAX_A = 0.1;
/** Cât rezistă fiecare: destul cât să apuci să desfaci un fir, iar potențiometrul cedează primul. */
const LASTS_MS = { battery: 5000, pot: 2500 };

/** Piesele care se încing acum și cât mai rezistă, în milisecunde */
export function heating(parts: readonly FreePart[], edges: CircuitEdge[], currents: ReadonlyMap<string, number>): Map<string, number> {
  const hot = new Map<string, number>();
  for (const { id, kind, at, burned } of parts) {
    if (!at || burned) continue;
    const through = (terminal: TerminalId) => Math.abs(drawn(id, terminal, edges, currents));
    if (kind === "battery" && through("+") > METADATA.simulation.short_circuit_current_a) hot.set(id, LASTS_MS.battery);
    if (kind === "pot" && through("a") > POT_MAX_A) hot.set(id, LASTS_MS.pot);
  }
  return hot;
}

export const lookupIn = (terminals: readonly Terminal[]) => {
  const byKey = new Map(terminals.map((t) => [terminalKey(t), t]));
  return (ref: CircuitTerminalRef): Terminal => {
    const found = byKey.get(terminalKey(ref));
    if (!found) throw new Error(`Capăt necunoscut: ${terminalKey(ref)}`);
    return found;
  };
};
