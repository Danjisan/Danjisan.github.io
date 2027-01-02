import type { Column, Row } from "../../bench/measure/table";
import { diceOf } from "../../bench/measure/variant";

/** Testerul: baterie de 9 V, rezistor și LED, cu doi electrozi. LED, nu bec: prin soluții trece prea puțin curent pentru un bec. */

const BATTERY_V = 9;
const LED_V = 2;
const RESISTOR_OHM = 470;
/** Sub atâția miliamperi, LED-ul nu se vede luminând. Prag ales de noi, de încercat cu un LED adevărat */
const VISIBLE_MA = 0.3;
const BRIGHT_MA = 6;

export type SampleId = "salt" | "distilled" | "saltwater" | "sugarwater" | "copper" | "sulfur" | "tap" | "powder";
/**
 * Rezistența unei ape dintre electrozi, din conductivitatea ei (µS/cm), pentru electrozi cu 1 cm² la 1 cm distanță.
 * Valori tipice: apa distilată 0,5–3; de la robinet 200–800; cu sare, 10 g la litru, cam 16 000. Zahărul nu face ioni.
 */
const waterOhm = (microsiemens: number) => 1_000_000 / microsiemens;
export const SAMPLES: Record<Exclude<SampleId, "powder">, { name: [string, string]; ohm: number; look: "liquid" | "grains" | "metal"; color: string }> = {
  copper: { name: ["Cupru", ""], ohm: 0.1, look: "metal", color: "#c8743c" },
  sulfur: { name: ["Sulf", ""], ohm: Infinity, look: "grains", color: "#f0d43a" },
  salt: { name: ["Sare", "uscată"], ohm: Infinity, look: "grains", color: "#ffffff" },
  distilled: { name: ["Apă", "distilată"], ohm: waterOhm(2), look: "liquid", color: "#a9d8ee" },
  saltwater: { name: ["Apă", "cu sare"], ohm: waterOhm(16_000), look: "liquid", color: "#8cc8e4" },
  sugarwater: { name: ["Apă", "cu zahăr"], ohm: waterOhm(2), look: "liquid", color: "#b5dcec" },
  tap: { name: ["Apă de la", "robinet"], ohm: waterOhm(500), look: "liquid", color: "#9dd0e8" },
};

export interface ConductTask {
  /** Câte patru pe rând; ordinea diferă de la o variantă la alta */
  order: SampleId[];
  /** Ce e praful alb pus în apă distilată */
  powder: "saltwater" | "sugarwater";
}
export function taskOf(variant: number): ConductTask {
  const { shuffled } = diceOf(variant);
  return {
    order: [...shuffled<SampleId>(["copper", "sulfur", "salt", "distilled"]), ...shuffled<SampleId>(["saltwater", "sugarwater", "tap", "powder"])],
    powder: shuffled(["saltwater", "sugarwater"] as const)[0],
  };
}
/** Praful alb arată la fel, orice ar fi */
export const sampleOf = (id: SampleId, { powder }: ConductTask) =>
  id === "powder" ? { ...SAMPLES[powder], name: ["Praful alb", "în apă"] as [string, string], color: "#a4d4ea" } : SAMPLES[id];

export const currentThrough = (id: SampleId, task: ConductTask): number => ((BATTERY_V - LED_V) / (RESISTOR_OHM + sampleOf(id, task).ohm)) * 1000;

export type Light = "off" | "faint" | "bright";
export function lightWith(id: SampleId, task: ConductTask): Light {
  const mA = currentThrough(id, task);
  return mA < VISIBLE_MA ? "off" : mA < BRIGHT_MA ? "faint" : "bright";
}

export const LIGHT_TEXT: Record<Light, string> = { off: "stins", faint: "slab", bright: "aprins" };

export const COLUMNS: Column[] = [
  { key: "guess", name: "Am prezis", unit: "", choices: ["conduce", "nu conduce"], once: true, within: 0, help: "" },
  { key: "seen", name: "LED-ul", unit: "", choices: Object.values(LIGHT_TEXT), within: 0, help: "Pune iar electrozii și uită-te la LED." },
];

export const nameOf = (id: SampleId, task: ConductTask) => sampleOf(id, task).name.join(" ").trim();

export const rowsOf = (task: ConductTask): Row[] => task.order.map((id) => ({
  id,
  tag: nameOf(id, task),
  name: `la „${nameOf(id, task)}”`,
  expect: { seen: () => LIGHT_TEXT[lightWith(id, task)] },
}));
