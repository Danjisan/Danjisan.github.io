import { Color, Matrix4, Quaternion, Vector3 } from "three";
import { BLOOM, type Bloom } from "../engine/blooms";
import { clamp01 } from "../engine/curves";
import { GERMINATED_STAGE, HEIGHT_FROM_STAGE } from "../engine/step";
import type { PlantStructure, StemNode } from "../engine/structure";
import type { PlantState } from "../engine/types";
import { vary } from "../engine/variation";
import { MICRO_ZONES, shownBloom, type MicroZone } from "../microscope/slides";
import { CROWN_DEPTH, POT_BOTTOM, leafColor, mix, stemColor } from "./labModels";

/**
 * Forma plantei crescute nod cu nod: din `PlantStructure` în poziții, fără React.
 * Tulpina, codițele și rădăcinile sunt tuburi; frunzele sunt piesele din `fasole_parts.glb`.
 * Coordonatele ghiveciului: solul la y = 0, sticla spre privitor (z pozitiv), fereastra în spate (z negativ).
 */

export type PartName =
  | "part_leaf"
  | "part_leaflet"
  | "part_leaflet_left"
  | "part_leaflet_right"
  | "part_cotyledon"
  | "part_flower"
  | "part_pod";

export interface PlantPart {
  key: string;
  part: PartName;
  position: Vector3;
  quaternion: Quaternion;
  scale: number;
  color: string;
  /** Influențele morph targets ale piesei, în ordinea din GLB */
  morphs: number[];
  /** Desprinsă de plantă: cade sau e deja pe masă */
  fallen?: true;
}

export interface TubePath {
  /** Aceeași codiță are aceeași cheie de la o oră la alta */
  key?: string;
  points: Vector3[];
  radii: number[];
  /** Câte o culoare pe punct */
  colors: Color[];
}

/**
 * Lumina din acest moment, cum o simt frunzele. La fasole fiecare foliolă are la bază o articulație
 * (pulvinul) cu care se întoarce singură după lumină ziua și se lasă în jos noaptea.
 */
export interface LeafLight {
  /** Direcția spre lumină, lungime 1 */
  dir: [number, number, number];
  /** 0 = zi, 1 = noapte */
  night: number;
  /** Direcția medie a zilei: după ea se hotărăsc lucrurile care nu au voie să se schimbe de la o oră la alta */
  noon: [number, number, number];
}

export interface SeedCoat {
  position: Vector3;
  quaternion: Quaternion;
  /** Lățimea, grosimea și lungimea față de sămânța uscată */
  scale: [number, number, number];
}

export interface PlantShape {
  /** Tulpina, din colet în sus; lipsește cât timp e doar sămânță */
  stem: TubePath | null;
  petioles: TubePath[];
  /** Coaja seminței: întâi îmbracă cotiledoanele, apoi rămâne goală în pământ și putrezește */
  coat: SeedCoat | null;
  parts: PlantPart[];
  /** Vârful tulpinii */
  tip: Vector3;
  /** Cât se întinde planta în lateral și în spate, de la tulpina din ghiveci (m) */
  reach: { side: number; back: number };
  /** Punctul atins pentru microscop, pe zone */
  micro: Partial<Record<MicroZone, Vector3>>;
}

const UP = new Vector3(0, 1, 0);
/** Cât se înclină față de verticală un internod crescut cu lumina dintr-o parte. */
const MAX_LEAN = (9 * Math.PI) / 180;
const STEM_STEP = 0.0035;

const PRIMARY_LENGTH = 0.062;
const PRIMARY_PETIOLE = 0.024;
const LEAFLET_LENGTH = 0.076;
const TRIFOLIATE_PETIOLE = 0.062;
const FLOWER_LENGTH = 0.02;
const POD_LENGTH = 0.088;
/** Codița comună a florilor de la un nod */
const RACEME_LENGTH = 0.045;
const COTYLEDON_LENGTH = 0.021;
/** Cât încape în coajă; cotiledoanele se umflă după ce ies */
const COTYLEDON_IN_COAT = 0.0105;
/** Lungimea seminței uscate din `fasole_seed.glb` (m) */
const SEED_LENGTH = 0.0169;
/** Peste cât din vârf se întinde cârligul (m) */
const HOOK_LENGTH = 0.026;
/** `stage` între care coaja goală putrezește */
const COAT_ROT = [0.2, 0.42];
/** `stage` la care cotiledoanele golite încep să cadă, și când au căzut de tot */
const COTYLEDON_DROP = [0.6, 0.7];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

/** Orientarea unei frunze: nervura cât mai aproape de `along`, fața de sus spre `normal`. */
function leafFrame(along: Vector3, normal: Vector3): Quaternion {
  const n = normal.clone().normalize();
  const x = along.clone().addScaledVector(n, -along.dot(n)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, n, x.clone().cross(n)));
}

/** Apleacă frunza spre pământ, în jurul propriei axe transversale. */
function droop(q: Quaternion, amount: number): Quaternion {
  if (amount <= 0) return q;
  const x = new Vector3(1, 0, 0).applyQuaternion(q);
  const across = new Vector3(0, 0, 1).applyQuaternion(q);
  const down = new Vector3(0, -1, 0).addScaledVector(across, across.y);
  if (down.lengthSq() < 1e-4) return q;
  down.normalize();
  const angle = Math.atan2(x.clone().cross(down).dot(across), x.dot(down));
  return new Quaternion().setFromAxisAngle(across, angle * amount).multiply(q);
}

/** 0 = încă în sămânță, 1 = partea de tulpină de sub pământ a crescut toată. */
function sproutOf(plant: PlantState): number {
  return clamp01((plant.stage - GERMINATED_STAGE) / (HEIGHT_FROM_STAGE - GERMINATED_STAGE));
}

/** Pe ce parte e culcată sămânța; tot acolo se îndoaie cârligul. */
function seedSide(seed: number): number {
  return vary(seed, "side") < 0 ? -1 : 1;
}

