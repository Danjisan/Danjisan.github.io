import { pick } from "./noise";

/**
 * Sodiu + apă, fără React și fără 3D: ce se întâmplă și când.
 * Totul e funcție de timp, deci reacția se poate derula înainte și înapoi. 1 unitate = 1 cm, timpul e în secunde.
 *
 * Cantitățile (căldură, hidrogen, pH) sunt calculate. Duratele, drumul bilei, săriturile
 * și șansele (explozie, pahar spart, stropi) sunt potrivite din ochi, ca în filmări: nu sunt măsurători.
 */

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export const EDGE_MM = { min: 3, max: 20, step: 0.5 };
export const WATER_ML = { min: 10, max: 200, step: 5 };

/** Unde atinge apa, față de mijlocul paharului (cm) */
export interface Entry {
  x: number;
  z: number;
}

export interface Setup {
  /** Latura cubului tăiat */
  edgeMm: number;
  waterMl: number;
  /** Bucata stă pe o hârtie de filtru care plutește */
  paper: boolean;
  /** Norocul acestei încercări: același număr dă mereu aceeași reacție. 0 = încă n-ai dat drumul sodiului. */
  seed: number;
  /** Lipsește = la mijloc */
  entry?: Entry;
}

/** Pahar Berzelius de 250 ml */
export const BEAKER = { radius: 3.5, inner: 3.3, height: 9.5, floor: 0.2 };

export const levelOf = (ml: number) => BEAKER.floor + ml / (Math.PI * BEAKER.inner ** 2);

const DENSITY = 0.968; // g/cm³
const MOLAR_MASS = 22.99; // g/mol
/** Na + H₂O → NaOH(aq) + ½ H₂, din entalpiile de formare: −470,1 − (−285,8) */
const HEAT = 184_300; // J/mol
const WATER_HEAT = 4.18; // J/(g·°C)
const GAS_ML = 24_000; // ml/mol, la temperatura camerei
export const ROOM_C = 20;

export const gramsOf = (edgeMm: number) => DENSITY * (edgeMm / 10) ** 3;
export const molesOf = (edgeMm: number) => gramsOf(edgeMm) / MOLAR_MASS;
/** Cu câte grade s-ar încălzi apa dacă reacționează tot sodiul */
const warmingOf = ({ edgeMm, waterMl }: Setup) => (molesOf(edgeMm) * HEAT) / (waterMl * WATER_HEAT);

/** Apa e mai mică decât bucata: sodiul stă pe fundul paharului și nu mai poate fugi. */
export const isGrounded = ({ edgeMm, waterMl }: Setup) => levelOf(waterMl) - BEAKER.floor < edgeMm / 10;

export interface Chances {
  burst: number;
  shatter: number;
  /** Măcar câțiva stropi ajung pe masă, fără explozie */
  splash: number;
}

/** Crește lin de la 0 la 1; la `half` e 50% */
const rising = (x: number, half: number, wide: number) => 1 / (1 + Math.exp((half - x) / wide));

/** Mai mult sodiu = risc mai mare. Apa puțină (fierbinte) ajută explozia, iar paharul plin lasă stropii să iasă. */
export function chancesOf(setup: Setup): Chances {
  const { edgeMm, waterMl, paper } = setup;
  const grounded = isGrounded(setup);
  const hot = Math.min(1, warmingOf(setup) / 60);
  const burst = rising(edgeMm, 9.6 - hot - (paper || grounded ? 0.5 : 0), 1.4);
  return {
    burst,
    // Pe fundul paharului, bucata încinge direct sticla.
    shatter: burst * rising(edgeMm, grounded ? 13 : 14, 1.7),
    splash: rising(edgeMm, 10.5 - 0.7 * levelOf(waterMl), 2.2),
  };
}

/** O pocnitură: hidrogenul de lângă bilă ia foc deodată și o aruncă în sus. */
export interface Pop {
  at: number;
  /** Cât de sus sare, în cm */
  height: number;
  /** Când cade înapoi */
  lands: number;
  /** Aruncă stropi peste marginea paharului */
  spills: boolean;
}

