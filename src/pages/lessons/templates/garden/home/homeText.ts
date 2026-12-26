import { FASOLE_CURVES } from "../engine/fasoleCurves";
import type { SoilId } from "../engine/environment";
import { EMERGED_STAGE } from "../engine/step";
import type { TagLine } from "../lab/LabScene";
import type { PlantRun } from "../lab/potTimeline";
import { bloomText } from "../lessons/labSetup";
import { deathCause, signsOf, type Harvest, type HomeGame, type HomePlace, type Sign } from "./homeGame";

/** Ce spune bula când se oprește timpul: ce se vede și unde să te uiți, nu răspunsul. */
export const SIGN_TEXT: Record<Exclude<Sign, "dead">, string> = {
  weak: "Planta e tot mai slăbită. Pipăie pământul și uită-te câtă lumină are.",
  puddle: "S-a strâns apă în farfuria de sub ghiveci. Rădăcinile stau în apă.",
  wilt: "Frunzele s-au lăsat în jos. Ce simți când pipăi pământul?",
  dry: "Bobul e sub pământ și are nevoie de apă ca să crească. Ce simți când pipăi pământul?",
  pale: "Tulpina se lungește, iar frunzele sunt palide. Parcă planta caută ceva.",
  yellow: "Frunzele sunt cam gălbui, deși planta are lumină. Ce poate fi în neregulă cu pământul?",
  cold: "Afară a dat gerul, iar geamul e rece ca gheața. O lași pe pervaz?",
  ripe: "Păstăile s-au uscat, iar boabele sunt tari. Poți să le culegi și să plantezi iar.",
  green: "Păstăile verzi sunt mari. Le culegi acum, de mâncat, sau le lași să se usuce, pentru boabe de plantat?",
  pod: "Din floare a crescut o păstaie mică!",
  flower: "A înflorit! Fasolea se polenizează singură, așa că face păstăi și în casă, fără albine.",
  sprout: "A ieșit la lumină! De acum își face singură hrana, din lumină.",
  root: "Bobul a încolțit! Uită-te prin geamul ghiveciului: iese rădăcina.",
  thaw: "Gerul a trecut. Pe pervaz e iar cald.",
};

const DEATH_TEXT = {
  wet: "Planta a murit. Pământul era plin de apă, iar rădăcinile n-au mai avut aer.",
  dry: "Planta a murit. A stat prea mult fără apă.",
  other: "Planta a murit. Era prea slăbită ca să-și mai revină.",
};

export function deathText(game: HomeGame, hour: number): string {
  return `${DEATH_TEXT[deathCause(game, hour)]} Dă timpul înapoi și încearcă altfel, sau pune alt bob.`;
}

/** Semnele la care ai ceva de făcut; celelalte sunt vești, spuse o singură dată. */
const LASTING: Sign[] = ["weak", "puddle", "wilt", "dry", "pale", "yellow", "cold", "ripe"];

/** Bula, când nu s-a întâmplat nimic nou. */
export function homeText(game: HomeGame, hour: number, run: PlantRun): string {
  const { plant, structure } = run;
  if (plant.status === "dead") return deathText(game, hour);
  const sign = signsOf(game, hour, run).find((s) => LASTING.includes(s));
  if (sign && sign !== "dead") return SIGN_TEXT[sign];
  if (plant.germination < 1) return "Bobul stă în pământ și bea apă. Încă nu se vede nimic deasupra.";
  if (plant.stage < EMERGED_STAGE) return "Rădăcina coboară, iar tulpinița urcă spre lumină.";
  const { blooms } = structure;
  if (blooms.some((b) => b.fate === "set")) return "Păstăile cresc, iar boabele se umplu.";
  if (blooms.length > 0) return "Au apărut mugurii de floare.";
  return "Planta crește. Uită-te din când în când la frunze și la pământ.";
}

/** Ce simte degetul în pământ; cifra o dau aparatele, în lecții. */
export function fingerReading(soilMoisture: number): TagLine {
  const m = FASOLE_CURVES.moisture;
  if (soilMoisture > m.optHigh) return { tone: "bad", text: "Ud leoarcă" };
  if (soilMoisture >= m.optLow) return { tone: "ok", text: "Umed, ca un burete stors" };
  if (soilMoisture >= 0.25) return { tone: "low", text: "Aproape uscat" };
  return { tone: "bad", text: "Uscat, se sfărâmă" };
}

export const WATER_CHOICES = [
  { ml: 100, label: "½ pahar", said: "o jumătate de pahar" },
  { ml: 200, label: "1 pahar", said: "un pahar" },
  { ml: 400, label: "2 pahare", said: "două pahare" },
] as const;

export const PLACE_TEXT: Record<HomePlace, { label: string; hint: string; moved: string }> = {
  pervaz: { label: "Pervaz", hint: "Lângă geam: multă lumină, dar iarna poate fi frig.", moved: "Ai pus ghiveciul pe pervaz." },
  camera: { label: "Masă", hint: "În mijlocul camerei: cald, dar cu mult mai puțină lumină.", moved: "Ai pus ghiveciul pe masă, departe de geam." },
  lampa: { label: "Lampă", hint: "Sub lampa de creștere: lumină multe ore, dar pământul se usucă mai repede.", moved: "Ai pus ghiveciul sub lampă." },
};

/** De unde e pământul și cum arată; pH-ul îl află elevul cu pH-metrul. */
export const SOIL_TEXT: Record<SoilId, { label: string; hint: string; moved: string }> = {
  acid: { label: "De pădure", hint: "De sub brazi: negru și afânat.", moved: "Ai mutat planta în pământ de pădure." },
  neutru: { label: "De grădină", hint: "Dintr-un strat de legume: maro și sfărâmicios.", moved: "Ai mutat planta în pământ de grădină." },
  bazic: { label: "De deal", hint: "De pe un deal cu calcar: deschis la culoare.", moved: "Ai mutat planta în pământ de pe deal." },
};

export function harvestText(h: Harvest): string {
  const got = bloomText({ flowers: 0, pods: h.pods, seeds: h.dry ? h.seeds : 0 }).replace(" · ", " și ");
  return h.dry
    ? `Ai cules ${got}. Un bob pus în pământ a făcut toate astea!`
    : `Ai cules ${got}, verzi, bune de mâncat. Boabele lor nu sunt încă destul de coapte pentru plantat.`;
}