/** Jumătate din lățimea frunzei, din zecime în zecime de la prindere spre vârf (față de lungime), ca în piesele 3D. */
const PRIMARY_HALF_WIDTH = [0.38, 0.44, 0.45, 0.45, 0.42, 0.37, 0.28, 0.18, 0.07, 0, 0];
const LEAFLET_HALF_WIDTH = [0.1, 0.22, 0.32, 0.37, 0.37, 0.33, 0.25, 0.16, 0.08, 0.03, 0];

function bladeHalfWidth(widths: number[], u: number): number {
  const at = clamp01(u) * (widths.length - 1);
  const i = Math.min(widths.length - 2, Math.floor(at));
  return lerp(widths[i], widths[i + 1], at - i);
}

/** O păstaie, văzută de frunzele care îi fac loc. */
interface HangingPod {
  points: Vector3[];
  /** Locul ei, văzut de sus față de tulpină; ține doar de sămânță, deci frunza nu se răzgândește cât crește păstaia */
  home: Vector3;
  /** 0..1: o păstaie abia pornită nu împinge încă nimic */
  grown: number;
}

const POD_SAMPLES = 8;

/**
 * Cât (m) trebuie dată frunza la o parte ca păstaia să treacă pe lângă ea, și în ce parte.
 * Crește treptat, pe măsură ce păstaia se apropie de frunză.
 */
function roomNeeded(blade: PlantPart, yaw: number, pod: HangingPod): { shift: number; side: number; point: Vector3 } {
  const side = pod.home.dot(outward(yaw + Math.PI / 2)) < 0 ? -1 : 1;
  // Primele frunze au lobi în spatele prinderii.
  const [widths, base] = blade.part === "part_leaf" ? [PRIMARY_HALF_WIDTH, -0.15] : [LEAFLET_HALF_WIDTH, 0.05];
  const toBlade = blade.quaternion.clone().invert();
  let best = { shift: 0, side, point: pod.points[0] };
  for (const point of pod.points) {
    const { x: u, y, z } = point.clone().sub(blade.position).applyQuaternion(toBlade).divideScalar(blade.scale);
    const near = 1 - smoothstep(0.1, 0.35, Math.abs(y - (0.03 - 0.19 * u * u)));
    const along = smoothstep(base - 0.2, base, u) * (1 - smoothstep(0.92, 1.1, u));
    const shift = pod.grown * blade.scale * Math.max(0, bladeHalfWidth(widths, u) + ROOM_MARGIN - side * z) * near * along;
    if (shift > best.shift) best = { shift, side, point };
  }
  return best;
}

/** După ce se așază frunzele la ora asta */
interface Pose {
  light: Vector3;
  night: number;
}

/** Cât loc rămâne între păstaie și marginea frunzei (față de lungimea frunzei) */
const ROOM_MARGIN = 0.1;
/** Cu cât se întoarce cel mult o frunză pentru păstăile dintr-o parte (rad) */
const ROOM_MAX_TURN = 0.6;
/** Cât frunza se întoarce, își schimbă și înclinarea spre soare: puțin în plus acoperă diferența */
const ROOM_GAIN = 1.4;

/** Cu cât (rad) se dă frunza la o parte, în jurul tulpinii, ca păstăile să atârne pe lângă ea. */
function leafAside(blades: PlantPart[], yaw: number, at: Vector3, pods: HangingPod[]): number {
  let left = 0;
  let right = 0;
  for (const pod of pods) {
    for (const blade of blades) {
      const { shift, side, point } = roomNeeded(blade, yaw, pod);
      const turn = shift / Math.max(0.03, Math.hypot(point.x - at.x, point.z - at.z));
      if (side > 0) right = Math.max(right, turn);
      else left = Math.max(left, turn);
    }
  }
  return ROOM_GAIN * (Math.min(ROOM_MAX_TURN, right) - Math.min(ROOM_MAX_TURN, left));
}

/** Așază frunza la locul ei de acum, dată la o parte din calea păstăilor. */
function makeRoom<T extends { blades: PlantPart[] }>(
  lay: (aside: number, pose: Pose) => T,
  poses: { now: Pose; calm: Pose },
  yaw: number,
  at: Vector3,
  pods: HangingPod[],
): T {
  // Hotărât în poziția de la amiază: altfel frunza s-ar muta încoace și încolo în fiecare zi.
  return lay(pods.length > 0 ? leafAside(lay(0, poses.calm).blades, yaw, at, pods) : 0, poses.now);
}

const LEAFLETS = [
  { part: "part_leaflet", turn: 0, stalk: 0.27, scale: 1 },
  { part: "part_leaflet_left", turn: 1.36, stalk: 0.05, scale: 0.9 },
  { part: "part_leaflet_right", turn: -1.36, stalk: 0.05, scale: 0.9 },
] as const;

const outward = (yaw: number) => new Vector3(Math.cos(yaw), 0, Math.sin(yaw));

/**
 * Încotro pleacă frunza de la nodul `i`, privind de sus (rad). La fasole frunzele compuse alternează pe două
 * părți, dar tulpina se răsucește cât crește: alternanța se rotește, iar planta are frunze de jur împrejur.
 */
function leafYaw(seed: number, i: number): number {
  const primary = 0.15 + 0.8 * vary(seed, "twist");
  if (i <= 1) return primary + (i === 0 ? Math.PI / 2 : 0);
  const turn = (vary(seed, "spin") < 0 ? -1 : 1) * (0.32 + 0.14 * vary(seed, "spinRate"));
  // Prima frunză compusă iese între cele două frunze dintâi, pe o parte sau pe cealaltă.
  const first = primary + (vary(seed, "mirror") < 0 ? -1 : 1) * (Math.PI / 2 + 0.25 * vary(seed, "firstLeaf"));
  return first + (i - 2) * (Math.PI + turn) + 0.18 * vary(seed, "yaw", i);
}

