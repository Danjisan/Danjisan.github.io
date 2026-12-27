import { clamp01 } from "../engine/curves";
import { mix } from "../lab/labModels";
import { REACH, band, blob, hexCells, random, rod, type Magnification, type Point, type Shape } from "./draw";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ROOT_WALL = "#b7a67c";
const SICK_WALL = "#7c6040";
const NUCLEUS = "#8f7bb0";
const WATER = "#9fd0ee";

const MAX_HAIRS = 64;
/** Celulele prinse în diviziune, din cele vreo 20 care se văd la ×400 */
const MAX_DIVIDING = 9;

/** Perișorii cresc doar pe o rădăcină sănătoasă; în pământ înecat sau foarte uscat rămân puțini. */
export function rootHairs(vigor: number): number {
  return Math.round(MAX_HAIRS * clamp01((vigor - 0.15) / 0.75));
}

export function dividingCells(vigor: number): number {
  return Math.round(MAX_DIVIDING * clamp01((vigor - 0.1) / 0.8));
}

/** 0 = sănătoasă, 1 = brună, sufocată sau uscată */
const sickness = (vigor: number) => clamp01((0.45 - vigor) / 0.35);

/** Vârful rădăcinii, tăiat pe lung: scufia jos, celule mici care se divid, apoi celule tot mai lungi și perișori. */
function rootTip(plant: number, vigor: number, moisture: number): Shape[] {
  const r = random(`root-100-${plant}`);
  const shapes: Shape[] = [];
  const sick = sickness(vigor);
  const wall = mix(ROOT_WALL, SICK_WALL, sick);
  const halfWidth = (y: number) => (y < 28 ? 31 : 31 * Math.sqrt(Math.max(0, 1 - ((y - 28) / 46) ** 2)));

  // Firele de pământ, îmbrăcate în apă
  const wet = clamp01((moisture - 0.12) / 0.6);
  if (moisture > 0.78) {
    shapes.push(band(-REACH, REACH, "#c4e2f3"));
  }
  const grains: Point[] = [];
  // Patru coloane de fiecare parte a rădăcinii, apoi pământul de sub vârf
  for (let k = 0; k < 192; k++) {
    grains.push([(k % 2 === 0 ? -1 : 1) * (62 + 46 * (Math.floor(k / 2) % 4) + r() * 36), -REACH + (k / 192) * 2 * REACH + r() * 10]);
  }
  for (let k = 0; k < 18; k++) {
    grains.push([((k % 3) - 1) * 40 + (r() - 0.5) * 16, 120 + Math.floor(k / 3) * 22 + r() * 10]);
  }
  for (const [k, [cx, cy]] of grains.entries()) {
    const size = 8 + r() * 9;
    const film = 4.5 * wet;
    if (wet > 0.1) {
      shapes.push({ kind: "poly", points: blob(random(`soil-${k}-${plant}`), cx, cy, size + film, size * 0.85 + film, 0.12), fill: WATER });
    }
    shapes.push({
      kind: "poly",
      points: blob(random(`soil-${k}-${plant}`), cx, cy, size, size * 0.85, 0.12),
      fill: mix("#9a7a58", "#6b4e37", wet),
      stroke: "#54402d",
      width: 0.6,
    });
  }

  const hairs = rootHairs(vigor);
  for (let k = 0; k < MAX_HAIRS; k++) {
    const side = k % 2 === 0 ? -1 : 1;
    const y = -237 + Math.floor(k / 2) * 7.4 + r() * 3;
    // Cei de lângă vârf abia au pornit
    const length = (14 + 34 * clamp01((8 - y) / 60)) * (0.8 + 0.4 * r());
    const bend = (r() - 0.5) * 16;
    if ((k * 7) % MAX_HAIRS >= hairs) continue;
    const points = [0, 0.35, 0.7, 1].map((t): Point => [side * (30 + length * t), y + bend * t * t]);
    shapes.push({ kind: "line", points, stroke: wall, width: 3.4 });
    shapes.push({ kind: "line", points, stroke: mix("#fbf6e4", "#cdb58c", sick), width: 2.2 });
  }

  const columns = 8;
  for (let y = -REACH; y < 66; ) {
    const next = Math.min(70, y + lerp(24, 6, clamp01((y + 90) / 120)));
    const young = clamp01((y + 15) / 40);
    const fill = mix(mix("#fbf5e2", "#e9def0", young), "#b39168", sick * 0.8);
    const nucleus = lerp(1.3, 1.9, young) * clamp01(halfWidth((y + next) / 2) / 22);
    for (let c = 0; c < columns; c++) {
      const at = (column: number, yy: number): Point => [((2 * column) / columns - 1) * halfWidth(yy) + (r() - 0.5) * 0.8, yy];
      const points = [at(c, y), at(c + 1, y), at(c + 1, next), at(c, next)];
      shapes.push({ kind: "poly", points, fill, stroke: wall, width: 0.7 });
      if (nucleus < 0.7) continue;
      const cx = points.reduce((sum, p) => sum + p[0], 0) / 4;
      shapes.push({ kind: "ellipse", cx, cy: (y + next) / 2, rx: nucleus, ry: nucleus, rot: 0, fill: NUCLEUS });
    }
    y = next;
  }
  for (let k = 0; k < 26; k++) {
    const a = Math.PI * (0.1 + (0.8 * (k % 13)) / 12);
    const d = k < 13 ? 1 : 1.17;
    shapes.push({
      kind: "ellipse",
      cx: Math.cos(a) * 33 * d,
      cy: 40 + Math.sin(a) * 42 * d,
      rx: 6.4,
      ry: 4,
      rot: (a * 180) / Math.PI + 90,
      fill: mix("#f3e7c4", "#a88a62", sick),
      stroke: wall,
      width: 0.7,
    });
  }
  return shapes;
}

