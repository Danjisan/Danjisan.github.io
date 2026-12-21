/**
 * Uneltele de desen ale microscopului: forme simple în coordonate -100..100 și un generator de numere fix,
 * ca aceeași stare să dea mereu același desen.
 */

export type Magnification = 100 | 400;
export type Point = [number, number];

/** Până unde se desenează în fiecare parte: lentila arată 100, restul se descoperă când tragi de imagine. */
export const REACH = 175;

export type Shape =
  | { kind: "poly"; points: Point[]; fill: string; stroke?: string; width?: number }
  /** Linie deschisă, cu capete rotunde */
  | { kind: "line"; points: Point[]; stroke: string; width: number }
  | {
      kind: "ellipse";
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      /** grade */
      rot: number;
      fill: string;
      stroke?: string;
      width?: number;
    };

export const WALL = "#8ea67a";
export const EPIDERMIS = "#f7f8f0";
export const CELL = "#eef0dc";

export function random(seed: string): () => number {
  let a = 2166136261;
  for (let i = 0; i < seed.length; i++) a = Math.imul(a ^ seed.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function box(r: () => number, x: number, y: number, w: number, h: number, jitter: number): Point[] {
  const j = () => (r() - 0.5) * 2 * jitter;
  return [
    [x + j(), y + j()],
    [x + w + j(), y + j()],
    [x + w + j(), y + h + j()],
    [x + j(), y + h + j()],
  ];
}

export function hexCells(r: () => number, radius: number): { cx: number; cy: number; points: Point[] }[] {
  const cells: { cx: number; cy: number; points: Point[] }[] = [];
  const dx = radius * Math.sqrt(3);
  const dy = radius * 1.5;
  // Lama nu taie niciodată prin același loc
  const [shiftX, shiftY] = [(r() - 0.5) * dx, (r() - 0.5) * dy];
  for (let row = -Math.ceil(REACH / dy); row <= Math.ceil(REACH / dy); row++) {
    for (let col = -Math.ceil(REACH / dx) - 1; col <= Math.ceil(REACH / dx); col++) {
      const cx = col * dx + (Math.abs(row) % 2) * (dx / 2) + shiftX;
      const cy = row * dy + shiftY;
      const points: Point[] = [];
      for (let k = 0; k < 6; k++) {
        const a = ((30 + 60 * k) * Math.PI) / 180;
        const rr = radius * 0.94 + (r() - 0.5) * radius * 0.12;
        points.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }
      cells.push({ cx, cy, points });
    }
  }
  return cells;
}

/** Dreptunghi pe toată lățimea desenului, între două înălțimi. */
export function band(top: number, bottom: number, fill: string): Shape {
  return { kind: "poly", points: [[-REACH, top], [REACH, top], [REACH, bottom], [-REACH, bottom]], fill };
}

/** Contur rotunjit, puțin neregulat. */
export function blob(r: () => number, cx: number, cy: number, rx: number, ry: number, wobble: number, n = 14): Point[] {
  return Array.from({ length: n }, (_, k) => {
    const a = (2 * Math.PI * k) / n;
    const w = 1 + (r() - 0.5) * 2 * wobble;
    return [cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w];
  });
}

/** Bastonaș scurt: bacterii, cromozomi. */
export function rod(cx: number, cy: number, length: number, angle: number, stroke: string, width: number): Shape {
  const dx = (Math.cos(angle) * length) / 2;
  const dy = (Math.sin(angle) * length) / 2;
  return { kind: "line", points: [[cx - dx, cy - dy], [cx + dx, cy + dy]], stroke, width };
}