export interface Timeline {
  /** Atinge apa */
  contact: number;
  /** E deja bilă topită */
  melted: number;
  /** Se lipește de perete */
  stick: number | null;
  ignite: number | null;
  pops: Pop[];
  burst: number | null;
  /** Explozia sparge și paharul */
  shatters: boolean;
  /** Ce parte din stropii exploziei trece peste marginea paharului, 0–1 */
  spill: number;
  /** Nu mai e sodiu în pahar */
  gone: number;
  /** S-a liniștit și aburul */
  end: number;
}

export const CONTACT = 0.3;
/** cm/s², mult mai puțin decât în realitate, ca săriturile și stropii să se vadă */
export const G = 60;

/** Cât ține reacția: bucățile mari țin mai mult, dar în apă caldă sodiul se termină mai repede. */
const lastsOf = (setup: Setup) => 4.2 * setup.edgeMm ** 0.58 * (1 - 0.35 * Math.min(1, warmingOf(setup) / 80));

function makeTimeline(setup: Setup): Timeline {
  const { edgeMm, seed } = setup;
  /** Numărul tras la sorți pentru o întrebare; fără `seed` nu se întâmplă nimic neprevăzut. */
  const luck = (question: number) => (seed ? pick(seed, question) : 1);
  const chances = chancesOf(setup);
  const lasts = lastsOf(setup);
  // Se înmoaie întâi colțurile; o bucată mare are nevoie de mai mult timp ca să se topească de tot.
  const melted = CONTACT + Math.min(lasts * 0.6, 1.8 + 0.4 * edgeMm);

  const bursts = luck(1) < chances.burst;
  const burst = bursts ? CONTACT + Math.min(lasts * 0.75, (2 + 24 / edgeMm) * (0.75 + 0.6 * luck(2))) : null;
  const shatters = bursts && luck(3) < chances.shatter / chances.burst;
  const spill = shatters ? 1 : clamp01(0.1 + luck(4) * (0.4 + chances.splash));

  const still = setup.paper || isGrounded(setup);
  const alone = luck(5) < rising(edgeMm, 8, 0.7);
  const sticks = !still && !alone && luck(6) < rising(edgeMm, 5.2, 0.8);
  const stick = sticks ? 2.6 + 2 * luck(7) : null;
  let ignite = still ? 1.5 : alone ? 1.4 + 0.8 * luck(8) : stick && stick + 0.4;
  if (burst !== null) ignite = Math.min(ignite ?? Infinity, burst - 1);

  const gone = burst ?? CONTACT + lasts;
  const from = CONTACT + 1.2;
  const room = gone - 0.5 - from;
  const count = Math.max(0, Math.min(6, Math.round(room / 1.7)));
  const spillsEach = 1 - (1 - chances.splash) ** (1 / Math.max(1, count));
  const pops = Array.from({ length: count }, (_, i) => {
    // Ultima pocnitură e chiar la sfârșit, când bucățica rămasă crapă.
    const last = burst === null && i === count - 1;
    const at = last ? gone - 0.35 : from + (room / count) * (i + 0.15 + 0.5 * luck(10 + i));
    const height = (still ? 0.6 : 1) * (0.7 + 1.1 * luck(20 + i));
    return { at, height, lands: at + 2 * Math.sqrt((2 * height) / G), spills: luck(30 + i) < spillsEach };
  });
  return { contact: CONTACT, melted, stick: stick !== null && stick < gone ? stick : null, ignite, pops, burst, shatters, spill, gone, end: gone + (shatters ? 5 : 4) };
}

const known = new WeakMap<Setup, Timeline>();

export function timelineOf(setup: Setup): Timeline {
  let timeline = known.get(setup);
  if (!timeline) known.set(setup, (timeline = makeTimeline(setup)));
  return timeline;
}

/** Cât de sus e bila în aer, în cm */
function hopAt(setup: Setup, t: number): number {
  for (const { at, lands } of timelineOf(setup).pops) {
    if (t > at && t < lands) return (G / 2) * (t - at) * (lands - t);
  }
  return 0;
}

/** Cât de tare tremură apa după ce bila cade înapoi */
export function splashAt(setup: Setup, t: number): number {
  // Căderea în apă, apoi fiecare pocnitură
  let splash = t >= CONTACT ? 1.1 * Math.exp(-3.2 * (t - CONTACT)) : 0;
  for (const { at, lands } of timelineOf(setup).pops) {
    if (t >= at) splash += 0.5 * Math.exp(-6 * (t - at));
    if (t >= lands) splash += 0.9 * Math.exp(-3.5 * (t - lands));
  }
  return splash;
}