/**
 * Spre ce parte iese ciorchinele de la nodul `i`: din subsuoara frunzei lui, dar spre golul dintre frunzele de
 * dedesubt, ca păstăile să atârne pe lângă ele. Ține doar de `seed`, deci nu se mută cât crește planta.
 */
function racemeYaw(seed: number, i: number): number {
  const own = leafYaw(seed, i);
  const below = [i - 1, i - 2, i - 3].filter((j) => j >= 1).flatMap((j) =>
    (j === 1 ? [leafYaw(seed, 1), leafYaw(seed, 1) + Math.PI] : [leafYaw(seed, j)]).map((yaw) => ({ yaw, near: 1 + 0.25 * (i - 1 - j) })),
  );
  let best = own;
  let bestRoom = -Infinity;
  for (let offset = -1.6; offset <= 1.61; offset += 0.2) {
    const room = Math.min(...below.map(({ yaw, near }) => near * Math.acos(Math.cos(own + offset - yaw)))) - 0.08 * Math.abs(offset);
    if (room > bestRoom) [best, bestRoom] = [own + offset, room];
  }
  return best + 0.12 * vary(seed, "racemeYaw", i);
}

/** La fiecare nod tulpina face un mic cot, în partea opusă frunzei; înclinarea fiecărui internod față de verticală (rad). */
function stemKinks(structure: PlantStructure): Vector3[] {
  const { seed } = structure;
  let previous = new Vector3();
  return structure.nodes.map((node, i) => {
    const own = new Vector3(vary(seed, "kinkX", i), 0, vary(seed, "kinkZ", i)).multiplyScalar(i < 2 ? 0.05 : 0.08);
    if (i >= 2) own.addScaledVector(outward(leafYaw(seed, i - 1)), -0.11);
    // Un internod abia pornit continuă direcția celui de sub el; cotul apare pe măsură ce crește.
    previous = previous.clone().lerp(own, clamp01(node.internodeCm / 1.8));
    return previous;
  });
}

interface StemPath {
  points: Vector3[];
  /** Punctul de la distanța `s` (m) de la colet */
  at: (s: number) => Vector3;
  /** Încotro crește tulpina la distanța `s` */
  direction: (s: number) => Vector3;
  /** Distanța de la colet până la nodul `i` */
  nodeAt: number[];
}

function stemPath(structure: PlantStructure, sprout: number, wilt: number): StemPath {
  const { seed } = structure;
  const nodeAt: number[] = [];
  let total = CROWN_DEPTH * sprout ** 1.3;
  for (const n of structure.nodes) {
    total += n.internodeCm / 100;
    nodeAt.push(total);
  }
  const mids = structure.nodes.map((_, i) => ((i === 0 ? 0 : nodeAt[i - 1]) + nodeAt[i]) / 2);
  /** Valoarea de la distanța `s`, trecând lin de la mijlocul unui internod la următorul. */
  const along = (values: number[], s: number): number => {
    const next = mids.findIndex((m) => m > s);
    if (next === 0) return (values[0] * s) / Math.max(1e-6, mids[0]);
    if (next < 0) return values[values.length - 1];
    const t = (s - mids[next - 1]) / Math.max(1e-6, mids[next] - mids[next - 1]);
    return lerp(values[next - 1], values[next], t);
  };
  const leans = structure.nodes.map((n) => n.lean);
  const kinks = stemKinks(structure);
  const kinkX = kinks.map((k) => k.x);
  const kinkZ = kinks.map((k) => k.z);

  const facing = seedSide(seed);
  // Sămânța stă culcată; tulpina care crește o ridică și o întoarce cu vârful în jos.
  const bend = structure.hook * lerp(1.75 + 0.25 * vary(seed, "seedTilt"), 2.5, smoothstep(0, 1, sprout));
  const hookLength = Math.max(1e-4, Math.min(HOOK_LENGTH, total));
  const maxLean = MAX_LEAN * (1 + 0.25 * vary(seed, "lean"));
  const wobble = [0.05 + 0.03 * vary(seed, "wobble"), 55 + 14 * vary(seed, "wobble", 1), 3 * vary(seed, "wobble", 2)];
  const sway = [0.05 + 0.03 * vary(seed, "sway"), 41 + 10 * vary(seed, "sway", 1), 3 * vary(seed, "sway", 2)];
  const direction = (s: number): Vector3 => {
    // Vârful se îndoaie în planul din față (cârlig, ofilire); spre lumină tulpina se apleacă în spate.
    const free = smoothstep(0.015, 0.05, s);
    const side =
      (wobble[0] * Math.sin(s * wobble[1] + wobble[2]) + along(kinkX, s)) * free +
      facing * wilt * 1.3 * smoothstep(0.5, 1, s / Math.max(1e-6, total)) * smoothstep(0.02, 0.05, total) +
      facing * bend * (1 - smoothstep(0.08 * hookLength, hookLength, total - s));
    const back = maxLean * along(leans, s) + (sway[0] * Math.sin(s * sway[1] + sway[2]) - along(kinkZ, s)) * free;
    return new Vector3(Math.sin(side), Math.cos(side) * Math.cos(back), -Math.sin(back) * Math.abs(Math.cos(side))).normalize();
  };

  const count = Math.max(8, Math.ceil(total / STEM_STEP));
  const step = total / count;
  const points = [new Vector3(0, -CROWN_DEPTH, 0)];
  for (let i = 0; i < count; i++) points.push(points[i].clone().addScaledVector(direction((i + 0.5) * step), step));
  const at = (s: number) => {
    if (step <= 0) return points[0].clone();
    const x = Math.min(count - 1e-6, Math.max(0, s / step));
    const i = Math.floor(x);
    return points[i].clone().lerp(points[i + 1], x - i);
  };
  return { points, at, direction, nodeAt };
}

/** Raza la colet, unde tulpina devine rădăcină; amândouă pornesc de aici, ca să nu se vadă o treaptă. */
function collarRadius(structure: PlantStructure, plant: PlantState): number {
  const sprout = sproutOf(plant);
  return lerp(0.0018, 0.0034, plant.stage) * lerp(0.55, 1, sprout) * (1 - 0.35 * structure.nodes[0].stretch);
}

