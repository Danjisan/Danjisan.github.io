import { clamp01 } from "../engine/curves";
import { NODULE_STAGE } from "../engine/step";
import type { PlantState } from "../engine/types";

/** Modele de probă generate cu tools/blender/garden_drafts.py; cele finale le vor înlocui la aceleași căi. */
const DRAFT = "/garden/fasole/draft/";

export const POT_URL = `${DRAFT}garden_pot_glass.glb`;
/** Piesele din care `ProceduralPlant` desenează planta nod cu nod. */
export const PARTS_URL = `${DRAFT}fasole_parts.glb`;
export const SEED_URL = "/garden/fasole/fasole_seed.glb";

/** Adâncimea seminței sub sol, aceeași ca în modelele din Blender. */
export const SEED_DEPTH = 0.026;
/** Unde se întâlnesc tulpina și rădăcinile (`CROWN_Z` din garden_drafts.py), sub sol. */
export const CROWN_DEPTH = 0.02;
/** Fundul ghiveciului, adică masa. */
export const POT_BOTTOM = -0.16;

export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const k = clamp01(t);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - k) + ((pb >> shift) & 255) * k);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

const BROWN_LEAF = "#94703f";
/** Frunza bătrână, din care planta și-a luat înapoi hrana */
const OLD_LEAF = "#f4cf4a";
const BROWN = "#7a5a32";

/** Textura frunzei întunecă totul în afară de nervuri, deci culorile de aici sunt cele ale nervurilor. */
export function leafColor(chlorophyll: number, browning: number, aging = 0): string {
  return mix(mix(mix("#fbf3b6", "#5fa544", chlorophyll), OLD_LEAF, aging), BROWN_LEAF, browning);
}

export function stemColor(chlorophyll: number, browning: number): string {
  return mix(mix("#e8e4b0", "#78a64a", chlorophyll), BROWN, browning);
}

export function soilColor(moisture: number): string {
  return mix("#a3866a", "#3a271b", moisture);
}

/** Culorile care nu țin de o frunză anume. `dry`: cât s-a uscat planta după ce a murit. */
export function plantColors(plant: PlantState, dry: number): { cotyledon: string; root: string; nodule: string } {
  const browning = plant.status === "dead" ? Math.max(0.6, dry) : plant.health < 0.5 ? ((0.5 - plant.health) / 0.5) * 0.6 : 0;
  const rootsSuffocated = plant.stage >= NODULE_STAGE && plant.rootVigor < 0.4;
  return {
    cotyledon: mix(mix("#a3a650", "#d4cf78", plant.starchReserve), BROWN, browning),
    root: rootsSuffocated ? "#8a6a48" : "#eadfc4",
    nodule: mix("#c9b8a8", "#e0908a", plant.nodulation),
  };
}
