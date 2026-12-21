import { growBlooms, podRipeness, type Bloom } from "./blooms";
import { clamp01 } from "./curves";
import { EMERGED_STAGE, HEIGHT_FROM_STAGE, lightAcclimationOf, nitrogenOf } from "./step";
import type { Environment, PlantState, SpeciesCurves } from "./types";
import { vary } from "./variation";

/**
 * Planta pe noduri: ce a crescut când, și în ce condiții.
 * `stepHour` decide cât crește planta în total; aici doar împărțim creșterea între internoduri și frunze.
 * Ce a crescut rămâne așa: un internod lungit la întuneric nu se mai scurtează la lumină.
 * Două plante din aceleași condiții împart altfel creșterea (`seed`).
 */

export type LeafKind = "cotyledon" | "primary" | "trifoliate";

export interface LeafState {
  /** 0..1 din mărimea maximă */
  size: number;
  /** 0 = împăturită în mugure, 1 = deschisă */
  open: number;
  chlorophyll: number;
  /** 0..1, urme de secetă care nu se mai vindecă */
  damage: number;
  /** 0..1, cât a îmbătrânit: planta își mută hrana din ea, frunza îngălbenește, iar la 1 se desprinde */
  aging: number;
  /** Ore de când a început să se desprindă; 0 = e pe plantă */
  shedHours: number;
}

export interface StemNode {
  kind: LeafKind;
  bornStage: number;
  /** Lungimea tulpinii de sub nod, până la nodul precedent */
  internodeCm: number;
  /** 0..1, cât din internod a crescut lungit din lipsă de lumină */
  stretch: number;
  /** 0..1, cât s-a curbat internodul spre lumină cât timp creștea */
  lean: number;
  leaf: LeafState;
}

export interface PlantStructure {
  /** Sămânța din care a crescut: hotărăște felul propriu al plantei (vezi `variation.ts`) */
  seed: number;
  plan: NodePlan[];
  nodes: StemNode[];
  /** 1 = vârful e îndoit în cârlig (sub pământ sau la întuneric), 0 = drept */
  hook: number;
  /** 0..1, cât sunt întoarse frunzele spre o lumină venită din lateral */
  facing: number;
  /** 0..1 */
  rootGrowth: number;
  blooms: Bloom[];
  /** 0..1, cât s-a uscat după ce a murit */
  dry: number;
}

export interface NodePlan {
  kind: LeafKind;
  /** `stage` la care apare nodul */
  born: number;
  /** Cât crește internodul la lumină (cm) și în cât timp (în unități `stage`) */
  lengthCm: number;
  internodeSpan: number;
  leafSpan: number;
  /** Cât de mare iese frunza față de una obișnuită (1) */
  leafScale: number;
}

const FIRST_TRIFOLIATE = 0.24;
const PLASTOCHRON = 0.078;
/**
 * Frunzele compuse, de jos în sus: internodul (cm) și mărimea frunzei. Spre vârf amândouă scad,
 * iar ultimele apar prea târziu ca să se mai facă mari: vârful rămâne tânăr.
 */
const TRIFOLIATES = [
  [4, 0.92], [4.4, 1], [4.6, 1.06], [4.4, 1.05], [4.1, 1], [3.7, 0.93], [3.3, 0.85], [2.9, 0.76], [2.4, 0.66], [2, 0.55],
];

const PLAN: NodePlan[] = [
  { kind: "cotyledon", born: HEIGHT_FROM_STAGE, lengthCm: 5.5, internodeSpan: 0.17, leafSpan: 0.05, leafScale: 1 },
  { kind: "primary", born: 0.125, lengthCm: 3, internodeSpan: 0.19, leafSpan: 0.18, leafScale: 1 },
  ...TRIFOLIATES.map(([lengthCm, leafScale], k): NodePlan => ({
    kind: "trifoliate",
    born: FIRST_TRIFOLIATE + PLASTOCHRON * k,
    lengthCm,
    internodeSpan: 0.17,
    leafSpan: 0.2,
    leafScale,
  })),
];

/** Primele frunze sunt deja formate în sămânță, ascunse între cotiledoane. */
const PRIMARY_START_SIZE = 0.1;

