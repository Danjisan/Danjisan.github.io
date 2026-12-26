import { clamp01, trapezoid } from "./curves";
import { conditionsAt } from "./environment";
import type { Environment, PlantState, SpeciesCurves, WateringRegime } from "./types";

/** `stage` imediat după germinare (capătul etichetei „Sămânță”). */
export const GERMINATED_STAGE = 0.05;
/** De aici planta e deasupra solului: are frunze și face fotosinteză. */
export const EMERGED_STAGE = 0.15;
/** De aici rădăcinile formează nodozități. */
export const NODULE_STAGE = 0.2;
/** De aici se măsoară înălțimea deasupra solului. */
export const HEIGHT_FROM_STAGE = 0.12;

/** Câtă hrană ține rezerva plină a seminței (în unități `energy`). */
const STARCH_ENERGY = 5;
/** Câtă hrană costă tot drumul `stage` 0 → 1. */
const GROWTH_COST = 22;
const PHOTOSYNTHESIS_RATE = 0.12;
const MAINTENANCE_RATE = 0.002;
const EVAPORATION_RATE = 0.005;
const TRANSPIRATION_RATE = 0.003;

/** Udarea automată ridică umiditatea dimineața la ora asta, până la ținta regimului. */
const AUTO_WATER_HOUR = 7;
const AUTO_WATER_TARGET: Record<Exclude<WateringRegime, "manual">, number> = {
  low: 0.4,
  normal: 0.6,
  high: 0.92,
};
/** Câtă apă încape în pământul din ghiveci (umiditate 100%), în ml: cam cât la un ghiveci de 2–3 litri. */
export const POT_WATER_ML = 1200;
/** Câte ore de întreținere păstrează planta din hrană, ca să nu flămânzească noaptea. */
const NIGHT_RESERVE_HOURS = 12;

export function initialPlant(soilMoisture = 0.55): PlantState {
  return {
    stage: 0,
    germination: 0,
    heightCm: 0,
    chlorophyll: 0,
    turgor: 1,
    stomataOpen: 0,
    rootVigor: 0,
    nodulation: 0,
    starchReserve: 1,
    energy: 0,
    recentLight: 0,
    etiolation: 0,
    soilMoisture,
    health: 1,
    status: "growing",
  };
}

/** Evaporarea crește cu temperatura aerului. */
function evaporationTempFactor(airTempC: number): number {
  return Math.min(1.6, Math.max(0.4, 0.4 + (airTempC - 5) / 27));
}

/** Cât de bine e luminată planta în ultimele zile: 0 = întuneric, 1 = destul ca să nu se lungească. */
export function lightAcclimationOf(p: PlantState): number {
  return Math.min(1, p.recentLight / 0.12);
}

/** La început azotul vine din sămânță; apoi din nodozități. */
export function nitrogenOf(p: PlantState): number {
  return p.stage < 0.3 ? 1 : 0.35 + 0.65 * p.nodulation;
}

