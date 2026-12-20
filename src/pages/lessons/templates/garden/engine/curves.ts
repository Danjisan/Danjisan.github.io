import type { Trapezoid } from "./types";

export function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

export function trapezoid(x: number, t: Trapezoid): number {
  if (x <= t.min || x >= t.max) return 0;
  if (x < t.optLow) return (x - t.min) / (t.optLow - t.min);
  if (x > t.optHigh) return (t.max - x) / (t.max - t.optHigh);
  return 1;
}
