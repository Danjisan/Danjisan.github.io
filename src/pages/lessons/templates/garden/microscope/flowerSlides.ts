import { clamp01 } from "../engine/curves";
import { mix } from "../lab/labModels";
import { REACH, band, box, random, type Magnification, type Point, type Shape } from "./draw";

/** Din câte grăunțe se numără cele încolțite; pe tot stigmatul sunt mai multe */
const GRAINS = 9;
const TUBE = "#d9a441";
const TUBE_EDGE = "#a97a1f";

/** Câte grăunțe de polen au încolțit pe stigmat, din cele nouă care se văd. */
export function sproutedPollen(quality: number): number {
  return Math.round(GRAINS * clamp01((quality - 0.05) / 0.8));
}

/** Câte ovule fecundate, din cele trei care se văd. */
export function fertilisedOvules(quality: number): number {
  return Math.round(3 * clamp01(quality * 1.1));
}

function grain(x: number, y: number, size: number, alive: boolean): Shape[] {
  if (!alive) {
    return [{ kind: "ellipse", cx: x, cy: y, rx: size * 0.62, ry: size * 0.86, rot: 20, fill: "#c9b88c", stroke: "#94855f", width: size * 0.12 }];
  }
  return [
    { kind: "ellipse", cx: x, cy: y, rx: size, ry: size * 0.94, rot: 20, fill: "#f3c552", stroke: TUBE_EDGE, width: size * 0.12 },
    ...[-1, 0, 1].map(
      (k): Shape => ({
        kind: "ellipse",
        cx: x + k * size * 0.48,
        cy: y - size * 0.1 + Math.abs(k) * size * 0.3,
        rx: size * 0.13,
        ry: size * 0.2,
        rot: k * 20,
        fill: "#c08d28",
      }),
    ),
  ];
}

/** Polenul pe stigmat: grăunțele bune scot un tub care coboară spre ovar. */
function pollenOnStigma(plant: number, quality: number): Shape[] {
  const r = random(`pollen-400-${plant}`);
  const shapes: Shape[] = [];
  const surface = (x: number) => 7 * Math.sin(x / 30);
  for (let row = 8; row >= 0; row--) {
    for (let x = -REACH + (row % 2) * 9; x < REACH; x += 18) {
      const top = 28 + row * 26 + surface(x);
      shapes.push({ kind: "poly", points: box(r, x + 1, top, 16, 26, 1), fill: "#e4efc6", stroke: "#93ad6d", width: 1.2 });
      if (row === 0) shapes.push({ kind: "ellipse", cx: x + 9, cy: top, rx: 8.6, ry: 9, rot: 0, fill: "#eef6d6", stroke: "#93ad6d", width: 1.2 });
    }
  }
  const alive = sproutedPollen(quality);
  const first = Math.floor(r() * GRAINS);
  for (let k = 0; k < 25; k++) {
    const x = -240 + k * 20 + (r() - 0.5) * 7;
    const y = 8 + surface(x) - (k % 3 === 1 ? 22 : 0) - r() * 4;
    const length = 45 + r() * 50;
    const lean = (r() - 0.5) * 26;
    const good = (k * 4 + first) % GRAINS < alive;
    if (good) {
      const points = [0, 0.25, 0.5, 0.75, 1].map((t): Point => [x + lean * t + 4 * Math.sin(t * 7 + k) * t, y + 6 + length * t]);
      shapes.push({ kind: "line", points, stroke: TUBE_EDGE, width: 5.4 }, { kind: "line", points, stroke: TUBE, width: 3.6 });
    }
    shapes.push(...grain(x, y, 10.5, good));
  }
  return shapes;
}

/** Ovarul tăiat pe lung: viitoarea păstaie, cu ovulele prinse de peretele de sus. */
function ovary(plant: number, quality: number): Shape[] {
  const r = random(`ovary-100-${plant}`);
  const shapes: Shape[] = [band(-46, 46, "#fbfaf0")];
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      for (let x = -REACH + (row % 2) * 6; x < REACH; x += 12) {
        const y = side < 0 ? -46 - (row + 1) * 9 : 46 + row * 9;
        shapes.push({ kind: "poly", points: box(r, x + 0.6, y + 0.6, 10.8, 7.8, 0.6), fill: row === 4 ? "#eef5dc" : "#d5e7ae", stroke: "#92ae6a", width: 0.8 });
      }
    }
  }
  const fertilised = fertilisedOvules(quality);
  const first = Math.floor(r() * 3);
  [-248, -186, -124, -62, 0, 62, 124, 186, 248].forEach((place, k) => {
    const x = place + (r() - 0.5) * 14;
    const good = (k + first) % 3 < fertilised;
    const size = (good ? 1 : 0.78) * (0.93 + 0.12 * r());
    const [edge, inner] = good ? ["#7f9f4d", "#9dbb69"] : ["#b0ab82", "#c4bf98"];
    const layer = (rx: number, ry: number, fill: string, stroke: string, width: number): Shape => ({
      kind: "ellipse", cx: x, cy: 2, rx: rx * size, ry: ry * size, rot: 12, fill, stroke, width,
    });
    shapes.push({ kind: "line", points: [[x - 8, -46], [x - 5, -34], [x - 2, -20]], stroke: "#a9c37c", width: 6 });
    shapes.push(layer(25, 27, good ? "#cfe59b" : "#e5e3c4", edge, 1.4), layer(19, 21, "none", inner, 1), layer(10, 13, good ? "#f4f8dc" : "#efeeda", inner, 0.9));
    if (!good) return;
    // Tubul de polen vine pe lângă perete și intră în ovul
    shapes.push({ kind: "line", points: [[-REACH - 60, -43 + k], [x - 34, -41 + k], [x - 27, -14], [x - 20, 10], [x - 8, 12]], stroke: TUBE, width: 1.8 });
    shapes.push({ kind: "ellipse", cx: x - 4, cy: 10, rx: 3.6, ry: 3.6, rot: 0, fill: mix("#6f9a3a", "#4d7c2a", quality) });
  });
  return shapes;
}

export function flowerSlide(plant: number, mag: Magnification, quality: number): Shape[] {
  return mag === 100 ? ovary(plant, quality) : pollenOnStigma(plant, quality);
}