export const smooth = (from: number, to: number, x: number) => {
  const k = clamp01((x - from) / (to - from));
  return k * k * (3 - 2 * k);
};

/** Cât din latură a mai rămas: scade constant, fiindcă reacționează doar suprafața. */
function edgeLeft(setup: Setup, t: number): number {
  const { contact, burst } = timelineOf(setup);
  const until = burst === null ? t : Math.min(t, burst);
  return 1 - clamp01((until - contact) / lastsOf(setup));
}

/** Partea din sodiu care a reacționat în pahar, 0–1. După explozie nu mai crește: restul a sărit afară. */
export const reactedAt = (setup: Setup, t: number) => 1 - edgeLeft(setup, t) ** 3;

export interface Readings {
  celsius: number;
  ph: number;
  hydrogenMl: number;
}

export function readingsAt(setup: Setup, t: number): Readings {
  const moles = molesOf(setup.edgeMm) * reactedAt(setup, t);
  const perLitre = moles / (setup.waterMl / 1000);
  return {
    // Peste 100 °C apa nu se mai încălzește, ci fierbe.
    celsius: Math.min(100, ROOM_C + (moles * HEAT) / (setup.waterMl * WATER_HEAT)),
    ph: perLitre > 1e-7 ? Math.min(14, Math.max(7, 14 + Math.log10(perLitre))) : 7,
    hydrogenMl: (moles / 2) * GAS_ML,
  };
}

export interface Piece {
  x: number;
  y: number;
  z: number;
  /** Latura rămasă, în cm; 0 = nu mai e */
  size: number;
  /** 0 = bucata tăiată, 1 = bilă topită */
  molten: number;
}

/** Raza bilei cu același volum ca un cub cu latura 1 */
export const BALL = 0.62;

/** Unde se lipește: în dreapta, puțin spre spate, ca flacăra să se vadă întreagă */
const STICK_ANGLE = -0.45;
const HOLD_HEIGHT = 4.2;

export function pieceAt(setup: Setup, t: number): Piece {
  const { contact, melted, stick, burst } = timelineOf(setup);
  const level = levelOf(setup.waterMl);
  const full = setup.edgeMm / 10;
  const far = Math.hypot(setup.entry?.x ?? 0, setup.entry?.z ?? 0);
  const fit = Math.min(1, Math.max(0, BEAKER.inner - full * BALL - 0.1) / Math.max(far, 1e-6));
  const entry = { x: (setup.entry?.x ?? 0) * fit, z: (setup.entry?.z ?? 0) * fit };
  if (t <= contact) {
    const fall = clamp01(t / contact);
    return { x: entry.x, y: level + full * 0.2 + HOLD_HEIGHT * (1 - fall * fall), z: entry.z, size: full, molten: 0 };
  }
  const size = burst !== null && t >= burst ? 0 : full * edgeLeft(setup, t);
  // Muchiile rezistă la început, apoi bucata se adună tot mai repede în bilă.
  const molten = smooth(contact + 0.3, melted, t) ** 1.6;
  const s = t - contact;
  const bob = Math.sin(s * 17) * 0.025;
  const y = Math.max(level + size * (setup.paper ? 0.5 : 0.2) + bob, BEAKER.floor + size * BALL) + hopAt(setup, t);
  if (setup.paper || isGrounded(setup)) return { x: entry.x + Math.sin(s * 9) * 0.04, y, z: entry.z + Math.cos(s * 7) * 0.04, size, molten };

  // Hidrogenul o împinge: linii aproape drepte dintr-un perete în altul, cu tremurat.
  const going = smooth(0, 1.2, s);
  const reach = (BEAKER.inner - full * BALL - 0.2) * going;
  const radius = reach * Math.sin(1.7 * s) * 0.94;
  const angle = 0.6 + 1.05 * s;
  let x = entry.x * (1 - going) + radius * Math.cos(angle) + reach * 0.03 * Math.sin(s * 13);
  let z = entry.z * (1 - going) + radius * Math.sin(angle) + reach * 0.03 * Math.cos(s * 11);
  if (stick !== null) {
    const k = smooth(stick - 0.5, stick, t);
    const wall = BEAKER.inner - size * BALL;
    x += (Math.cos(STICK_ANGLE) * wall - x) * k;
    z += (Math.sin(STICK_ANGLE) * wall - z) * k;
  }
  return { x, y, z, size, molten };
}