/** Planul speciei, cu abaterile acestei plante: când apar frunzele, cât de lungi sunt internodurile, cât de mari frunzele. */
function planFor(seed: number): NodePlan[] {
  const pace = 1 + 0.12 * vary(seed, "plastochron");
  return PLAN.map((p, i) => ({
    ...p,
    born: p.kind === "trifoliate" ? FIRST_TRIFOLIATE + (p.born - FIRST_TRIFOLIATE) * pace + 0.015 * vary(seed, "born", i) : p.born,
    lengthCm: p.lengthCm * (1 + 0.22 * vary(seed, "internode", i)),
    leafSpan: p.leafSpan * (1 + 0.12 * vary(seed, "leafSpan", i)),
    leafScale: p.kind === "cotyledon" ? 1 : p.leafScale * (1 + 0.13 * vary(seed, "leafScale", i)),
  }));
}

/** Cotiledoanele există deja în sămânță, deci primul nod e aici de la început. */
export function initialStructure(seed = 1): PlantStructure {
  const cotyledons: StemNode = {
    kind: "cotyledon",
    bornStage: HEIGHT_FROM_STAGE,
    internodeCm: 0,
    stretch: 0,
    lean: 0,
    leaf: { size: 1, open: 0, chlorophyll: 0, damage: 0, aging: 0, shedHours: 0 },
  };
  return { seed, plan: planFor(seed), nodes: [cotyledons], hook: 1, facing: 0, rootGrowth: 0, blooms: [], dry: 0 };
}