/**
 * Coaja stă pe cotiledoane până când cârligul începe să le tragă în sus; pământul o ține,
 * deci ele alunecă afară, iar ea rămâne unde era.
 */
function seedCoat(structure: PlantStructure, plant: PlantState): SeedCoat | null {
  const left = 1 - smoothstep(COAT_ROT[0], COAT_ROT[1], plant.stage);
  if (left <= 0) return null;
  const buried: PlantStructure = {
    ...structure,
    hook: 1,
    nodes: [{ ...structure.nodes[0], internodeCm: 0, lean: 0 }],
  };
  const stem = stemPath(buried, sproutOf(plant), 0);
  const along = stem.direction(stem.nodeAt[0]);
  const swell = 1 + 0.2 * Math.min(1, plant.germination * 5);
  const emptied = smoothstep(HEIGHT_FROM_STAGE, 0.17, plant.stage);
  const length = SEED_LENGTH * swell;
  // Axa lungă a modelului e Z, cea subțire Y (spre privitor).
  const flat = new Vector3(0, 0, 1);
  return {
    position: stem.at(stem.nodeAt[0]).addScaledVector(along, length * 0.44),
    quaternion: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(flat.clone().cross(along), flat, along)),
    scale: [
      swell * 1.15 * lerp(1, 0.7, emptied) * left,
      swell * 1.3 * lerp(1, 0.4, emptied) * left,
      swell * left,
    ],
  };
}

/** Coordonatele unui punct din frunză (lungime 1, în lungul nervurii) în ghiveci. */
function alongLeaf(part: PlantPart, t: number): Vector3 {
  return new Vector3(t * part.scale, 0, 0).applyQuaternion(part.quaternion).add(part.position);
}

/** Foliolele unei frunze nu cad odată, ci una după alta, în cam o zi; codița, după ele. */
const FALL_HOURS = 4;
const PETIOLE_DROP = [30, 42];

function fallStart(seed: number, i: number, k: number): number {
  return 1 + 9 * k + 4 * (1 + vary(seed, "fall", i * 3 + k));
}

/** Frunza desprinsă: cade legănându-se și rămâne culcată pe masă, lângă ghiveci. */
function fallenLeaf(part: PlantPart, seed: number, id: number, t: number): PlantPart {
  const yaw = Math.PI * (1 + vary(seed, "landYaw", id));
  const across = outward(yaw + Math.PI / 2);
  const land = outward(yaw).multiplyScalar(0.108 + 0.014 * vary(seed, "landAway", id));
  // Culcată de-a lungul farfuriei, nu spre ea
  land.addScaledVector(across, -0.5 * part.scale).setY(POT_BOTTOM + 0.003 + 0.0008 * (id % 5));
  const sway = Math.sin(t * Math.PI * 3) * 0.02 * (1 - t);
  const position = part.position.clone().lerp(land, smoothstep(0, 1, t)).addScaledVector(across, sway);
  position.y = lerp(part.position.y, land.y, t ** 1.5);
  return {
    ...part,
    position,
    quaternion: part.quaternion.clone().slerp(leafFrame(across, UP), smoothstep(0, 1, t)),
    morphs: [part.morphs[0], lerp(part.morphs[1], 0.25, t)],
    fallen: true,
  };
}

