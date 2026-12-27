import { EDGE_MM } from "./sodiumModel";

/**
 * Bucata mare de sodiu și cum o taie cuțitul, fără React și fără 3D. 1 unitate = 1 cm.
 * E culcată pe axa x, cu vârful subțire la 0: cu cât tai mai departe de vârf, cu atât iese mai mult sodiu.
 */

export const LUMP = { length: 4.2, thick: 2.2, taper: 1.1 };
/** Cum se rotunjește capătul gros */
const END = 0.6;

/** Cât de groasă e bucata la distanța `x` de vârf (la fel de lată și de înaltă) */
export function thickAt(x: number): number {
  const full = LUMP.thick * (1 - Math.exp(-Math.max(0, x) / LUMP.taper));
  const over = Math.min(1, Math.max(0, (x - (LUMP.length - END)) / END));
  return full * Math.sqrt(1 - 0.75 * over * over);
}

const STEPS = 400;
const DX = LUMP.length / STEPS;
/** Volumul de la vârf până la fiecare pas, în cm³ */
const VOLUMES = (() => {
  const sums = [0];
  for (let i = 0; i < STEPS; i++) sums.push(sums[i] + thickAt((i + 0.5) * DX) ** 2 * DX);
  return sums;
})();

/** Latura cubului cu tot atâta sodiu cât s-ar tăia la `x`, în mm */
export function edgeOfCut(x: number): number {
  const at = Math.min(STEPS, Math.max(0, x / DX));
  const i = Math.min(STEPS - 1, Math.floor(at));
  return 10 * Math.cbrt(VOLUMES[i] + (VOLUMES[i + 1] - VOLUMES[i]) * (at - i));
}

/** Unde trebuie tăiat ca să iasă atâta sodiu */
export function cutForEdge(edgeMm: number): number {
  let [low, high] = [0, LUMP.length];
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    if (edgeOfCut(middle) < edgeMm) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export const CUT = { min: cutForEdge(EDGE_MM.min), max: cutForEdge(EDGE_MM.max) };
export const clampCut = (x: number) => Math.min(CUT.max, Math.max(CUT.min, x));

/** Cât de adânc a intrat lama, 0–1; `y` = înălțimea tăișului față de hârtie */
export const depthOf = (cut: number, y: number) => Math.min(1, Math.max(0, 1 - y / thickAt(cut)));

/**
 * Metal moale: lângă lamă, marginea de sus e trasă în jos, iar bucata se umflă în lateral.
 * `side`: −1 = bucata tăiată (spre vârf), 1 = restul.
 */
export function squeeze(at: { x: number; y: number; z: number }, cut: number, side: -1 | 1, depth: number) {
  const near = Math.exp(-Math.abs(at.x - cut) / 0.32) * depth;
  const high = Math.min(1, at.y / thickAt(cut));
  return {
    x: at.x + side * Math.min(1, depth * 5) * (0.03 + 0.05 * high) + side * near * 0.12 * (1 - high),
    y: at.y * (1 - 0.3 * near * high),
    z: at.z * (1 + 0.3 * near * (1 - 0.5 * high)),
  };
}
