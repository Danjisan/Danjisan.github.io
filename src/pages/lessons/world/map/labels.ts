import { GRADE_LABELS, type SubjectId } from "../../../../content/curriculum";
import { chaptersFrom, isPhone, NAMES_ZOOM, sidesOf, type MapView, type Side, type Target } from "./mapView";
import type { Statuses } from "./statuses";
import { AXIS, bridgeDots, bridgeShapes } from "./TreeDrawing";
import { GRADES, isShown, polar, SHAPES, YEAR_SIZE, YEAR_START, type Point, type Tree } from "./tree";

/** Numele de pe hartă. Apar după apropiere, fără să se calce între ele și fără să acopere puncte. */

export type Box = [left: number, top: number, right: number, bottom: number];

export interface Label {
  key: string;
  /** Linia de bază a primului rând, pe ecran */
  x: number;
  y: number;
  lines: string[];
  size: number;
  anchor: "start" | "middle" | "end";
  weight: number;
  opacity: number;
  color?: string;
  box: Box;
  /** Unde te duce dacă îl atingi */
  target?: Target;
}

const DIM = "#c4ab66";
const GOLD = "#fbbf24";
const LINE = 1.15;

const overlap = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const toBox = (b: Box, [x, y]: readonly [number, number, ...unknown[]]) =>
  Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3]));

function wrap(text: string, max: number): string[] {
  const lines = [""];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last && `${last} ${word}`.length > max) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines;
}

/** Un capitol și o lecție din el pot avea același nume, deci și aceeași cheie: „Inerția” */
const chapterLabel = (key: string) => `capitol/${key}`;

/** Lățimea reală a unui rând, la mărimea 1 */
let pen: CanvasRenderingContext2D | null | undefined;
const widths = new Map<string, number>();
function widthOf(text: string, weight: number): number {
  const key = weight + text;
  let width = widths.get(key);
  if (width === undefined) {
    if (pen === undefined) pen = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
    if (pen) pen.font = `${weight} 100px ${getComputedStyle(document.documentElement).fontFamily}`;
    width = pen ? pen.measureText(text).width / 100 : text.length * 0.55;
    widths.set(key, width);
  }
  return width;
}
const widest = (lines: string[], weight: number) => Math.max(...lines.map((l) => widthOf(l, weight)));

export interface Obstacles {
  /** Fișa lecției; lipsește când e închisă */
  card: Box | null;
  /** Butoanele de pe ecran */
  controls: Box[];
}

/** Cât de mare e punctul unei lecții pe ecran */
export const dotRadius = (v: MapView, statuses: Statuses, key: string) => (statuses.get(key) === "done" ? 19 : 12.5) * v.k;

interface Style {
  size: number;
  weight?: number;
  opacity?: number;
  color?: string;
  target?: Target;
}