/** Avansă planta cu o oră: ora `hour` a experimentului, până la `hour + 1`. */
export function stepHour(
  plant: PlantState,
  env: Environment,
  curves: SpeciesCurves,
  hour: number,
): PlantState {
  if (plant.status === "dead" || plant.status === "harvested") return plant;

  const c = conditionsAt(env, hour + 0.5);
  const p = { ...plant };

  if (env.watering !== "manual" && Math.floor(c.hourOfDay) === AUTO_WATER_HOUR) {
    p.soilMoisture =
      typeof env.watering === "number"
        ? clamp01(p.soilMoisture + env.watering / POT_WATER_ML)
        : Math.max(p.soilMoisture, AUTO_WATER_TARGET[env.watering]);
  }

  const emerged = p.stage >= EMERGED_STAGE;
  const leafArea = emerged ? Math.min(1, 0.3 + (p.stage - EMERGED_STAGE) / 0.4) : 0;

  const evaporation = EVAPORATION_RATE * (0.5 + c.light) * evaporationTempFactor(c.airTempC);
  const transpiration = TRANSPIRATION_RATE * leafArea * p.stomataOpen;
  p.soilMoisture = clamp01(p.soilMoisture - evaporation - transpiration);

  const m = curves.moisture;
  const waterAvailable =
    p.soilMoisture >= m.optLow ? 1 : clamp01((p.soilMoisture - m.min) / (m.optLow - m.min));
  const waterlogged = p.soilMoisture > m.optHigh;

  // Rădăcinile fără aer nu mai trag bine apa și azotul: planta se înmoaie și se îngălbenește, deși pământul e ud.
  const uptake = waterlogged ? 0.35 + 0.65 * p.rootVigor : 1;

  p.turgor += (waterAvailable * uptake - p.turgor) * 0.15;
  const heat = c.airTempC <= 32 ? 1 : clamp01((38 - c.airTempC) / 6);
  p.stomataOpen = p.turgor * heat * (c.isDay ? 1 : 0.1);
  p.recentLight += (c.light - p.recentLight) / 48;

  if (p.germination < 1) {
    const rate =
      trapezoid(c.soilTempC, curves.germinationSoilTemp) *
      trapezoid(p.soilMoisture, curves.germinationMoisture);
    p.germination = Math.min(1, p.germination + rate / curves.germinationHours);
    p.stage = GERMINATED_STAGE * p.germination;
    // Sămânța putrezește în sol îmbibat, sau în sol rece și umed, unde nu poate germina.
    const g = curves.germinationMoisture;
    const rotting =
      p.soilMoisture > g.optHigh ||
      (c.soilTempC < curves.germinationSoilTemp.min && p.soilMoisture > g.optLow);
    if (rotting) p.health = clamp01(p.health - 0.0015);
    p.status = p.health <= 0 ? "dead" : rotting ? "stressed" : "growing";
    if (p.status === "dead") p.health = 0;
    return p;
  }

  const tempFit = trapezoid(c.airTempC, curves.growthAirTemp);
  const moistureFit = trapezoid(p.soilMoisture, m);
  const phFit = trapezoid(env.soilPH, curves.soilPH);

  p.rootVigor += ((waterlogged ? 0.3 : waterAvailable) - p.rootVigor) * 0.02;
  if (p.stage >= NODULE_STAGE) {
    // Bacteriile trăiesc din zahărul plantei: fără lumină nu se fac nodozități noi, iar cele vechi slăbesc.
    const sugar = 0.15 + 0.85 * lightAcclimationOf(p);
    const noduleTarget = phFit * p.rootVigor * (waterlogged ? 0.3 : 1) * sugar;
    p.nodulation += (noduleTarget - p.nodulation) * (noduleTarget > p.nodulation ? 0.004 : 0.012);
  }
  const nitrogen = nitrogenOf(p);

  const lightAcclimation = lightAcclimationOf(p);
  const chlorophyllTarget = emerged ? lightAcclimation * nitrogen * uptake : 0;
  p.chlorophyll += (chlorophyllTarget - p.chlorophyll) * (chlorophyllTarget > p.chlorophyll ? 0.02 : 0.006);

  p.energy = Math.min(
    1,
    p.energy + PHOTOSYNTHESIS_RATE * c.light * p.chlorophyll * p.stomataOpen * tempFit * leafArea,
  );

  /**
   * Plătește din rezerva seminței, apoi din hrana produsă, fără să coboare hrana sub `keep`.
   * Întoarce cât a rămas neplătit.
   */
  const pay = (amount: number, keep = 0): number => {
    const fromStarch = Math.min(amount, p.starchReserve * STARCH_ENERGY);
    p.starchReserve -= fromStarch / STARCH_ENERGY;
    const fromEnergy = Math.min(amount - fromStarch, Math.max(0, p.energy - keep));
    p.energy -= fromEnergy;
    return amount - fromStarch - fromEnergy;
  };

  const maintenance = MAINTENANCE_RATE * (0.3 + leafArea);
  const starving = pay(maintenance) > 0;

  if (p.stage < 1) {
    const wanted =
      ((1 - GERMINATED_STAGE) / (curves.daysToMature * 24)) *
      tempFit *
      moistureFit *
      (0.5 + 0.5 * p.rootVigor) *
      nitrogen;
    const cost = wanted * GROWTH_COST;
    const unpaid = pay(cost, maintenance * NIGHT_RESERVE_HOURS);
    const grown = cost > 0 ? (wanted * (cost - unpaid)) / cost : 0;
    const next = Math.min(1, p.stage + grown);

    const aboveSoil = Math.max(0, next - Math.max(p.stage, HEIGHT_FROM_STAGE));
    if (aboveSoil > 0) {
      const stretch = emerged ? 1 - lightAcclimation : 0;
      const dh =
        (aboveSoil / (1 - HEIGHT_FROM_STAGE)) *
        curves.maxHeightCm *
        (1 + stretch * (curves.etiolationStretch - 1));
      p.etiolation = (p.etiolation * p.heightCm + stretch * dh) / (p.heightCm + dh);
      p.heightCm += dh;
    }
    p.stage = next;
  }

  let healthDelta = 0;
  if (p.turgor < 0.5) healthDelta -= (0.012 * (0.5 - p.turgor)) / 0.5;
  if (starving) healthDelta -= 0.004;
  if (tempFit === 0) healthDelta -= 0.005;
  if (waterlogged) healthDelta -= 0.0015;
  if (p.rootVigor < 0.4 && p.stage >= NODULE_STAGE) healthDelta -= 0.001;
  if (phFit === 0) healthDelta -= 0.001;
  const stressed = healthDelta < 0;
  if (!stressed) healthDelta = 0.003;
  p.health = clamp01(p.health + healthDelta);

  if (p.health <= 0) {
    p.status = "dead";
  } else if (p.stage >= 1) {
    p.status = "mature";
  } else if (stressed || p.health < 0.5 || (p.stage > 0.25 && p.chlorophyll < 0.4)) {
    p.status = "stressed";
  } else {
    p.status = "growing";
  }
  return p;
}
