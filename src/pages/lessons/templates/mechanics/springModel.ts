/** Resortul, fără desen: cât se întinde, cum oscilează și ce mase încap pe cârlig. Lungimile sunt în cm. */

export type SpringId = "A" | "B" | "C";

export interface Spring {
  /** Lungimea resortului gol */
  rest: number;
  /** Cu cât se întinde la 1 N */
  perNewton: number;
  /** Pachetul necunoscut din aceeași variantă (g) */
  parcel: number;
}

/** Datele diferă de la elev la elev; toate citirile din 100 în 100 g cad pe o liniuță de milimetru.
 * La C, pachetul cade între două liniuțe. */
export const SPRINGS: Record<SpringId, Spring> = {
  A: { rest: 5.4, perNewton: 2, parcel: 250 },
  B: { rest: 4.7, perNewton: 1.6, parcel: 350 },
  C: { rest: 4.8, perNewton: 2.1, parcel: 150 },
};
export const SPRING_IDS = Object.keys(SPRINGS) as SpringId[];

/** N/kg, rotunjit ca în manuale */
const G = 10;
/** Peste atât, la resortul A și la C acul ar trece de capătul riglei */
export const MAX_GRAMS = 400;

/** Masa coboară ținută cu mâna și e lăsată cu cel mult atât înainte de locul ei; altfel resortul ar lovi masa de lucru. */
export const RELEASE_CM = 1;
/** Cât ține mâna masa până îi dă drumul */
const HAND_S = 0.25;
/** În atâtea secunde oscilația scade cam la o treime */
const FADE_S = 0.7;
/** Sub o zecime de milimetru nu se mai vede nici în lupă */
const STILL_CM = 0.008;
/** Resortul gol e foarte ușor: revine fără să oscileze vizibil */
const EMPTY_S = 0.4;
/** Pentru cine are animațiile reduse */
const CALM_S = 0.8;

export const lengthOf = ({ rest, perNewton }: Spring, grams: number) => rest + perNewton * (grams / 1000) * G;

/** Perioada, în secunde: 2π√(m/k) */
export const periodOf = ({ perNewton }: Spring, grams: number) => 2 * Math.PI * Math.sqrt(grams / 1000 / (100 / perNewton));

/** Cel mai jos punct la care ajunge acul cât oscilează */
export const reachOf = (spring: Spring, grams: number) =>
  lengthOf(spring, grams) + (grams > 0 ? RELEASE_CM * Math.exp(-periodOf(spring, grams) / 2 / FADE_S) : 0);

export interface Motion {
  spring: Spring;
  /** Lungimea din clipa în care s-a schimbat masa */
  from: number;
  grams: number;
  /** Se așază lin, fără oscilație */
  calm: boolean;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Lungimea resortului la `t` secunde după ce s-a schimbat masa. */
export function motionAt({ spring, from, grams, calm }: Motion, t: number): { length: number; still: boolean } {
  const to = lengthOf(spring, grams);
  if (calm || grams === 0) {
    const part = Math.min(1, t / (calm ? CALM_S : EMPTY_S));
    return part === 1 ? { length: to, still: true } : { length: from + (to - from) * smooth(part), still: false };
  }
  const start = Math.sign(from - to) * Math.min(RELEASE_CM, Math.abs(from - to));
  if (t < HAND_S) return { length: from + (to + start - from) * smooth(t / HAND_S), still: false };
  const free = t - HAND_S;
  const left = start * Math.exp(-free / FADE_S);
  if (Math.abs(left) < STILL_CM) return { length: to, still: true };
  const omega = Math.sqrt((2 * Math.PI / periodOf(spring, grams)) ** 2 - 1 / FADE_S ** 2);
  return { length: to + left * (Math.cos(omega * free) + Math.sin(omega * free) / (omega * FADE_S)), still: false };
}

export type MassId = "m100" | "m200a" | "m200b";

/** Masele marcate; mărimea desenului e în px */
export const MASSES: Record<MassId, { grams: number; width: number; height: number }> = {
  m100: { grams: 100, width: 46, height: 20 },
  m200a: { grams: 200, width: 54, height: 26 },
  m200b: { grams: 200, width: 54, height: 26 },
};
export const MASS_IDS = Object.keys(MASSES) as MassId[];

/** Tot ce se agață: masele marcate și pachetul necunoscut */
export type LoadId = MassId | "parcel";
export const LOAD_IDS: LoadId[] = [...MASS_IDS, "parcel"];
export const sizeOf = (id: LoadId) => (id === "parcel" ? { width: 56, height: 36 } : MASSES[id]);

export const gramsOf = (ids: readonly LoadId[], spring: Spring) =>
  ids.reduce((sum, id) => sum + (id === "parcel" ? spring.parcel : MASSES[id].grams), 0);

/** Ce e pe cârlig după ce mai agăți ceva: pachetul stă mereu singur. `null` = ar fi prea mult. */
export function hungWith(hung: readonly LoadId[], id: LoadId): LoadId[] | null {
  if (id === "parcel") return ["parcel"];
  const next = [...hung.filter((other) => other !== id && other !== "parcel"), id] as MassId[];
  return next.reduce((sum, mass) => sum + MASSES[mass].grams, 0) <= MAX_GRAMS ? next : null;
}
