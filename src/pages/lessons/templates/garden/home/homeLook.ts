import type { SoilId } from "../engine/environment";
import { mix, soilColor } from "../lab/labModels";

/** Culoarea fiecărui fel de pământ; cel de grădină e pământul obișnuit din scenă. */
export const SOIL_TINT: Record<SoilId, string | undefined> = { acid: "#17100d", neutru: undefined, bazic: "#d8ccb4" };

/** Pământul din sac și din lopățică, abia umed */
export function looseSoil(soil: SoilId): string {
  const color = soilColor(0.35);
  const tint = SOIL_TINT[soil];
  return tint ? mix(color, tint, 0.55) : color;
}
