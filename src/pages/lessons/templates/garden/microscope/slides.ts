/**
 * Imaginile din microscop, generate din starea plantei (vezi docs/garden-lab-plan.md, „Microscopul”).
 * Funcții pure: aceeași stare dă mereu același desen. Celulele au poziții fixe; se schimbă doar câte
 * organite au și ce culoare, ca desenul să nu „tremure” când trece timpul. Coordonate în -100..100.
 */
import { clamp01 } from "../engine/curves";
import { mix } from "../lab/labModels";

export type MicroZone = "leaf" | "seed";
export type Magnification = 100 | 400;

export const MAGNIFICATIONS: Magnification[] = [100, 400];
export const ZONE_LABEL: Record<MicroZone, string> = { leaf: "Frunza", seed: "Sămânța" };

export type Shape =
  | { kind: "poly"; points: [number, number][]; fill: string; stroke?: string; width?: number }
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

export interface SlideInput {
  chlorophyll: number;
  starchReserve: number;
}

export const FIELD_COLOR = "#f3f1e4";
const CELL = "#eef0dc";
const WALL = "#8ea67a";
const EPIDERMIS = "#f7f8f0";
const SEED_CELL = "#f1e6c8";
const SEED_WALL = "#b39a68";
/** Colorat cu iod, amidonul apare albastru-închis. */
const STARCH = "#2e2b63";
const STARCH_EDGE = "#56519a";

const MAX_CHLOROPLASTS: Record<Magnification, number> = { 100: 8, 400: 16 };
const MAX_GRANULES: Record<Magnification, number> = { 100: 7, 400: 9 };

/** Cloroplaste într-o celulă din stratul de sus al frunzei; chiar și la întuneric rămâne câte unul palid. */
export function chloroplastsPerCell(mag: Magnification, chlorophyll: number): number {
  const low = mag === 100 ? 1 : 2;
  return Math.round(low + (MAX_CHLOROPLASTS[mag] - low) * clamp01(chlorophyll));
}

export function granulesPerCell(mag: Magnification, starchReserve: number): number {
  return Math.round(MAX_GRANULES[mag] * clamp01(starchReserve));
}

