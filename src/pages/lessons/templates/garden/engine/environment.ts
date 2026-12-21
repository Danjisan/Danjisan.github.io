import type { Environment } from "./types";

/** Ora 0 a unui experiment începe dimineața. */
export const START_HOUR_OF_DAY = 8;

export interface Conditions {
  /** 0..24 */
  hourOfDay: number;
  /** Lumina în acest moment, 0..1 */
  light: number;
  isDay: boolean;
  airTempC: number;
  soilTempC: number;
}

/** Condițiile la ora `hour` a experimentului (poate fi fracționară). */
export function conditionsAt(env: Environment, hour: number): Conditions {
  const hourOfDay = (((START_HOUR_OF_DAY + hour) % 24) + 24) % 24;
  const sunrise = 12 - env.photoperiodH / 2;
  const sinceSunrise = hourOfDay - sunrise;
  const isDay = env.photoperiodH > 0 && sinceSunrise > 0 && sinceSunrise < env.photoperiodH;
  const light = isDay ? env.light * Math.sin((Math.PI * sinceSunrise) / env.photoperiodH) : 0;
  // Aerul e cel mai cald pe la 15, solul puțin mai târziu și cu variație mai mică.
  const airTempC = env.airTempC + env.tempSwingC * Math.cos((2 * Math.PI * (hourOfDay - 15)) / 24);
  const soilTempC = env.soilTempC + env.tempSwingC * 0.3 * Math.cos((2 * Math.PI * (hourOfDay - 17)) / 24);
  return { hourOfDay, light, isDay, airTempC, soilTempC };
}

type PlaceSettings = Pick<Environment, "light" | "photoperiodH" | "lightSide" | "airTempC" | "soilTempC" | "tempSwingC">;

export const PLACES = {
  dulap: { label: "Dulap (întuneric)", short: "Dulap", light: 0, photoperiodH: 0, lightSide: 0, airTempC: 21, soilTempC: 20, tempSwingC: 1 },
  camera: { label: "Mijlocul camerei", short: "Cameră", light: 0.25, photoperiodH: 12, lightSide: 0.7, airTempC: 22, soilTempC: 21, tempSwingC: 2 },
  pervaz: { label: "Pervaz", short: "Pervaz", light: 0.6, photoperiodH: 12, lightSide: 1, airTempC: 22, soilTempC: 21, tempSwingC: 3 },
  afara: { label: "Afară, la soare", short: "Afară", light: 1, photoperiodH: 14, lightSide: 0.2, airTempC: 24, soilTempC: 22, tempSwingC: 5 },
  lampa: { label: "Sub lampa de creștere", short: "Lampă", light: 0.8, photoperiodH: 16, lightSide: 0, airTempC: 23, soilTempC: 22, tempSwingC: 1 },
} satisfies Record<string, PlaceSettings & { label: string; short: string }>;

export type PlaceId = keyof typeof PLACES;

export const SOILS = {
  acid: { label: "Acid", soilPH: 5 },
  neutru: { label: "Neutru", soilPH: 6.5 },
  bazic: { label: "Bazic", soilPH: 8 },
} as const;

export type SoilId = keyof typeof SOILS;

/**
 * Cât de cald e la ghiveci față de locul lui: lângă un geam rece, iarna, sau pe un covoraș încălzit
 * (grădinarii pun semințele la încolțit pe așa ceva).
 */
export const WARMTH = {
  rece: { label: "Sol rece", soilC: -12, airC: -11 },
  normal: { label: "Sol călduț", soilC: 0, airC: 0 },
  cald: { label: "Sol încălzit", soilC: 7, airC: 2 },
} as const;

export type WarmthId = keyof typeof WARMTH;

/** Mediu complet pentru un loc; implicit sol neutru și udare normală. */
export function makeEnvironment(place: PlaceId, overrides: Partial<Environment> = {}): Environment {
  const { light, photoperiodH, lightSide, airTempC, soilTempC, tempSwingC } = PLACES[place];
  return {
    light,
    photoperiodH,
    lightSide,
    airTempC,
    soilTempC,
    tempSwingC,
    soilPH: SOILS.neutru.soilPH,
    watering: "normal",
    ...overrides,
  };
}
