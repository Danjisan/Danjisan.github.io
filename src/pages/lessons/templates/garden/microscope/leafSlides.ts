import { clamp01 } from "../engine/curves";
import { mix } from "../lab/labModels";
import { CELL, EPIDERMIS, REACH, WALL, box, random, type Magnification, type Point, type Shape } from "./draw";

/** Golul dintre perete și conținutul strâns al unei celule fără apă */
const DRY_GAP = "#fbfaf3";
const MAX_CHLOROPLASTS: Record<Magnification, number> = { 100: 8, 400: 16 };

/** Cloroplaste într-o celulă din stratul de sus al frunzei; chiar și la întuneric rămâne câte unul palid. */
export function chloroplastsPerCell(mag: Magnification, chlorophyll: number): number {
  const low = mag === 100 ? 1 : 2;
  return Math.round(low + (MAX_CHLOROPLASTS[mag] - low) * clamp01(chlorophyll));
}

function chloroplastColors(chlorophyll: number) {
  return { fill: mix("#ddd690", "#3f8f3a", chlorophyll), stroke: mix("#bdb46e", "#2a6527", chlorophyll) };
}

export function leaf100(plant: number, chlorophyll: number): Shape[] {
  const r = random(`leaf-100-${plant}`);
  const shapes: Shape[] = [];
  const { fill, stroke } = chloroplastColors(chlorophyll);
  const palisade = chloroplastsPerCell(100, chlorophyll);
  const spongy = Math.round(4 * clamp01(chlorophyll));

  for (let x = -REACH; x < REACH; ) {
    const w = 14 + r() * 6;
    shapes.push({ kind: "poly", points: box(r, x + 0.8, -64, w - 1.6, 12, 0.6), fill: EPIDERMIS, stroke: WALL, width: 0.8 });
    x += w;
  }
  for (let x = -REACH; x < REACH; ) {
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
    for (let col = -15; col <= 15; col++) {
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
  for (let x = -REACH; x < REACH; ) {
    const w = 13 + r() * 6;
    shapes.push({ kind: "poly", points: box(r, x + 0.8, 52, w - 1.6, 10, 0.6), fill: EPIDERMIS, stroke: WALL, width: 0.8 });
    x += w;
  }
  for (const x of [-208, -116, 8, 96, 190]) for (const side of [-1, 1]) {
    shapes.push({ kind: "ellipse", cx: x + side * 3.6, cy: 55, rx: 3.4, ry: 2.4, rot: 0, fill: "#d3e2b6", stroke: WALL, width: 0.6 });
  }
  return shapes;
}

/** Ordinea în care apar cloroplastele (biții inversați), ca puținele să fie răspândite pe toată celula. */
function spreadRank(k: number): number {
  return ((k & 1) << 3) | ((k & 2) << 1) | ((k & 4) >> 1) | ((k & 8) >> 3);
}

/** `water`: 1 = celule pline de apă; mai puțin = conținutul se strânge și se desprinde de perete. */
export function leaf400(plant: number, chlorophyll: number, water: number): Shape[] {
  const r = random(`leaf-400-${plant}`);
  const shapes: Shape[] = [];
  const { fill, stroke } = chloroplastColors(chlorophyll);
  const count = chloroplastsPerCell(400, chlorophyll);
  const grana = mix("#c9c07a", "#24581f", chlorophyll);
  const shrink = 1 - 0.34 * clamp01((0.85 - water) / 0.75);

  // Deasupra e pielița transparentă, dedesubt celulele rotunde, cu aer între ele
  for (let i = -4; i <= 4; i++) {
    shapes.push({ kind: "poly", points: box(r, i * 70 - 34, -152, 68, 54, 2), fill: EPIDERMIS, stroke: WALL, width: 2.2 });
  }
  for (let n = 0; n < 27; n++) {
    const row = Math.floor(n / 9);
    const [cx, cy] = [((n % 9) - 4) * 60 + (row % 2) * 30 + (r() - 0.5) * 8, 124 + row * 48 + (r() - 0.5) * 8];
    shapes.push({ kind: "ellipse", cx, cy, rx: 26, ry: 22, rot: r() * 40, fill: CELL, stroke: WALL, width: 2.2 });
    for (let k = 0; k < 8; k++) {
      const a = (2 * Math.PI * (k + r() * 0.5)) / 8;
      if (k * 2 >= count) continue;
      shapes.push({ kind: "ellipse", cx: cx + Math.cos(a) * 18, cy: cy + Math.sin(a) * 14, rx: 6, ry: 4, rot: (a * 180) / Math.PI + 90, fill, stroke, width: 0.7 });
    }
  }
  for (let i = -5; i <= 5; i++) {
    const x0 = i * 56 - 25;
    const w = 50;
    const mid = x0 + w / 2;
    /** Ce e în celulă se strânge spre mijloc când lipsește apa. */
    const inX = (x: number) => mid + (x - mid) * shrink;
    const inY = (y: number) => y * (0.5 + 0.5 * shrink);
    shapes.push({ kind: "poly", points: box(r, x0, -92, w, 184, 1.5), fill: shrink < 1 ? DRY_GAP : CELL, stroke: WALL, width: 2.2 });
    if (shrink < 1) {
      const waist = 15 * (1 - shrink);
      const [left, right, top, bottom] = [inX(x0), inX(x0 + w), inY(-92), inY(92)];
      shapes.push({
        kind: "poly",
        points: [[left, top], [right, top], [right - waist, -26], [right, 30], [right, bottom], [left, bottom], [left + waist, 34], [left, -32]],
        fill: CELL,
        stroke: "#a9bd92",
        width: 1.2,
      });
    }
    const nx = inX(x0 + 16 + r() * 18);
    const ny = inY(-40 + r() * 80);
    shapes.push({ kind: "ellipse", cx: nx, cy: ny, rx: 8.5, ry: 7.5, rot: 0, fill: "#ddd2e6", stroke: "#9d8fb0", width: 1 });
    shapes.push({ kind: "ellipse", cx: nx + 1.5, cy: ny - 1, rx: 2.8, ry: 2.8, rot: 0, fill: "#a796bd" });
    for (let k = 0; k < MAX_CHLOROPLASTS[400]; k++) {
      const side = k % 2 === 0 ? -1 : 1;
      const cx = inX(mid + side * (w / 2 - 7 - (1 - shrink) * 24));
      const cy = inY(-84 + Math.floor(k / 2) * 21 + r() * 6);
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

/** Marginile celulelor din epidermă sunt ondulate și se îmbină ca un puzzle. */
function puzzleCells(radius: number, phase: number): Point[][] {
  const warp = ([x, y]: Point): Point => [
    x + 0.16 * radius * Math.sin(y / (0.9 * radius) + phase),
    y + 0.16 * radius * Math.sin(x / (1.1 * radius) + 2 * phase),
  ];
  const dx = radius * Math.sqrt(3);
  const dy = radius * 1.5;
  const rows = Math.ceil(REACH / dy);
  const columns = Math.ceil(REACH / dx) + 1;
  const cells: Point[][] = [];
  for (let row = -rows; row <= rows; row++) {
    for (let column = -columns; column <= columns; column++) {
      const cx = column * dx + (Math.abs(row) % 2) * (dx / 2);
      const corner = (k: number): Point => {
        const a = ((30 + 60 * k) * Math.PI) / 180;
        return [cx + Math.cos(a) * radius, row * dy + Math.sin(a) * radius];
      };
      const points: Point[] = [];
      for (let k = 0; k < 6; k++) {
        const [p, q] = [corner(k), corner(k + 1)];
        for (let s = 0; s < 8; s++) {
          const t = s / 8;
          // Aceeași undă văzută din cele două celule vecine, deci marginile se potrivesc
          const wave = 0.13 * Math.sin(2 * Math.PI * t);
          points.push(warp([p[0] + (q[0] - p[0]) * t + (q[1] - p[1]) * wave, p[1] + (q[1] - p[1]) * t - (q[0] - p[0]) * wave]));
        }
      }
      cells.push(points);
    }
  }
  return cells;
}

/** O stomată: două celule de pază care se arcuiesc când sunt pline de apă și lasă o gaură între ele. */
function stoma(cx: number, cy: number, size: number, angle: number, open: number, chlorophyll: number): Shape[] {
  const place = (x: number, y: number): Point => [
    cx + x * Math.cos(angle) - y * Math.sin(angle),
    cy + x * Math.sin(angle) + y * Math.cos(angle),
  ];
  const outer = size * (0.52 + 0.14 * open);
  const gap = size * (0.03 + 0.27 * open);
  const gapHeight = size * 0.64;
  const arc = Array.from({ length: 13 }, (_, i) => -Math.PI / 2 + (Math.PI * i) / 12);
  const { fill, stroke } = chloroplastColors(chlorophyll);
  const shapes: Shape[] = [
    { kind: "ellipse", cx, cy, rx: gap, ry: gapHeight, rot: (angle * 180) / Math.PI, fill: "#33402b" },
  ];
  for (const side of [-1, 1]) {
    const outside = arc.map((a) => place(side * Math.cos(a) * outer, Math.sin(a) * size));
    const inside = arc.map((a) => place(side * Math.cos(a) * gap, Math.sin(a) * gapHeight)).reverse();
    shapes.push({ kind: "poly", points: [...outside, ...inside], fill: "#cfe2ac", stroke: "#6f8a58", width: size * 0.06 });
    for (const y of [-0.45, 0, 0.45]) {
      const [x0, y0] = place(side * ((outer + gap) / 2) * Math.cos(y * 1.1), y * size);
      shapes.push({ kind: "ellipse", cx: x0, cy: y0, rx: size * 0.09, ry: size * 0.13, rot: (angle * 180) / Math.PI, fill, stroke, width: size * 0.02 });
    }
  }
  return shapes;
}

/** Stomatele, împrăștiate destul de regulat, ca pe frunza adevărată. */
function stomataSpots(r: () => number, mag: Magnification): Point[] {
  const [dx, dy, drift] = mag === 100 ? [46, 27, 6] : [130, 85, 10];
  const spots: Point[] = [];
  for (let row = -Math.ceil(REACH / dy); row <= Math.ceil(REACH / dy); row++) {
    for (let col = -Math.ceil(REACH / dx); col <= Math.ceil(REACH / dx); col++) {
      const x = -42 + col * dx + (Math.abs(row) % 2) * (dx / 2);
      spots.push([x + (r() - 0.5) * 2 * drift, -30 + row * dy + (r() - 0.5) * 2 * drift]);
    }
  }
  return spots;
}

/** Fața de dedesubt a frunzei, privită de jos. */
export function stomataSlide(plant: number, mag: Magnification, open: number, chlorophyll: number): Shape[] {
  const r = random(`stomata-${mag}-${plant}`);
  const [radius, size, width] = mag === 100 ? [21, 8.5, 0.9] : [72, 34, 2];
  return [
    ...puzzleCells(radius, r() * Math.PI).map((points): Shape => ({ kind: "poly", points, fill: EPIDERMIS, stroke: WALL, width })),
    ...stomataSpots(r, mag).flatMap(([x, y]) => stoma(x, y, size, (r() - 0.5) * 2.4, clamp01(open * (0.85 + 0.3 * r())), chlorophyll)),
  ];
}