export function placeLabels(v: MapView, statuses: Statuses, obstacles: Obstacles): Label[] {
  const { tree, k, year, size: screen } = v;
  const { width: W, height: H } = screen;
  const phone = isPhone(screen);
  const toX = (x: number) => x * k + v.x;
  const toY = (y: number) => y * k + v.y;
  const labels: Label[] = [];
  const taken: Box[] = [];

  /** Pune numele unde i se spune, dacă are loc; cu `force`, oricum. */
  const put = (key: string, x: number, y: number, text: string, style: Style, { max = 18, anchor = "middle" as Label["anchor"], force = false } = {}) => {
    if (x < -80 || x > W + 80 || y < -30 || y > H + 30) return;
    const { size, weight = 400, opacity = 1, color, target } = style;
    const lines = wrap(text, max);
    const width = widest(lines, weight) * size;
    const left = anchor === "start" ? x : anchor === "end" ? x - width : x - width / 2;
    const box: Box = [left - 3, y - size, left + width + 3, y - size + lines.length * size * LINE + 2];
    if (!force && taken.some((t) => overlap(t, box))) return;
    taken.push(box);
    labels.push({ key, x, y, lines, size, anchor, weight, opacity, color, box, target });
  };

  const from = chaptersFrom(v.fit);
  const grades = GRADES.filter((g) => g <= year);
  const ids = Object.keys(SHAPES) as SubjectId[];

  if (!tree.front) {
    for (const g of grades) {
      const p = polar(AXIS, YEAR_START[g] + YEAR_SIZE / 2);
      put(`year${g}`, toX(p.x), toY(p.y) + 5, GRADE_LABELS[g], { size: phone ? 13 : 15, weight: 700 }, { force: true });
    }
  }
  if (k < from * 1.25) {
    const opacity = Math.min(1, Math.max(0, (from * 1.25 - k) / (from * 0.25)));
    for (const id of ids.filter((s) => SHAPES[s].from <= year)) {
      const p = tree.nameAt(id);
      put(id, toX(p.x), toY(p.y), nameOf(tree, id), { size: phone ? 25 : 36, weight: 800, opacity, target: { subject: id } }, { force: true });
    }
  }
  // Materiile care încă nu au început: numele, foarte stins, la capătul firului
  for (const id of ids.filter((s) => SHAPES[s].from > year)) {
    const { angle, across, color } = SHAPES[id];
    const p = tree.at(angle, tree.tip(id), across);
    put(id, toX(p.x), toY(p.y) - 9 * k - 20, nameOf(tree, id), { size: 13, weight: 600, color, opacity: 0.45 }, { force: true });
    put(`${id}-from`, toX(p.x), toY(p.y) - 9 * k - 6, `din ${GRADE_LABELS[SHAPES[id].from]}`, { size: 12, color: DIM, opacity: 0.45 }, { force: true });
  }

  const shown = [...tree.chapters.values()].filter((c) => isShown(c, year));
  const upward = (angle: number) => !tree.front && Math.sin((angle * Math.PI) / 180) > 0.3;

  if (k > NAMES_ZOOM) {
    placeNear();
  } else if (k >= from) {
    const size = phone ? 13 : 15;
    const max = k < 1 ? 12 : 18;
    for (const c of shown) {
      const title = c.chapter.title;
      const dy = upward(c.angle) ? -14 * k - 7 - (wrap(title, max).length - 1) * size * LINE : 14 * k + 15;
      put(chapterLabel(c.key), toX(c.x), toY(c.y + (c.low && k < 1 ? 36 / k : 0)) + dy, title, { size, weight: 700, color: SHAPES[c.subject.id].color, target: { chapter: c } }, { max });
    }
    if (k > 0.55) {
      for (const b of bridgeShapes(tree).filter((s) => s.grade <= year)) {
        const near = tree.front ? 1 : 1.06 / 1.12;
        put(b.idea, toX(b.bend.x * near), toY(b.bend.y * near), b.idea, { size: 13, color: GOLD }, { max: 20 });
      }
    }
  }
  if (tree.front) placeYears();
  return labels;

  /** De aproape, fiecare nume își caută loc: întâi unde stă firesc, apoi în celelalte părți ale punctului. */
  function placeNear() {
    const big = v.large ? 1.45 : 1;
    const max = v.large && phone ? 15 : 20;
    const current = v.current ? tree.lessons.get(v.current) : undefined;
    const near = (x: number, y: number) => x > -260 && x < W + 260 && y > -200 && y < H + 200;
    const radius = (key: string) => dotRadius(v, statuses, key) + (key === current?.key ? 6 : 0);

    /** Ce nu se acoperă deloc: punctele; și ce e bine să nu se acopere: liniile */
    const spots: [number, number, number, string][] = [];
    for (const l of tree.lessons.values()) if (isShown(l, year)) spots.push([toX(l.x), toY(l.y), radius(l.key), l.key]);
    for (const c of shown) spots.push([toX(c.x), toY(c.y), 13 * k, chapterLabel(c.key)]);
    const hard = spots.filter(([x, y]) => near(x, y));
    const soft: [number, number, number][] = [];
    const addSoft = (p: Point, r: number) => near(toX(p.x), toY(p.y)) && soft.push([toX(p.x), toY(p.y), r * k]);
    for (const b of bridgeShapes(tree)) if (b.grade <= year) for (const p of bridgeDots(b)) addSoft(p, 2.3);
    for (const c of shown) {
      const end = tree.at(c.angle, c.end, c.across);
      for (let i = 1; i < 14; i++) addSoft({ x: c.x + ((end.x - c.x) * i) / 14, y: c.y + ((end.y - c.y) * i) / 14 }, 3);
    }
    const { card, controls } = obstacles;
    const covers = current ? [...controls, ...(card ? [card] : [])] : [];
    /** Linia de la lecție la fișa ei */
    const lead: Box | null =
      current && card && toX(current.x) > card[0] + 26 && toX(current.x) < card[2] - 26 && toY(current.y) < card[1]
        ? [toX(current.x) - 5, toY(current.y), toX(current.x) + 5, card[1]]
        : null;

    const place = (key: string, p: Point, r: number, text: string, style: Style, widthMax: number, sides: Side[]) => {
      const [x, y] = [toX(p.x), toY(p.y)];
      if (!near(x, y)) return;
      const mine = key === current?.key;
      const weight = style.weight ?? 400;
      let best: { side: Side; cx: number; cy: number; w: number; h: number; max: number; box: Box } | null = null;
      let cost = Infinity;
      for (const m of mine ? [widthMax, 11, 20] : [widthMax, 12]) {
        for (const [i, side] of sides.entries()) {
          const lines = wrap(text, m);
          const w = widest(lines, weight) * style.size;
          const h = lines.length * style.size * LINE;
          const cx = side === "r" ? x + r + 8 + w / 2 : side === "l" ? x - r - 8 - w / 2 : x;
          const cy = side === "t" ? y - r - 5 - h / 2 : side === "b" ? y + r + 5 + h / 2 : y;
          const box: Box = [cx - w / 2 - 2, cy - h / 2, cx + w / 2 + 2, cy + h / 2];
          if (!mine && taken.some((t) => overlap(box, t))) continue;
          let price = i * 2 + (m === widthMax ? 0 : 1);
          for (const s of hard) if (s[3] !== key && toBox(box, s) < s[2] + 1) price += 100;
          for (const s of soft) if (toBox(box, s) < s[2] + 1) price += 1.5;
          if (lead && overlap(box, lead)) price += 100;
          if (mine) {
            for (const c of covers) if (overlap(box, c)) price += 60;
            if (box[0] < 4 || box[2] > W - 4) price += 40;
          }
          if (price < cost) [best, cost] = [{ side, cx, cy, w, h, max: m, box }, price];
        }
      }
      if (!best || (cost >= 100 && !mine)) return;
      let { cx, w, h } = best;
      const { side, cy, box, max: lineMax } = best;
      let { size } = style;
      // Un nume ales foarte lung se micșorează puțin, cât să încapă
      const out = mine ? Math.max(0, 6 - box[0], box[2] - W + 6) : 0;
      if (out > 0 && out < w * 0.3) {
        const scale = (w - out) / w;
        cx += side === "r" ? -out / 2 : side === "l" ? out / 2 : 0;
        size *= scale;
        w *= scale;
        h *= scale;
      }
      put(key, cx + (side === "r" ? -w / 2 : side === "l" ? w / 2 : 0), cy - h / 2 + size * 0.9, text, { ...style, size }, {
        max: lineMax, anchor: side === "r" ? "start" : side === "l" ? "end" : "middle", force: true,
      });
    };

    if (current) {
      place(current.key, current, radius(current.key), current.lesson.title, { size: 14 * big, weight: 700, color: GOLD, target: { lesson: current } }, max, [...sidesOf(tree, current), "b"]);
    }
    for (const c of shown) {
      place(chapterLabel(c.key), c, 13 * k, c.chapter.title, { size: 17 * big, weight: 700, color: SHAPES[c.subject.id].color, target: { chapter: c } }, 18, upward(c.angle) ? ["t", "b", "r", "l"] : ["b", "t", "r", "l"]);
    }
    const usable = (key: string) => statuses.get(key) === "ready" || statuses.get(key) === "done";
    const ordered = [...tree.lessons.values()].sort((a, b) => Number(usable(b.key)) - Number(usable(a.key)));
    for (const l of ordered) {
      const status = statuses.get(l.key);
      if (!isShown(l, year) || l === current || (k <= 1.4 && status === "later")) continue;
      const opacity = current ? 0.6 : usable(l.key) ? 1 : 0.75;
      place(l.key, l, radius(l.key), l.lesson.title, { size: 14 * big, weight: status === "done" ? 700 : 400, opacity, target: { lesson: l } }, max, [...sidesOf(tree, l), l.y > l.joint.y ? "t" : "b"]);
    }
  }

  /** Din lateral, clasele stau pe marginea stângă, cât au loc */
  function placeYears() {
    for (const g of grades) {
      const y = -(YEAR_START[g] + YEAR_SIZE / 2) * tree.stretch * k + v.y;
      const box: Box = [8, y - 15, 64, y + 5];
      const busy =
        k > NAMES_ZOOM &&
        (taken.some((t) => overlap(box, t)) ||
          [...tree.lessons.values()].some((l) => isShown(l, year) && toBox(box, [toX(l.x), toY(l.y)]) < (statuses.get(l.key) === "done" ? 20 : 14) * k));
      if (y > 70 && y < H - 90 && !busy) {
        labels.push({ key: `year${g}`, x: 12, y, lines: [GRADE_LABELS[g]], size: 14, anchor: "start", weight: 700, opacity: 1, color: DIM, box });
      }
    }
  }
}

function nameOf(tree: Tree, id: SubjectId): string {
  for (const c of tree.chapters.values()) if (c.subject.id === id) return c.subject.title;
  return id;
}