export function plantShape(structure: PlantStructure, plant: PlantState, leafLight: LeafLight): PlantShape {
  const { dry } = structure;
  // O plantă care moare de foame se lasă treptat, chiar dacă are apă; după moarte se usucă în câteva zile.
  const weak = 0.6 * smoothstep(0.5, 0, plant.health);
  const wilt = Math.max(clamp01(1 - plant.turgor), lerp(weak, 1, smoothstep(0, 0.4, dry)));
  const browning = smoothstep(0.35, 1, dry);
  const { nodes, plan, seed } = structure;
  const sprout = sproutOf(plant);
  const stem = stemPath(structure, sprout, wilt);
  const petioles: TubePath[] = [];
  const parts: PlantPart[] = [];
  const micro: PlantShape["micro"] = {};

  const length = stem.nodeAt[stem.nodeAt.length - 1];
  const baseRadius = lerp(0.0018, 0.0034, plant.stage) * lerp(0.55, 1, sprout);
  const segment = length / (stem.points.length - 1);
  const nodeOf = (s: number): StemNode => nodes[Math.max(0, stem.nodeAt.findIndex((end) => end >= s))];
  const stemTube: TubePath = {
    points: stem.points,
    radii: stem.points.map((_, i) =>
      Math.max(0.0007, baseRadius * lerp(1, 0.4, (i * segment) / length) * (1 - 0.35 * nodeOf(i * segment).stretch)),
    ),
    colors: stem.points.map((_, i) => {
      const s = i * segment;
      // Sub pământ tulpina rămâne albă.
      const green = plant.chlorophyll * (1 - 0.4 * nodeOf(s).stretch) * smoothstep(CROWN_DEPTH * 0.6, CROWN_DEPTH * 1.6, s);
      return new Color(stemColor(green, browning));
    }),
  };

  // O plantă ținută la întuneric nu mai are ritm de zi și noapte.
  const now: Pose = { light: new Vector3(...leafLight.dir), night: leafLight.night * clamp01(plant.recentLight / 0.12) };
  const calm: Pose = { light: new Vector3(...leafLight.noon), night: 0 };
  const newest = Math.max(1, nodes.length - 1);
  const petiole = (key: string, points: Vector3[], radius: number, chlorophyll: number) => {
    const color = new Color(stemColor(chlorophyll, browning));
    petioles.push({
      key,
      points,
      radii: points.map((_, i) => radius * lerp(1, 0.65, i / (points.length - 1))),
      colors: points.map(() => color),
    });
  };

  // Ciorchinii: ies de la subsuoara frunzei; florile stau pe ei în sus, păstăile atârnă de greutate.
  const hanging: HangingPod[] = [];
  const racemes = new Map<number, Bloom[]>();
  for (const b of structure.blooms) racemes.set(b.node, [...(racemes.get(b.node) ?? []), b]);
  const shownFlower = plant.status === "dead" ? undefined : shownBloom(structure.blooms, "flower");
  const shownPod = shownBloom(structure.blooms, "pod");
  for (const [i, blooms] of racemes) {
    const at = stem.at(stem.nodeAt[i]);
    const grown = smoothstep(0, BLOOM.opens, blooms[0].age + 0.5);
    if (grown <= 0) continue;
    const load = Math.max(...blooms.map((b) => (b.fate === "set" ? b.length : 0)));
    const yaw = racemeYaw(seed, i);
    const out = outward(yaw);
    const pitch = lerp(lerp(1, 0.45, load), -0.3, wilt);
    const rise = out.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(UP, Math.sin(pitch));
    const stalk = RACEME_LENGTH * grown * (1 + 0.25 * vary(seed, "racemeLength", i));
    const onStalk = (t: number) => at.clone().addScaledVector(rise, stalk * t).addScaledVector(UP, -0.2 * stalk * load * t * t);
    petiole(`r${i}`, [0, 0.33, 0.67, 1].map(onStalk), 0.0011, plant.chlorophyll);

    blooms.forEach((b) => {
      if (b.age <= 0 || b.left <= 0) return;
      const k = i * 10 + b.slot;
      const base = onStalk(1 - (0.75 * (blooms.length - 1 - b.slot)) / Math.max(1, blooms.length - 1));
      // Pe rând de o parte și de alta a codiței, ca păstăile vecine să nu crească una prin alta
      const side = b.slot % 2 === 0 ? 1 : -1;
      const aside = outward(yaw + side * (1.45 + 0.15 * vary(seed, "bloomYaw", k)));
      const wither = smoothstep(BLOOM.sets - 0.3, BLOOM.sets + 1.4, b.age);
      const flower = FLOWER_LENGTH * smoothstep(-0.5, BLOOM.opens, b.age) * (1 - wither) * b.left;
      // Floarea privește în afară, nu perfect din profil
      const face = aside.clone().addScaledVector(out, 0.7).normalize().addScaledVector(UP, lerp(0.35, -0.9, Math.max(wither, wilt))).normalize();
      const hang = smoothstep(0.1, 0.7, b.length);
      const podAlong = face.clone().lerp(aside.clone().multiplyScalar(0.2).addScaledVector(UP, -1), hang).normalize();
      const stem0 = base.clone().addScaledVector(b.fate === "set" ? podAlong : face, 0.006 * grown);
      petiole(`b${i}:${b.slot}`, [base, stem0], 0.0008, plant.chlorophyll);
      if (b === shownFlower) micro.flower = stem0.clone().addScaledVector(face, 0.4 * flower);
      if (flower > 0.0008) {
        // Caliciul verde din care ies petalele: o cupă mică, strânsă la gură
        const sepal = new Color(stemColor(plant.chlorophyll, browning));
        const cup = [[-0.06, 0.04], [0, 0.085], [0.08, 0.1], [0.17, 0.085], [0.21, 0.05]];
        petioles.push({
          points: cup.map(([s]) => stem0.clone().addScaledVector(face, s * flower)),
          radii: cup.map(([, r]) => r * flower),
          colors: cup.map(() => sepal),
        });
        parts.push({
          key: `f${i}:${b.slot}`,
          part: "part_flower",
          position: stem0,
          quaternion: leafFrame(face, UP.clone().addScaledVector(aside, -0.2)),
          scale: flower,
          // Petalele își au culorile în piesă; aici doar le înverzim mugurele și le rumenim la veștejire.
          color: mix(mix("#dcecb4", "#ffffff", smoothstep(1.5, BLOOM.opens, b.age)), "#a98a58", Math.max(browning, wither)),
          morphs: [1 - smoothstep(BLOOM.opens - 1.2, BLOOM.opens + 0.2, b.age), Math.max(wither, wilt * 0.7)],
        });
      }
      if (b.fate === "set" || b.length > 0) {
        const dry = smoothstep(BLOOM.full, BLOOM.dry, b.age);
        const size = POD_LENGTH * (0.06 + 0.94 * b.length) * lerp(0.75, 1, b.seeds / 7) * b.left * smoothstep(BLOOM.sets, BLOOM.sets + 1, b.age);
        if (size > 0.001) {
          const quaternion = leafFrame(podAlong, aside.clone().multiplyScalar(-1).addScaledVector(outward(6 * vary(seed, "podTurn", k)), 0.3));
          hanging.push({
            points: Array.from({ length: POD_SAMPLES }, (_, n) => {
              const t = n / (POD_SAMPLES - 1);
              // Păstaia e curbată spre vârf, ca în piesa 3D
              return new Vector3(t, -0.2 * t ** 2.5, 0).multiplyScalar(size).applyQuaternion(quaternion).add(stem0);
            }),
            home: outward(yaw).multiplyScalar(RACEME_LENGTH).addScaledVector(aside, 0.012),
            grown: smoothstep(0, 0.6, b.length) * b.left,
          });
          parts.push({
            key: `p${i}:${b.slot}`,
            part: "part_pod",
            position: stem0,
            quaternion,
            scale: size,
            color: mix(mix("#7db552", "#dcc583", dry), "#94703f", browning * (1 - dry)),
            morphs: [b.fill],
          });
          if (b === shownPod) micro.pod = alongLeaf(parts[parts.length - 1], 0.45);
        }
      }
    });
  }

  /** Pune piesa pe plantă sau, dacă frunza s-a desprins, undeva pe drumul ei spre masă. */
  const addLeaf = (part: PlantPart, i: number, k: number, shedHours: number): boolean => {
    const falling = clamp01((shedHours - fallStart(seed, i, k)) / FALL_HOURS);
    parts.push(falling > 0 ? fallenLeaf(part, seed, i * 3 + k, falling) : part);
    return falling === 0;
  };

  nodes.forEach((node, i) => {
    const at = stem.at(stem.nodeAt[i]);
    // Mugurele continuă tulpina: atârnă când vârful e îndoit în cârlig.
    const stemUp = stem.direction(stem.nodeAt[i]);
    const { leaf } = node;
    // Pe o plantă moartă frunzele se usucă pe rând, de jos în sus.
    const parched = smoothstep(0, 0.5, dry * 1.3 - 0.6 * (i / Math.max(1, nodes.length - 1)) - 0.1 * vary(seed, "parch", i));
    const color = leafColor(leaf.chlorophyll, Math.max(parched, leaf.damage, smoothstep(24, 240, leaf.shedHours)), leaf.aging);

    if (node.kind === "cotyledon") {
      const left = 1 - smoothstep(COTYLEDON_DROP[0], COTYLEDON_DROP[1], plant.stage);
      if (left <= 0) return;
      const shrivel = 1 - plant.starchReserve;
      // Cât timp vârful atârnă, cotiledoanele stau lipite, în prelungirea lui; se desfac când se ridică.
      const spread = smoothstep(0, 1, leaf.open) * smoothstep(-0.2, 0.7, stemUp.y);
      const pitch = lerp(0.5, -0.5, Math.max(wilt, 0.7 * shrivel));
      const grown = smoothstep(0.11, 0.2, plant.stage);
      // Perpendicular pe primele două frunze, ca la planta adevărată.
      [0, Math.PI].forEach((turn, k) => {
        const out = outward(leafYaw(seed, i) + turn);
        const along = out.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(UP, Math.sin(pitch));
        const normal = UP.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(out, -Math.sin(pitch));
        const inner = new Vector3(0, 0, k === 0 ? -1 : 1);
        const part: PlantPart = {
          key: `${i}:${k}`,
          part: "part_cotyledon",
          position: at,
          quaternion: leafFrame(stemUp, inner).slerp(leafFrame(along, normal), spread),
          scale: lerp(COTYLEDON_IN_COAT, COTYLEDON_LENGTH, grown) * lerp(1, 0.7, shrivel) * left,
          color: "",
          morphs: [shrivel],
        };
        parts.push(part);
        if (k === 0) micro.seed = alongLeaf(part, 0.6).add(new Vector3(0, 0, 0.004 * (1 - spread)));
      });
      return;
    }

    if (leaf.size < 0.02) return;
    const open = smoothstep(0.1, 1, leaf.open);
    // În mugure foliolele stau strânse ca niște file; primele frunze se deschid din două jumătăți ușor căuș.
    // Întâi se răsfiră din mugure, apoi se desfac: așa nu trec una prin alta.
    const spread = smoothstep(0, 0.55, open);
    const closed = 1 - smoothstep(0.3, 1, open);
    const morphs = [node.kind === "primary" ? 0.12 * closed : closed, wilt];
    // Frunzele tinere se întorc mai mult după lumină; cele bătrâne rămân aproape cum au crescut.
    const youth = i / newest;
    const tilt = 0.17 * vary(seed, "tilt", i);
    const { leafScale } = plan[i];

    /** Frunza sau foliola care pleacă spre `out`: poziția de repaus, apoi cât se întoarce spre lumină. */
    const orient = (out: Vector3, own: number, budAlong: Vector3, budNormal: Vector3, { light, night }: Pose): Quaternion => {
      const tracking = structure.facing * lerp(0.55, 1.35, youth) * (1 - 0.5 * night) * (1 - wilt);
      const drop = Math.max(wilt * 0.7, 0.22 * night);
      const normal = UP.clone()
        .addScaledVector(out, 0.32)
        .add(new Vector3(tilt + own, 0, tilt * 0.6 - own))
        .addScaledVector(light, tracking * (1 + own));
      const flat = droop(leafFrame(out, normal), drop * (1 + own));
      return leafFrame(budAlong, budNormal).slerp(flat, spread);
    };
    /** Fața de sus în mugure: spre tulpină când vârful e drept, spre afară când atârnă; așa frunza iese fără să se răsucească. */
    const budFace = (out: Vector3): Vector3 =>
      UP.clone().multiplyScalar(Math.sqrt(1 - Math.min(1, stemUp.y ** 2))).addScaledVector(out, -stemUp.y);
    /** Codița pornește spre `out`, dar se trage puțin spre partea luminată. */
    const turnToLight = (out: Vector3, { light }: Pose): Vector3 =>
      out.clone().add(new Vector3(light.x, 0, light.z).multiplyScalar(0.35 * structure.facing)).normalize();
    const petiolePath = (out: Vector3, len: number, from: Vector3, { night }: Pose): Vector3[] => {
      // Frunzele tinere stau mai ridicate, deasupra celor deja întinse.
      const pitch = lerp(lerp(node.kind === "primary" ? 0.6 : 1.3, 0.66 + tilt + 0.2 * vary(seed, "petiolePitch", i) + 0.2 * night + 0.4 * (1 - leaf.size), spread), -0.4, wilt);
      const dir = out.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(UP, Math.sin(pitch));
      // Primele două frunze ies din sămânță față în față: codițele lor rămân depărtate, ca să nu se taie.
      dir.lerp(stemUp, (1 - spread) * (node.kind === "primary" ? 0.25 : 0.8)).normalize();
      return [0, 0.25, 0.5, 0.75, 1].map((t) =>
        from.clone().addScaledVector(dir, len * t).addScaledVector(UP, 0.14 * len * Math.sin(Math.PI * t)),
      );
    };

    if (node.kind === "primary") {
      [0, Math.PI].forEach((turn, k) => {
        const yaw = leafYaw(seed, i) + turn;
        const scale = leafScale * (1 + 0.07 * vary(seed, "primarySize", k));
        const stub = lerp(1, 0.2, smoothstep(PETIOLE_DROP[0], PETIOLE_DROP[1], leaf.shedHours));
        const lay = (aside: number, pose: Pose) => {
          const out = turnToLight(outward(yaw + 0.12 * vary(seed, "primaryYaw", k)), pose).applyAxisAngle(UP, aside);
          const path = petiolePath(out, PRIMARY_PETIOLE * leaf.size * stub, at, pose);
          const part: PlantPart = {
            key: `${i}:${k}`,
            part: "part_leaf",
            position: path[path.length - 1],
            quaternion: orient(out, 0.12 * vary(seed, "own", k), stemUp.clone().addScaledVector(out, 0.7), budFace(out), pose),
            scale: PRIMARY_LENGTH * leaf.size * scale,
            color,
            morphs,
          };
          return { path, blades: [part] };
        };
        const { path, blades: [part] } = makeRoom(lay, { now, calm }, yaw, at, hanging);
        petiole(`l${i}:${k}`, path, lerp(0.0007, 0.0012, leaf.size), leaf.chlorophyll);
        if (addLeaf(part, i, k, leaf.shedHours) && k === 0) micro.leaf = micro.stomata = alongLeaf(part, 0.45);
      });
      return;
    }

    // După foliole cade și codița; rămâne un ciot.
    const stub = lerp(1, 0.12, smoothstep(PETIOLE_DROP[0], PETIOLE_DROP[1], leaf.shedHours));
    const reach = TRIFOLIATE_PETIOLE * leafScale * (1 + 0.2 * vary(seed, "petiole", i)) * stub;
    const size = LEAFLET_LENGTH * leaf.size * leafScale;
    /** Toată frunza, rotită cu `aside` în jurul tulpinii față de locul ei. */
    const lay = (aside: number, pose: Pose) => {
      const out = turnToLight(outward(leafYaw(seed, i)), pose).applyAxisAngle(UP, aside);
      const path = petiolePath(out, reach * leaf.size, at, pose);
      const fork = path[path.length - 1];
      const budAlong = stemUp.clone().addScaledVector(out, 0.35).normalize();
      const budAcross = budAlong.clone().cross(out).normalize();
      const leaflets = LEAFLETS.map(({ part, turn, stalk, scale }, k): PlantPart => {
        const leafletOut = out.clone().applyAxisAngle(UP, turn * lerp(1, 0.75, wilt));
        const quaternion = orient(
          leafletOut,
          0.09 * vary(seed, "own", i * 3 + k),
          budAlong.clone().addScaledVector(budAcross, -Math.sign(turn) * 0.7),
          budFace(out),
          pose,
        );
        const position = new Vector3(size * stalk, 0, 0).applyQuaternion(quaternion).add(fork);
        return { key: `${i}:${k}`, part, position, quaternion, scale: size * scale, color, morphs };
      });
      return { path, blades: leaflets };
    };
    const { path, blades: leaflets } = makeRoom(lay, { now, calm }, leafYaw(seed, i), at, hanging);
    const fork = path[path.length - 1];
    petiole(`l${i}`, path, lerp(0.0006, 0.0014, leaf.size), leaf.chlorophyll);
    leaflets.forEach((leaflet, k) => {
      if (leaf.shedHours < PETIOLE_DROP[1]) petiole(`l${i}:${k}`, [fork, leaflet.position], 0.0009 * lerp(0.6, 1, leaf.size) * stub, leaf.chlorophyll);
      const attached = addLeaf(leaflet, i, k, leaf.shedHours);
      // Punctul de microscop trece pe o frunză compusă abia când e mare; rămâne pe la mijlocul plantei, dacă mai sunt frunze acolo.
      const fits = attached && k === 0 && leaf.size > 0.6 && leaf.aging < 0.5;
      if (fits && (!micro.leaf || i <= 0.6 * newest)) micro.leaf = micro.stomata = alongLeaf(leaflet, 0.45);
    });
  });

  const reach = { side: 0, back: 0 };
  for (const part of parts) {
    if (part.fallen) continue;
    for (const [x, z] of [[1, 0], [0.4, 0.35], [0.4, -0.35]]) {
      const p = new Vector3(x, 0, z).multiplyScalar(part.scale).applyQuaternion(part.quaternion).add(part.position);
      reach.side = Math.max(reach.side, Math.abs(p.x));
      reach.back = Math.max(reach.back, -p.z);
    }
  }
  return { stem: length > 0.0005 ? stemTube : null, petioles, coat: seedCoat(structure, plant), parts, tip: stem.points[stem.points.length - 1], reach, micro };
}

