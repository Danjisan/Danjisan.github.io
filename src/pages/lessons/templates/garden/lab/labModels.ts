import { clamp01 } from "../engine/curves";
import { EMERGED_STAGE, NODULE_STAGE } from "../engine/step";
import type { PlantState } from "../engine/types";
import type { MicroZone } from "../microscope/slides";

/** Modele de probă generate cu tools/blender/garden_drafts.py; cele finale le vor înlocui la aceleași căi. */
const DRAFT = "/garden/fasole/draft/";

export const POT_URL = `${DRAFT}garden_pot_glass.glb`;
export const SEED_URL = "/garden/fasole/fasole_seed.glb";

/** Adâncimea seminței sub sol, aceeași ca în modelele din Blender. */
export const SEED_DEPTH = 0.026;
/** Unde se întâlnesc tulpina și rădăcinile (`CROWN_Z` din garden_drafts.py), sub sol. */
export const CROWN_DEPTH = 0.02;

interface StageModel {
  /** `stage` minim, inclusiv */
  min: number;
  url: string;
  /** Înălțimea tulpinii deasupra solului în model (m); 0 = încă sub pământ */
  heightM: number;
  /** Zonele de microscop; modelul are un nod `hotspot_<zonă>` pentru fiecare */
  zones: MicroZone[];
}

const PLANT_MODELS: StageModel[] = [
  { min: 0, url: `${DRAFT}fasole_germ.glb`, heightM: 0, zones: ["seed"] },
  { min: EMERGED_STAGE, url: `${DRAFT}fasole_sprout.glb`, heightM: 0.1, zones: ["seed", "leaf"] },
  { min: 0.45, url: `${DRAFT}fasole_grow.glb`, heightM: 0.25, zones: ["seed", "leaf"] },
  { min: 0.7, url: `${DRAFT}fasole_flower.glb`, heightM: 0.38, zones: ["leaf"] },
  { min: 0.95, url: `${DRAFT}fasole_mature.glb`, heightM: 0.45, zones: ["leaf"] },
];

export const ALL_MODEL_URLS = [POT_URL, SEED_URL, ...PLANT_MODELS.map((m) => m.url)];

/** Modelul pentru etapa plantei, sau null cât timp e doar sămânță. */
export function plantModelFor(plant: PlantState): StageModel | null {
  if (plant.germination < 1) return null;
  let chosen = PLANT_MODELS[0];
  for (const m of PLANT_MODELS) if (plant.stage >= m.min) chosen = m;
  return chosen;
}

/** Unde se poate privi la microscop acum: sămânța până cad cotiledoanele, frunza de când apare. */
export function microZonesFor(plant: PlantState): MicroZone[] {
  return plantModelFor(plant)?.zones ?? ["seed"];
}

/** Cum arată planta: culori pe material, morph targets și scara părții de deasupra solului. */
export interface PlantLook {
  colors: Record<string, string>;
  wilt: number;
  etiolated: number;
  /** Scara obiectului `fasole_plant`, ca înălțimea să urmeze simularea */
  plantScale: number;
  seedScale: number;
  showNodules: boolean;
  /** Înălțimea până unde trebuie să încapă planta în cadru (m), rotunjită ca să nu mute camera des */
  frameTopM: number;
}

export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const k = clamp01(t);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - k) + ((pb >> shift) & 255) * k);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

export function plantLook(plant: PlantState): PlantLook {
  const dead = plant.status === "dead";
  const browning = dead ? 1 : plant.health < 0.5 ? ((0.5 - plant.health) / 0.5) * 0.6 : 0;
  const leaf = mix(mix("#e3dc9c", "#4c8a35", plant.chlorophyll), "#7a5a32", browning);
  const stem = mix(mix("#e8e4b0", "#78a64a", plant.chlorophyll), "#7a5a32", browning);
  const rootsSuffocated = plant.stage >= NODULE_STAGE && plant.rootVigor < 0.4;

  const model = plantModelFor(plant);
  let plantScale = 1;
  let frameTopM = 0.04;
  if (model && model.heightM > 0) {
    const modelHeight = model.heightM * (1 + plant.etiolation);
    plantScale = Math.min(1.4, Math.max(0.6, plant.heightCm / 100 / modelHeight));
    frameTopM = Math.ceil((modelHeight * plantScale + 0.04) / 0.05) * 0.05;
  }

  return {
    colors: {
      fasole_leaf: leaf,
      fasole_stem: stem,
      fasole_cotyledon: mix(mix("#9c8f4a", "#d4cf78", plant.starchReserve), "#7a5a32", browning),
      fasole_root: rootsSuffocated ? "#8a6a48" : "#eadfc4",
      fasole_nodule: mix("#c9b8a8", "#e0908a", plant.nodulation),
      soil: mix("#a3866a", "#3a271b", plant.soilMoisture),
    },
    wilt: dead ? 1 : clamp01(1 - plant.turgor),
    etiolated: plant.etiolation,
    plantScale,
    seedScale: 1 + 0.2 * Math.min(1, plant.germination * 5),
    showNodules: plant.nodulation > 0.1,
    frameTopM,
  };
}