/** Cromozomii și nucleele unei celule care se împarte, în trei momente. */
function division(r: () => number, cx: number, cy: number, phase: number): Shape[] {
  const dark = "#4b3277";
  if (phase === 0) {
    return [-3, -2, -1, 0, 1, 2, 3].map((k) =>
      rod(cx + k * 2.6, cy + (r() - 0.5) * 2, 5.5, Math.PI / 2 + (r() - 0.5) * 0.7, dark, 1.9),
    );
  }
  if (phase === 1) {
    return [-1, 1].flatMap((up) =>
      [-2, -1, 0, 1, 2].map((k) => rod(cx + k * 2.9, cy + up * (7 - Math.abs(k)), 5, Math.PI / 2 + k * 0.28 * up, dark, 1.9)),
    );
  }
  return [
    ...[-1, 1].map((up): Shape => ({ kind: "ellipse", cx, cy: cy + up * 9, rx: 6.4, ry: 4, rot: 0, fill: "#8a70b2", stroke: dark, width: 0.9 })),
    { kind: "line", points: [[cx - 14, cy], [cx + 14, cy]], stroke: "#a794b8", width: 1.4 },
  ];
}

/** Zona de creștere, de aproape: unele celule tocmai se împart în două. */
function rootDivision(plant: number, vigor: number): Shape[] {
  const r = random(`root-400-${plant}`);
  const shapes: Shape[] = [];
  const sick = sickness(vigor);
  const dividing = dividingCells(vigor);
  const size = 34;
  // Alte celule prinse în diviziune la fiecare plantă
  let seen = Math.floor(r() * 21);
  for (let row = -7; row <= 7; row++) {
    for (let col = -7; col <= 7; col++) {
      const cx = col * size + (row % 2) * 6;
      const cy = row * size;
      const j = () => (r() - 0.5) * 3;
      const h = size / 2;
      const points: Point[] = [[cx - h + j(), cy - h + j()], [cx + h + j(), cy - h + j()], [cx + h + j(), cy + h + j()], [cx - h + j(), cy + h + j()]];
      shapes.push({ kind: "poly", points, fill: mix("#f0e8f3", "#c2a583", sick), stroke: mix("#a794b8", SICK_WALL, sick), width: 1.6 });
      const order = (seen++ * 5) % 21;
      if (order < dividing) {
        shapes.push(...division(r, cx, cy, order % 3));
      } else {
        shapes.push({ kind: "ellipse", cx, cy, rx: 8.4, ry: 8, rot: 0, fill: "#cbbbdd", stroke: NUCLEUS, width: 1 });
        shapes.push({ kind: "ellipse", cx: cx + 2, cy: cy - 1.5, rx: 2.4, ry: 2.4, rot: 0, fill: "#6f5a96" });
      }
    }
  }
  return shapes;
}