// --- Rădăcinile -------------------------------------------------------------------------------

/** Interiorul ghiveciului (m): rădăcinile ocolesc pereții și fundul. */
const ROOT_X_MAX = 0.061;
const ROOT_Y_MIN = -0.151;

const LATERAL_COUNT = 13;

/** Rădăcină laterală: adâncimea, partea, panta (rad), lungimea maximă (m). */
function lateral(seed: number, k: number) {
  const v = (trait: string) => vary(seed, trait, k);
  const swap = v("rootSwap") > 0.6 ? -1 : 1;
  return {
    y: -0.029 - (k + 0.38 * v("rootY")) * 0.0082,
    side: (k % 2 === 0 ? 1 : -1) * seedSide(seed) * swap,
    slope: 0.45 + 0.05 * k + 0.24 * v("rootSlope"),
    length: (0.052 - 0.0022 * k) * (1 + 0.34 * v("rootLength")),
  };
}

export interface RootShape {
  /** Rădăcina principală, din colet în jos; continuă tulpina. Lipsește până crapă sămânța */
  tap: TubePath | null;
  laterals: TubePath[];
  nodules: { position: Vector3; radius: number }[];
  /** Punctele atinse pentru microscop */
  micro: PlantShape["micro"];
}

/** De aici nodozitățile se văd bine pe rădăcină, deci se pot privi și la microscop. */
const MICRO_NODULATION = 0.12;

