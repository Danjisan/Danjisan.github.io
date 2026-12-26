import type { ScreenPoint } from "./view";

/** Alegerea capătului pe ecran, în pixeli: contează cel mai apropiat, nu obiectul lovit de o rază. */

/** Cât de departe de capăt poate cădea degetul */
export const PICK_RADIUS = 28;
/** Cât de departe de fir poate cădea degetul ca să-l aleagă */
export const WIRE_RADIUS = 18;
/** Pe telefon, cleștele tras stă cu atât deasupra degetului, ca să se vadă */
export const FINGER_OFFSET = 36;
/** Sub atâția pixeli e o atingere, nu o tragere */
export const TAP_SLOP = 8;

const distance = (a: ScreenPoint, b: ScreenPoint) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Cel mai apropiat candidat de oricare dintre punctele `at`, în raza dată; null dacă niciunul.
 * La tras sunt două puncte: degetul și cleștele de deasupra lui, fiindcă unii țintesc cu degetul, alții cu cleștele.
 */
export function nearest<T extends { screen: ScreenPoint }>(
  candidates: readonly T[],
  at: readonly ScreenPoint[],
  radius = PICK_RADIUS,
): T | null {
  let best: T | null = null;
  let bestDistance = radius;
  for (const candidate of candidates) {
    for (const point of at) {
      const d = distance(candidate.screen, point);
      if (d <= bestDistance) {
        best = candidate;
        bestDistance = d;
      }
    }
  }
  return best;
}

export function distanceToPath(path: readonly ScreenPoint[], at: ScreenPoint): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq === 0 ? 0 : Math.min(1, Math.max(0, ((at.x - a.x) * dx + (at.y - a.y) * dy) / lengthSq));
    best = Math.min(best, distance(at, { x: a.x + dx * t, y: a.y + dy * t }));
  }
  return best;
}

/** Locul butonului de ștergere: lângă mijlocul firului, pe partea mai liberă, fără să iasă din ecran. */
export function deleteSpot(
  path: readonly ScreenPoint[],
  avoid: readonly ScreenPoint[],
  size: { width: number; height: number },
): ScreenPoint {
  const middle = path[Math.floor(path.length / 2)];
  const first = path[0];
  const last = path[path.length - 1];
  const length = Math.max(1, distance(first, last));
  const nx = -(last.y - first.y) / length;
  const ny = (last.x - first.x) / length;
  const spots = [1, -1].map((side) => ({
    x: Math.min(size.width - 34, Math.max(34, middle.x + nx * side * 48)),
    y: Math.min(size.height - 34, Math.max(34, middle.y + ny * side * 48)),
  }));
  const room = (spot: ScreenPoint) =>
    Math.min(distanceToPath(path, spot), ...avoid.map((point) => distance(point, spot)));
  return room(spots[0]) >= room(spots[1]) ? spots[0] : spots[1];
}