export function rootSlide(plant: number, mag: Magnification, vigor: number, moisture: number): Shape[] {
  return mag === 100 ? rootTip(plant, vigor, moisture) : rootDivision(plant, vigor);
}

const NODULE_IDLE = "#eadfb8";
const BACTERIA = "#8d3f45";

/** Cât din mijlocul nodozității e ocupat de celule cu bacterii. */
export function infectedShare(nodulation: number): number {
  return clamp01(0.1 + 0.85 * nodulation);
}

/** Nodozitatea tăiată la mijloc: coaja la margine, iar înăuntru celulele cu bacterii, roz când lucrează bine. */
export function noduleSlide(plant: number, mag: Magnification, nodulation: number): Shape[] {
  const r = random(`nodule-${mag}-${plant}`);
  const shapes: Shape[] = [];
  const share = infectedShare(nodulation);
  const working = clamp01((nodulation - 0.15) / 0.6);
  const pink = mix("#dccf9c", "#ea9a94", working);
  if (mag === 400) {
    for (const cell of hexCells(r, 38)) {
      const infected = r() < share;
      shapes.push({ kind: "poly", points: cell.points, fill: infected ? pink : NODULE_IDLE, stroke: "#b07a5c", width: 2 });
      for (let k = 0; k < 30; k++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * 28;
        const turn = r() * Math.PI;
        const [x, y] = [cell.cx + Math.cos(a) * d, cell.cy + Math.sin(a) * d];
        if (infected) shapes.push(rod(x, y, 7, turn, BACTERIA, 2.6));
        else if (k < 4) shapes.push({ kind: "ellipse", cx: x, cy: y, rx: 4, ry: 3.2, rot: 0, fill: "#fbf6e2", stroke: "#b9a878", width: 0.8 });
      }
    }
    return shapes;
  }
  shapes.push({ kind: "poly", points: blob(r, 0, 0, 90, 86, 0.012, 60), fill: "#d9bd8a", stroke: "#a58450", width: 1.6 });
  for (const [ring, n, shift] of [[82, 34, 0.5], [73, 30, 0]]) {
    for (let k = 0; k < n; k++) {
      const a = (2 * Math.PI * (k + shift)) / n;
      shapes.push({
        kind: "ellipse",
        cx: Math.cos(a) * ring,
        cy: Math.sin(a) * ring * 0.96,
        rx: 7.2,
        ry: 4,
        rot: (a * 180) / Math.PI + 90,
        fill: "#f0dfb6",
        stroke: "#b5965f",
        width: 0.7,
      });
    }
  }
  for (const cell of hexCells(r, 7.4)) {
    const infected = r() < share;
    if (Math.hypot(cell.cx, cell.cy) > 62) continue;
    shapes.push({
      kind: "poly",
      points: cell.points,
      fill: infected ? pink : NODULE_IDLE,
      stroke: infected ? mix("#b3a26c", "#b5615f", working) : "#b9a878",
      width: 0.7,
    });
    for (let k = 0; k < (infected ? 4 : 0); k++) {
      shapes.push(rod(cell.cx + (r() - 0.5) * 7, cell.cy + (r() - 0.5) * 7, 1.6, r() * Math.PI, BACTERIA, 0.6));
    }
  }
  return shapes;
}
