import { clamp01 } from "../engine/curves";
import { mix } from "../lab/labModels";
import { REACH, band, hexCells, random, rod, type Magnification, type Point, type Shape } from "./draw";

const SEED_CELL = "#f1e6c8";
const SEED_WALL = "#b39a68";
/** Colorat cu iod, amidonul apare albastru-închis. */
const STARCH = "#2e2b63";
const STARCH_EDGE = "#56519a";

const MAX_GRANULES = 9;
/** Cât de mică e o celulă uscată față de una umflată cu apă. */
const DRY_CELL = 0.6;

/**
 * Câte granule are o celulă, la fel la ambele măriri. `luck` (0..1) e al celulei: cu puțin amidon, unele celule au
 * o granulă și altele niciuna, deci și o diferență mică se vede.
 */
export function granulesInCell(starch: number, luck: number): number {
  return Math.floor(MAX_GRANULES * clamp01(starch) + luck * 0.999);
}

export interface SeedState {
  /** 0..1, cât amidon e în celule */
  starch: number;
  /** 0 = sămânță uscată, 1 = umflată cu apă */
  wet: number;
  /** 0..1, cât au ros enzimele granulele */
  digest: number;
  /** 0..1, cât a putrezit */
  rot: number;
}

/** Celulele cu rezerve: din cotiledon sau din bobul care crește în păstaie. */
export function seedSlide(plant: number, mag: Magnification, { starch, wet, digest, rot }: SeedState): Shape[] {
  const r = random(`seed-${mag}-${plant}`);
  // Celulele uscate sunt mici, înghesuite, cu pereții încrețiți; când intră apa se umflă: în lentilă încap mai puține.
  const radius = (mag === 100 ? 13 : 44) * (DRY_CELL + (1 - DRY_CELL) * wet);
  const size = 0.93 + 0.07 * wet;
  const dent = 1 - 0.1 * (1 - wet);
  const cellColor = mix(mix("#e2cd98", SEED_CELL, wet), "#b8ad8c", rot);
  const wallColor = mix(SEED_WALL, "#7d7050", rot);
  const starchColor = mix(STARCH, "#6f6a63", rot * 0.8);
  const shapes: Shape[] = [
    band(-REACH, REACH, mix("#c4a873", "#e6d9b4", wet)),
  ];
  for (const cell of hexCells(r, radius)) {
    const at = (x: number, y: number, s: number): Point => [cell.cx + (x - cell.cx) * s, cell.cy + (y - cell.cy) * s];
    const points = cell.points.flatMap(([x, y], k): Point[] => {
      const [nx, ny] = cell.points[(k + 1) % 6];
      return [at(x, y, size), at((x + nx) / 2, (y + ny) / 2, size * dent)];
    });
    shapes.push({ kind: "poly", points, fill: cellColor, stroke: wallColor, width: mag === 100 ? 0.9 : 2 });
    const count = granulesInCell(starch, r());
    for (let k = 0; k < MAX_GRANULES; k++) {
      const a = r() * Math.PI * 2;
      const d = r() * radius * 0.5 * size;
      // Granulele tinere, ca și cele pe terminate, sunt mai mici
      const grain = radius * (0.16 + r() * 0.11) * (0.7 + 0.3 * starch);
      const rot0 = r() * 180;
      if (k >= count) continue;
      const cx = cell.cx + Math.cos(a) * d;
      const cy = cell.cy + Math.sin(a) * d;
      shapes.push({ kind: "ellipse", cx, cy, rx: grain, ry: grain * 0.8, rot: rot0, fill: starchColor, stroke: STARCH_EDGE, width: 0.5 });
      if (mag === 100) continue;
      shapes.push({ kind: "ellipse", cx, cy, rx: grain * 0.55, ry: grain * 0.44, rot: rot0, fill: "none", stroke: STARCH_EDGE, width: 0.8 });
      // Enzimele sapă gropițe în granulă
      for (let g = 0; g < Math.round(3 * digest); g++) {
        const b = a + g * 2.1;
        shapes.push({
          kind: "ellipse",
          cx: cx + Math.cos(b) * grain * 0.55,
          cy: cy + Math.sin(b) * grain * 0.45,
          rx: grain * 0.2,
          ry: grain * 0.16,
          rot: 0,
          fill: cellColor,
        });
      }
    }
  }
  // Bacteriile care strică sămânța
  const b = random(`rot-${mag}-${plant}`);
  const bacteria = rot > 0.03 ? Math.round((mag === 100 ? 480 : 270) * rot) : 0;
  for (let k = 0; k < bacteria; k++) {
    const [length, width] = mag === 100 ? [1.8, 0.8] : [6.5, 2.6];
    shapes.push(rod((2 * b() - 1) * REACH, (2 * b() - 1) * REACH, length, b() * Math.PI, "#5d6b33", width));
  }
  return shapes;
}
