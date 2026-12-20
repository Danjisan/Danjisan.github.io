import type { SpeciesCurves } from "./types";

/** Fasole de grădină (*Phaseolus vulgaris*, tufă). */
export const FASOLE_CURVES: SpeciesCurves = {
  germinationSoilTemp: { min: 10, optLow: 22, optHigh: 30, max: 36 },
  germinationMoisture: { min: 0.25, optLow: 0.45, optHigh: 0.8, max: 0.98 },
  germinationHours: 96,
  growthAirTemp: { min: 8, optLow: 18, optHigh: 28, max: 36 },
  moisture: { min: 0.15, optLow: 0.4, optHigh: 0.75, max: 1 },
  soilPH: { min: 4.5, optLow: 6, optHigh: 7.2, max: 8.5 },
  daysToMature: 45,
  maxHeightCm: 45,
  etiolationStretch: 2,
};