function random(seed: string): () => number {
  let a = 2166136261;
  for (let i = 0; i < seed.length; i++) a = Math.imul(a ^ seed.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function box(r: () => number, x: number, y: number, w: number, h: number, jitter: number): [number, number][] {
  const j = () => (r() - 0.5) * 2 * jitter;
  return [
    [x + j(), y + j()],
    [x + w + j(), y + j()],
    [x + w + j(), y + h + j()],
    [x + j(), y + h + j()],
  ];
}

function chloroplastColors(chlorophyll: number) {
  return { fill: mix("#ddd690", "#3f8f3a", chlorophyll), stroke: mix("#bdb46e", "#2a6527", chlorophyll) };
}

function leaf100(chlorophyll: number): Shape[] {
  const r = random("leaf-100");
  const shapes: Shape[] = [];
  const { fill, stroke } = chloroplastColors(chlorophyll);
  const palisade = chloroplastsPerCell(100, chlorophyll);
  const spongy = Math.round(4 * clamp01(chlorophyll));

  for (let x = -112; x < 112; ) {
    const w = 14 + r() * 6;
    shapes.push({ kind: "poly", points: box(r, x + 0.8, -64, w - 1.6, 12, 0.6), fill: EPIDERMIS, stroke: WALL, width: 0.8 });
    x += w;
  }
  for (let x = -112; x < 112; ) {
    const w = 10 + r() * 3;
    const h = 44 - r() * 5;
    shapes.push({ kind: "poly", points: box(r, x + 0.9, -50, w - 1.8, h, 0.7), fill: CELL, stroke: WALL, width: 0.8 });
    for (let k = 0; k < MAX_CHLOROPLASTS[100]; k++) {
      const side = k % 2 === 0 ? -1 : 1;
      const cy = -46 + r() * (h - 8);
      if (k < palisade) {
        shapes.push({ kind: "ellipse", cx: x + w / 2 + side * (w / 2 - 3.2), cy, rx: 1.7, ry: 2.5, rot: 0, fill, stroke, width: 0.4 });
      }
    }
    x += w;
  }
  for (let row = 0; row < 4; row++) {
    for (let col = -7; col <= 7; col++) {
      const cx = col * 17 + (row % 2) * 8.5 + (r() - 0.5) * 4;
      const cy = 2 + row * 13 + (r() - 0.5) * 3;
      const rx = 6 + r() * 2;
      const ry = 4.6 + r() * 1.6;
      shapes.push({ kind: "ellipse", cx, cy, rx, ry, rot: (r() - 0.5) * 40, fill: CELL, stroke: WALL, width: 0.8 });
      for (let k = 0; k < 4; k++) {
        const a = r() * Math.PI * 2;
        if (k < spongy) {
          shapes.push({
            kind: "ellipse",
            cx: cx + Math.cos(a) * rx * 0.62,
            cy: cy + Math.sin(a) * ry * 0.62,
            rx: 1.5,
            ry: 1.1,
            rot: 0,
            fill,
            stroke,
            width: 0.4,
          });
        }
      }
    }
  }
  for (let x = -112; x < 112; ) {
    const w = 13 + r() * 6;
    shapes.push({ kind: "poly", points: box(r, x + 0.8, 52, w - 1.6, 10, 0.6), fill: EPIDERMIS, stroke: WALL, width: 0.8 });
    x += w;
  }
  for (const side of [-1, 1]) {
    shapes.push({ kind: "ellipse", cx: 8 + side * 3.6, cy: 55, rx: 3.4, ry: 2.4, rot: 0, fill: "#d3e2b6", stroke: WALL, width: 0.6 });
  }
  return shapes;
}

/** Ordinea în care apar cloroplastele (biții inversați), ca puținele să fie răspândite pe toată celula. */
function spreadRank(k: number): number {
  return ((k & 1) << 3) | ((k & 2) << 1) | ((k & 4) >> 1) | ((k & 8) >> 3);
}

function leaf400(chlorophyll: number): Shape[] {
  const r = random("leaf-400");
  const shapes: Shape[] = [];
  const { fill, stroke } = chloroplastColors(chlorophyll);
  const count = chloroplastsPerCell(400, chlorophyll);
  const grana = mix("#c9c07a", "#24581f", chlorophyll);

  for (let i = -1; i <= 1; i++) {
    const x0 = i * 56 - 25;
    const w = 50;
    shapes.push({ kind: "poly", points: box(r, x0, -92, w, 184, 1.5), fill: CELL, stroke: WALL, width: 2.2 });
    const nx = x0 + 16 + r() * 18;
    const ny = -40 + r() * 80;
    shapes.push({ kind: "ellipse", cx: nx, cy: ny, rx: 8.5, ry: 7.5, rot: 0, fill: "#ddd2e6", stroke: "#9d8fb0", width: 1 });
    shapes.push({ kind: "ellipse", cx: nx + 1.5, cy: ny - 1, rx: 2.8, ry: 2.8, rot: 0, fill: "#a796bd" });
    for (let k = 0; k < MAX_CHLOROPLASTS[400]; k++) {
      const side = k % 2 === 0 ? -1 : 1;
      const cx = x0 + w / 2 + side * (w / 2 - 7);
      const cy = -84 + Math.floor(k / 2) * 21 + r() * 6;
      const rot = (r() - 0.5) * 30;
      if (spreadRank(k) >= count) continue;
      shapes.push({ kind: "ellipse", cx, cy, rx: 4.4, ry: 7.4, rot, fill, stroke, width: 0.7 });
      if (chlorophyll > 0.25) {
        for (const dy of [-3.4, 0, 3.4]) {
          shapes.push({ kind: "ellipse", cx, cy: cy + dy, rx: 2.6, ry: 0.8, rot, fill: grana });
        }
      }
    }
  }
  return shapes;
}

function hexCells(r: () => number, radius: number): { cx: number; cy: number; points: [number, number][] }[] {
  const cells: { cx: number; cy: number; points: [number, number][] }[] = [];
  const dx = radius * Math.sqrt(3);
  const dy = radius * 1.5;
  for (let row = -Math.ceil(110 / dy); row <= Math.ceil(110 / dy); row++) {
    for (let col = -Math.ceil(110 / dx) - 1; col <= Math.ceil(110 / dx); col++) {
      const cx = col * dx + (Math.abs(row) % 2) * (dx / 2);
      const cy = row * dy;
      const points: [number, number][] = [];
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

function seedSlide(mag: Magnification, starchReserve: number): Shape[] {
  const r = random(`seed-${mag}`);
  const radius = mag === 100 ? 13 : 44;
  const count = granulesPerCell(mag, starchReserve);
  const shapes: Shape[] = [];
  for (const cell of hexCells(r, radius)) {
    shapes.push({ kind: "poly", points: cell.points, fill: SEED_CELL, stroke: SEED_WALL, width: mag === 100 ? 0.9 : 2 });
    for (let k = 0; k < MAX_GRANULES[mag]; k++) {
      const a = r() * Math.PI * 2;
      const d = r() * radius * 0.5;
      const size = mag === 100 ? 2.1 + r() * 1.5 : 7 + r() * 5;
      const rot = r() * 180;
      if (k >= count) continue;
      const cx = cell.cx + Math.cos(a) * d;
      const cy = cell.cy + Math.sin(a) * d;
      shapes.push({ kind: "ellipse", cx, cy, rx: size, ry: size * 0.8, rot, fill: STARCH, stroke: STARCH_EDGE, width: 0.5 });
      if (mag === 400) {
        shapes.push({ kind: "ellipse", cx, cy, rx: size * 0.55, ry: size * 0.44, rot, fill: "none", stroke: STARCH_EDGE, width: 0.8 });
      }
    }
  }
  return shapes;
}

export function slideShapes(zone: MicroZone, mag: Magnification, input: SlideInput): Shape[] {
  if (zone === "seed") return seedSlide(mag, input.starchReserve);
  return mag === 100 ? leaf100(input.chlorophyll) : leaf400(input.chlorophyll);
}

/** Ce se vede, pe scurt, pentru comparația dintre două ghivece. */
export function slideLevel(zone: MicroZone, input: SlideInput): string {
  if (zone === "seed") {
    const s = input.starchReserve;
    return s >= 0.66 ? "plină de amidon" : s >= 0.33 ? "amidon pe jumătate" : s > 0.05 ? "aproape fără amidon" : "fără amidon";
  }
  const c = input.chlorophyll;
  return c >= 0.6 ? "multe cloroplaste verzi" : c >= 0.25 ? "puține cloroplaste" : "aproape fără cloroplaste verzi";
}

export function slideCaption(zone: MicroZone, input: SlideInput): string {
  if (zone === "seed") {
    const s = input.starchReserve;
    if (s >= 0.66) return "Celulele sunt pline de amidon: rezerva de hrană din care trăiește răsadul.";
    if (s >= 0.33) return "Răsadul a consumat cam jumătate din rezerva de amidon.";
    if (s > 0.05) return "Aproape tot amidonul s-a consumat: rezerva e pe terminate.";
    return "Amidonul s-a terminat: de acum planta trăiește doar din ce își face singură.";
  }
  const c = input.chlorophyll;
  if (c >= 0.6) return "Multe cloroplaste verzi: frunza prinde lumina și își face hrana.";
  if (c >= 0.25) return "Cloroplaste puține și deschise la culoare: frunza își face greu hrana.";
  return "Aproape fără cloroplaste verzi: frunza nu poate prinde lumina.";
}

export const ZONE_NOTE: Record<MicroZone, string> = {
  leaf: "Secțiune prin frunză. Boabele verzi din celule sunt cloroplastele.",
  seed: "Secțiune prin cotiledon (jumătatea de sămânță). Colorat cu iod: amidonul apare albastru-închis.",
};