/** Rădăcinile: întâi radicula care iese din sămânță, apoi ramificațiile; nodozitățile cresc cu `nodulation`. */
export function rootShape(structure: PlantStructure, plant: PlantState, color: Color): RootShape {
  const { seed, rootGrowth: growth } = structure;
  const { nodulation } = plant;
  // Radicula iese din sămânță înainte de tulpină, spre sfârșitul germinării.
  const radicle = 0.22 * smoothstep(0.55, 1, plant.germination) + 0.78 * sproutOf(plant);
  const depth = CROWN_DEPTH + 0.046 * radicle + (0.076 + 0.008 * vary(seed, "tapDepth")) * growth;
  const laterals: TubePath[] = [];
  const nodules: RootShape["nodules"] = [];
  if (radicle <= 0.01) return { tap: null, laterals, nodules, micro: {} };

  const bends = [0.0035 + 0.0015 * vary(seed, "tap"), 95 + 25 * vary(seed, "tap", 1), 3 * vary(seed, "tap", 2)];
  const start = Math.sin(bends[2]);
  // La colet rădăcina coboară drept, în prelungirea tulpinii.
  const tapX = (y: number) => {
    const below = -CROWN_DEPTH - y;
    return bends[0] * (Math.sin(bends[2] - below * bends[1]) - start) * smoothstep(0, 0.03, below);
  };
  const add = (points: Vector3[], from: number, to: number) => {
    const n = points.length - 1;
    laterals.push({ points, radii: points.map((_, i) => lerp(from, to, i / n)), colors: points.map(() => color) });
  };

  const tapLength = depth - CROWN_DEPTH;
  const collar = Math.min(collarRadius(structure, plant), 0.3 * tapLength);
  const thick = Math.min(collar, lerp(0.0013, 0.0021, growth));
  const collarColor = new Color(stemColor(0, smoothstep(0.35, 1, structure.dry)));
  const downTap = Array.from({ length: 21 }, (_, i) => {
    // Mai multe puncte sus, unde tulpina se subțiază în rădăcină
    const below = tapLength * (i / 20) ** 1.4;
    return { below, y: -CROWN_DEPTH - below };
  });
  const tap: TubePath = {
    points: downTap.map(({ y }) => new Vector3(tapX(y), y, 0)),
    radii: downTap.map(({ below }) => lerp(lerp(collar, thick, smoothstep(0, 0.022, below)), 0.0004, (below / tapLength) ** 1.5)),
    colors: downTap.map(({ below }) => collarColor.clone().lerp(color, smoothstep(0, 0.02, below))),
  };

  Array.from({ length: LATERAL_COUNT }, (_, k) => lateral(seed, k)).forEach((root, k) => {
    // O rădăcină laterală pornește după ce vârful rădăcinii principale a trecut de ea.
    const age = clamp01((depth + root.y) / 0.055);
    const length = root.length * age * lerp(0.6, 1, growth);
    if (length < 0.002) return;
    const points = [new Vector3(tapX(root.y), root.y, 0)];
    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      const slope = root.slope + (0.35 * s) / steps + 0.16 * vary(seed, "rootBend", k * 10 + s);
      const p = points[s - 1].clone().add(
        new Vector3((root.side * Math.cos(slope) * length) / steps, (-Math.sin(slope) * length) / steps, 0),
      );
      p.x = Math.min(ROOT_X_MAX, Math.max(-ROOT_X_MAX, p.x));
      p.y = Math.max(ROOT_Y_MIN, p.y);
      points.push(p);
    }
    add(points, lerp(0.0005, 0.0009, age * growth), 0.00025);
    for (const at of [2, 3, 4]) {
      const branch = 0.014 * clamp01((age * growth - 0.12 * at) / 0.4) * (1 + 0.4 * vary(seed, "branch", k * 10 + at));
      if (branch < 0.002) continue;
      const slope = root.slope + (at % 2 === 0 ? 0.9 : -0.35) + 0.25 * vary(seed, "branchSlope", k * 10 + at);
      const end = points[at].clone().add(new Vector3(root.side * Math.cos(slope) * branch, -Math.sin(slope) * branch, 0));
      end.x = Math.min(ROOT_X_MAX, Math.max(-ROOT_X_MAX, end.x));
      end.y = Math.max(ROOT_Y_MIN, end.y);
      add([points[at], end], 0.0004, 0.0002);
    }
    if (k < 9) {
      [1.4, 2.7].forEach((middle, j) => {
        const t = middle + 0.6 * vary(seed, "nodule", k * 2 + j);
        const i = Math.floor(t);
        const radius = 0.0019 * nodulation * age * (1 + 0.35 * vary(seed, "noduleSize", k * 2 + j));
        if (radius < 0.0003) return;
        const position = points[i].clone().lerp(points[i + 1], t - i);
        position.z += 0.0006;
        nodules.push({ position, radius });
      });
    }
  });
  const micro: RootShape["micro"] = { root: tap.points[tap.points.length - 1].clone() };
  if (nodules.length > 0 && nodulation > MICRO_NODULATION) {
    micro.nodule = nodules.reduce((a, n) => (n.radius > a.radius ? n : a)).position.clone();
  }
  return { tap, laterals, nodules, micro };
}

/** Tulpina și rădăcina principală sunt un singur tub, de la vârful rădăcinii în sus. */
export function mainAxis(tap: TubePath | null, stem: TubePath | null): TubePath | null {
  if (!tap || !stem) return tap ?? stem;
  const up = <T>(list: T[]) => [...list].reverse();
  return {
    points: [...up(tap.points), ...stem.points.slice(1)],
    radii: [...up(tap.radii), ...stem.radii.slice(1)],
    colors: [...up(tap.colors), ...stem.colors.slice(1)],
  };
}

/** Pentru poziții nu contează culoarea rădăcinii. */
const ANY_COLOR = new Color();

/** Ce se poate privi acum la microscop. */
export function microZonesOf(structure: PlantStructure, plant: PlantState, shape: PlantShape): MicroZone[] {
  const micro = { ...shape.micro, ...rootShape(structure, plant, ANY_COLOR).micro };
  return MICRO_ZONES.filter((zone) => micro[zone]);
}
