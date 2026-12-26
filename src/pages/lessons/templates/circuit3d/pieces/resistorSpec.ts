import { resistorBandColors } from "../../circuit/components/ComponentIcon";
import { LED_CURRENTS } from "./ledCurrents";
import type { VariantId } from "./PieceCompare";

/**
 * Rezistorul de 1/4 W: mărimi, benzi și variante.
 * Mărimile sunt ale Yageo CFR-25 (6,3 ± 0,5 × 2,4 ± 0,2 mm, picior de 0,55 mm):
 * https://cdn.sparkfun.com/assets/a/9/3/0/e/yageo-cfr_datasheet.pdf
 */
export const RESISTOR_MM = { length: 6.3, diameter: 2.4, lead: 0.55 };

/** Rezistorul e mic, deci pe masă e mărit cel mai mult: corpul are lungimea de la proba 1. */
export const MM = 0.122;

export interface ResistorShape {
  /** Conturul de la mijloc spre capăt: [distanța de la mijloc, raza], în mm */
  profile: [number, number][];
  lead: number;
  bandWidth: number;
  /** Locul celor 4 benzi, în mm de la mijloc; ultima (toleranța) stă mai departe */
  bands: [number, number, number, number];
}

const REAL: ResistorShape = {
  // Capetele sunt mai groase: sub lac sunt două căpăcele de metal.
  profile: [[0, 0.98], [1.35, 1], [1.75, 1.16], [2.1, 1.2], [2.6, 1.19], [2.95, 1], [3.12, 0.6], [3.15, 0.27]],
  lead: RESISTOR_MM.lead,
  bandWidth: 0.55,
  bands: [-2.3, -1.05, -0.05, 2.3],
};

export const RESISTOR_SHAPES: Record<VariantId, ResistorShape> = {
  A: REAL,
  B: REAL,
  C: {
    profile: [[0, 1.55], [2.6, 1.55], [3.05, 1.42], [3.35, 1.1], [3.45, 0.4]],
    lead: 0.8,
    bandWidth: 0.85,
    bands: [-2.2, -0.95, 0.3, 2.2],
  },
};

/** Ales de Dan: A în circuit; B rămâne pentru explicația din interior. */
export const RESISTOR_INFO: Record<VariantId, { name: string; text: string }> = {
  A: { name: "Adevărat", text: "Lac bej și benzi colorate, ca în magazin." },
  B: { name: "Cu fereastră", text: "Sub lac, curentul merge pe un drum lung și îngust, în spirală." },
  C: { name: "De manual", text: "Gros și conturat, ca un desen. Benzile se văd cel mai ușor." },
};

const GOLD = "#c9a227";
export const bandColors = (ohms: number): string[] => [...resistorBandColors(ohms), GOLD];

/** Ce înseamnă fiecare bandă: cifră, cifră, de câte ori se înmulțește, cât poate greși. */
export function bandMeaning(ohms: number): [string, string, string, string] {
  const digits = String(ohms);
  return [digits[0], digits[1], `×${10 ** (digits.length - 2)}`, "±5%"];
}

const currentFor = (part: string) => LED_CURRENTS.find((c) => c.resistor === part)!.mA;

/** Rezistoarele din catalog, cu curentul pe care îl lasă prin LED la 9 V. */
export const RESISTOR_VALUES = [
  { part: "resistor-100", ohms: 100, label: "100\u00a0Ω", colors: "maro, negru, maro", mA: currentFor("resistor-100") },
  { part: "resistor-220", ohms: 220, label: "220\u00a0Ω", colors: "roșu, roșu, maro", mA: currentFor("resistor-220") },
  { part: "resistor-1k", ohms: 1000, label: "1\u00a0kΩ", colors: "maro, negru, roșu", mA: currentFor("resistor-1k") },
];