function smooth(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/** Cât de repede crește ceva la vârsta `t` (0..1): încet la capete, repede la mijloc. */
function growthRate(t: number): number {
  return t <= 0 || t >= 1 ? 0 : 4 * t * (1 - t);
}

/** În cât timp se usucă o plantă moartă și în cât timp îmbătrânește o frunză, cel mai repede (ore). */
const DRYING_HOURS = 7 * 24;
const AGING_HOURS = 6 * 24;

/**
 * Cât de tare renunță planta la o frunză acum, 0..1. Mereu de jos în sus (`youth` 0 = cea mai bătrână):
 * când se coc păstăile, când frunza stă la întuneric, când lipsește azotul sau când a ars-o seceta.
 */
function agingPressure(leaf: LeafState, youth: number, light: number, nitrogen: number, ripeness: number, own: number): number {
  if (leaf.size < 0.3) return 0;
  const ripening = clamp01((ripeness - (0.3 + 0.6 * youth + 0.07 * own)) / 0.2);
  const dark = 0.7 * clamp01((0.35 - light) / 0.35) * clamp01(1 - 2.2 * youth);
  const hungry = 0.3 * clamp01((0.6 - nitrogen) / 0.2) * clamp01(1 - 5 * youth);
  const burnt = clamp01((leaf.damage - 0.5) / 0.3);
  return Math.max(ripening, dark, hungry, burnt);
}

/** Câte frunze (întregi) au căzut. */
export function shedLeaves(structure: PlantStructure): number {
  return structure.nodes.filter((n) => n.leaf.shedHours > 0).length;
}

/** Avansă structura cu ora în care planta a trecut de la `before` la `after`. */
export function growStructure(
  structure: PlantStructure,
  before: PlantState,
  after: PlantState,
  env: Environment,
  curves: SpeciesCurves,
): PlantStructure {
  if (before.status === "dead") {
    return structure.dry >= 1 ? structure : { ...structure, dry: Math.min(1, structure.dry + 1 / DRYING_HOURS) };
  }
  if (before.status === "harvested" || after.stage <= HEIGHT_FROM_STAGE) return structure;

  const ds = after.stage - before.stage;
  const dh = after.heightCm - before.heightCm;
  const { plan: plans } = structure;
  const light = lightAcclimationOf(after);
  // Sub pământ planta nu vede lumina: cârligul se îndreaptă abia după ce iese.
  const emerged = smooth((after.stage - EMERGED_STAGE + 0.005) / 0.02);
  const seen = light * emerged;
  const nitrogen = nitrogenOf(after);
  // În sol bazic rădăcina nu mai poate lua fierul.
  const ironShort = clamp01((env.soilPH - 7.4) / 1);
  const water = clamp01((after.turgor - 0.2) / 0.7);

  const nodes = structure.nodes.map((n) => ({ ...n, leaf: { ...n.leaf } }));
  while (nodes.length < plans.length && after.stage >= plans[nodes.length].born) {
    const plan = plans[nodes.length];
    nodes.push({
      kind: plan.kind,
      bornStage: plan.born,
      internodeCm: 0,
      stretch: 0,
      lean: nodes[nodes.length - 1].lean,
      leaf: {
        size: plan.kind === "primary" ? PRIMARY_START_SIZE : 0,
        open: 0,
        chlorophyll: after.chlorophyll * 0.5,
        damage: 0,
        aging: 0,
        shedHours: 0,
      },
    });
  }

  // Lungimea nouă se împarte după cât de repede crește fiecare internod la vârsta lui.
  const rates = nodes.map((n, i) => growthRate((after.stage - n.bornStage) / plans[i].internodeSpan));
  const weights = rates.map((r, i) => (r * plans[i].lengthCm) / plans[i].internodeSpan);
  const total = weights.reduce((a, b) => a + b, 0);
  if (dh > 0) {
    const normalDh = (ds / (1 - HEIGHT_FROM_STAGE)) * curves.maxHeightCm;
    const stretch = normalDh > 0 ? clamp01((dh / normalDh - 1) / (curves.etiolationStretch - 1)) : 0;
    nodes.forEach((n, i) => {
      const share = total > 0 ? weights[i] / total : i === nodes.length - 1 ? 1 : 0;
      const grown = dh * share;
      if (grown <= 0) return;
      n.stretch = (n.stretch * n.internodeCm + stretch * grown) / (n.internodeCm + grown);
      n.internodeCm += grown;
    });
  }

  const ripeness = podRipeness(structure.blooms);
  const oldest = 1;
  const newest = Math.max(oldest + 1, nodes.length - 1);
  nodes.forEach((n, i) => {
    // Doar partea care încă crește se poate curba spre lumină.
    n.lean += (env.lightSide * seen - n.lean) * 0.03 * rates[i];

    const { leaf } = n;
    const plan = plans[i];
    leaf.open = clamp01(leaf.open + (ds / 0.1) * (0.15 + 0.85 * light) * emerged);
    if (n.kind === "cotyledon") return;

    const start = n.kind === "primary" ? PRIMARY_START_SIZE : 0;
    const age0 = (before.stage - n.bornStage) / plan.leafSpan;
    const age1 = (after.stage - n.bornStage) / plan.leafSpan;
    const quality = (0.4 + 0.6 * light) * (0.35 + 0.65 * water) * (0.7 + 0.3 * nitrogen);
    leaf.size += (1 - start) * (smooth(age1) - smooth(age0)) * quality;

    // Azotul și apa se mută din frunzele bătrâne în cele tinere: jos se îngălbenește și se usucă întâi.
    const youth = clamp01((i - oldest) / (newest - oldest));
    // Fierul în schimb nu se mai mută: când lipsește, pălesc frunzele noi.
    const target = light * clamp01(1 - (1 - nitrogen) * (1.7 - 1.4 * youth) * (1 - 0.6 * ironShort)) * (1 - 0.75 * ironShort * youth);
    leaf.chlorophyll += (target - leaf.chlorophyll) * (target > leaf.chlorophyll ? 0.02 : 0.006);
    const drought = Math.max(0, 0.35 - after.turgor) / 0.35;
    leaf.damage = clamp01(leaf.damage + 0.006 * drought * (1.5 - youth));

    if (leaf.shedHours > 0) {
      leaf.shedHours += 1;
      return;
    }
    const pull = agingPressure(leaf, youth, light, nitrogen, ripeness, vary(structure.seed, "aging", i));
    // O frunză care a început să îngălbenească nu mai înverzește.
    leaf.aging = clamp01(leaf.aging + Math.max(pull, leaf.aging > 0.3 ? 0.4 : 0) / AGING_HOURS);
    if (leaf.aging >= 1) leaf.shedHours = 1;
  });

  return {
    ...structure,
    nodes,
    hook: structure.hook + (1 - seen - structure.hook) * 0.03,
    facing: structure.facing + (env.lightSide * seen - structure.facing) * 0.04,
    rootGrowth: clamp01(structure.rootGrowth + (ds / 0.6) * (0.3 + 0.7 * after.rootVigor)),
    blooms: growBlooms(structure.blooms, nodes, structure.seed, after, env, curves),
  };
}