/** Înălțimea flăcării, în cm */
export function flameAt(setup: Setup, t: number): number {
  const { ignite, burst, gone } = timelineOf(setup);
  if (ignite === null || t < ignite || t >= gone) return 0;
  const left = burst === null ? edgeLeft(setup, t) : 1;
  return (1.6 + Math.min(setup.edgeMm, 14) * 0.42) * smooth(ignite, ignite + 0.45, t) * smooth(0, 0.3, left);
}

/** Cât de puternic fierbe și scoate abur, 0–1 */
export function vigorAt(setup: Setup, t: number): number {
  const { contact, gone } = timelineOf(setup);
  if (t < contact || t > gone) return 0;
  const base = Math.min(1, 0.1 + 0.07 * setup.edgeMm);
  const flame = flameAt(setup, t) > 0 ? 0.25 : 0;
  return Math.min(1, base + flame) * smooth(contact, contact + 0.8, t) * smooth(0, 0.35, edgeLeft(setup, t));
}

/** Nivelul apei: explozia aruncă o parte din ea, iar dacă paharul se sparge rămâne doar ce ține fundul. */
export function levelAt(setup: Setup, t: number): number {
  const { burst, shatters, spill } = timelineOf(setup);
  const full = levelOf(setup.waterMl);
  if (burst === null || t < burst) return full;
  const left = shatters ? Math.min(full, BEAKER.floor + 0.35) : BEAKER.floor + (full - BEAKER.floor) * (1 - 0.2 * spill);
  return full + (left - full) * smooth(burst, burst + (shatters ? 0.4 : 0.15), t);
}

/** Raza bălții de pe masă după ce se sparge paharul, în cm: apa se întinde într-un strat de 3 mm. */
export function puddleAt(setup: Setup, t: number): number {
  const { burst, shatters } = timelineOf(setup);
  if (!shatters || burst === null || t < burst) return 0;
  const full = Math.max(BEAKER.radius + 0.8, Math.sqrt(setup.waterMl / 0.3 / Math.PI));
  return full * (1 - Math.exp(-2.6 * (t - burst)));
}

/** O urmă de roz lăsată în apă: loc, tărie 0–1, lățime în cm */
export interface Dye {
  x: number;
  z: number;
  amount: number;
  width: number;
}

export const DYE_COUNT = 14;

/** Fenolftaleina se face roz întâi pe drumul bilei, apoi urmele se lățesc. */
export function dyeAt(setup: Setup, t: number, i: number): Dye {
  const { contact, gone } = timelineOf(setup);
  const from = contact + 0.15 + ((gone - contact) * 0.9 * i) / DYE_COUNT;
  const age = t - from;
  if (age <= 0) return { x: 0, z: 0, amount: 0, width: 0.1 };
  const { x, z } = pieceAt(setup, from);
  return { x, z, amount: 0.75 * smooth(0, 0.7, age), width: 0.35 + 0.62 * Math.sqrt(age) };
}

/** Cât de amestecat e rozul în toată apa, 0–1 */
export function mixedAt(setup: Setup, t: number): number {
  const { contact, gone } = timelineOf(setup);
  return 0.9 * smooth(contact + (gone - contact) * 0.25, gone + 1.5, t);
}

/** Sub atât, aproape toți stropii exploziei cad înapoi în pahar */
export const CONTAINED = 0.3;

export type Moment = "hold" | "floats" | "grounded" | "melted" | "stuck" | "flame" | "burst" | "contained" | "shattered" | "done" | "spilled";

export function momentAt(setup: Setup, t: number): Moment {
  const { contact, melted, stick, ignite, pops, burst, shatters, spill, gone } = timelineOf(setup);
  if (burst !== null && t >= burst) return shatters ? "shattered" : spill < CONTAINED ? "contained" : "burst";
  if (t >= gone) return pops.some((pop) => pop.spills) ? "spilled" : "done";
  if (ignite !== null && t >= ignite) return "flame";
  if (stick !== null && t >= stick) return "stuck";
  if (t >= contact && !setup.paper && isGrounded(setup)) return "grounded";
  if (t >= melted) return "melted";
  return t >= contact ? "floats" : "hold";
}
