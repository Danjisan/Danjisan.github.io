import { TERMINAL_Y } from "../layout";

/**
 * LED-ul roșu de 5 mm: mărimi, variante și cât de tare luminează.
 * Mărimile vin din desenul „Package dimensions” al Kingbright WP7113ID (5 mm, roșu difuz), Rev V.14A:
 * https://www.kingbrightusa.com/images/catalog/SPEC/WP7113ID.pdf
 */

/** Pe masă, 1 mm din LED = 0,1 unități (≈ 10 px la vederea de pornire); piesele sunt mărite. */
const MM = 0.1;

export const LED_MM = {
  body: 5,
  flange: 5.9,
  flangeHeight: 1,
  height: 8.6,
  leadPitch: 2.54,
  leadWidth: 0.5,
  /** Piciorul − e mai scurt cu atât; cel + are cel puțin 27 mm */
  cathodeShorter: 1.5,
};

/** Baza capsulei stă puțin deasupra picioarelor îndoite pe masă */
export const LED_BASE_Y = TERMINAL_Y + 0.1;

export type LedVariant = "A" | "B" | "C";
export const LED_VARIANTS: LedVariant[] = ["A", "B", "C"];

export interface LedShape {
  radius: number;
  flange: number;
  flangeHeight: number;
  height: number;
  /** Distanța de la ax la picior */
  leg: number;
  legWidth: number;
  /** Înălțimea cipului, de unde vine lumina */
  dieY: number;
  /** Picioarele drepte, când ții LED-ul în mână (scurtate față de 27 mm, ca să încapă pe ecran) */
  plusLeg: number;
  minusLeg: number;
  /** Cât de mari sunt piesele dinăuntru față de cele reale */
  inside: number;
}

const REAL: LedShape = {
  radius: (LED_MM.body / 2) * MM,
  flange: (LED_MM.flange / 2) * MM,
  flangeHeight: LED_MM.flangeHeight * MM,
  height: LED_MM.height * MM,
  leg: (LED_MM.leadPitch / 2) * MM,
  legWidth: LED_MM.leadWidth * MM,
  dieY: 0.43,
  plusLeg: 1,
  minusLeg: 1 - LED_MM.cathodeShorter * MM,
  inside: 1,
};

export const LED_SHAPES: Record<LedVariant, LedShape> = {
  A: REAL,
  B: REAL,
  // Îngroșat, ca într-un desen de manual: se citește și când are 60 px pe ecran.
  C: { ...REAL, radius: 0.29, flange: 0.36, flangeHeight: 0.15, height: 0.84, leg: 0.15, legWidth: 0.085, minusLeg: 0.68, inside: 1.45 },
};

export const LED_INFO: Record<LedVariant, { name: string; text: string }> = {
  A: { name: "Mată", text: "Plastic lăptos, ca la LED-urile din truse. Lumina umple toată capsula." },
  B: { name: "Limpede", text: "Plastic transparent. Vezi cipul aprins și piesele din interior." },
  C: { name: "De manual", text: "Îngroșată și conturată, ca un desen. Lumina are trepte clare." },
};

export interface LedLight {
  /** 0 = stins, 1 = la limita din catalog */
  level: number;
  /** 0 = sub limită, 1 = cu jumătate peste limită sau mai mult */
  over: number;
}

/**
 * Lumina după curent. Ochiul nu vede dublul curentului ca dublul luminii, de aceea radicalul:
 * diferența dintre 2,5 și 7 mA se vede la fel de bine ca aceea dintre 20 și 40.
 * Limita vine din datele piesei (`max_current_a`), nu de aici.
 */
export function ledLight(currentA: number, maxA: number): LedLight {
  const share = Math.max(0, currentA) / maxA;
  return { level: Math.min(1, Math.sqrt(share)), over: Math.min(1, Math.max(0, (share - 1) / 0.5)) };
}
