import { growTree, isShown, middleOf, SHAPES, ease, type ChapterNode, type Frame, type LessonNode, type Point, type Tree } from "./tree";
import type { Grade, SubjectId } from "../../../../content/curriculum";

/** Ce parte din copac e pe ecran și la ce lecție ești. Totul se calculează aici; componenta doar desenează. */

export interface Size {
  width: number;
  height: number;
}

/** Un punct din copac ajunge pe ecran la `x * k + cam.x` */
export interface Camera {
  x: number;
  y: number;
  k: number;
}

export interface MapView extends Camera {
  size: Size;
  /** Clasa aleasă pe slider */
  year: Grade;
  tree: Tree;
  /** Apropierea la care încape tot copacul */
  fit: number;
  /** Se vede tot: rămâne așa și când se schimbă ecranul */
  whole: boolean;
  /** Lecția aleasă cu degetul și cea din fișă (aleasă sau cea mai aproape de mijloc) */
  selected: string | null;
  current: string | null;
  /** Textul are două mărimi, nu crește treptat */
  large: boolean;
}

export const isPhone = (size: Size) => size.width < 600;
/** Apropierea maximă, cea la care se deschide o lecție și cea de la care apar fișa și textul mare */
const MAX_ZOOM = 4.5;
/** Pe telefon se deschide mai de departe, ca să se vadă și lecțiile vecine */
const lessonZoom = (size: Size) => (isPhone(size) ? 1.8 : 2.6);
export const cardZoom = (size: Size) => (isPhone(size) ? 1.65 : 2.4);
/** Sub pragul ăsta se văd doar materiile; peste `NAMES_ZOOM` apar și numele lecțiilor */
export const chaptersFrom = (fit: number) => Math.max(0.2, fit * 1.12);
export const NAMES_ZOOM = 1.1;

/** Aici stă lecția cu fișa deschisă. Pe telefon, la mijloc între titlul de sus și fișa de jos */
const eyeLine = (size: Size) => size.height * (isPhone(size) ? 0.34 : 0.5);
/** Aici stau capitolele și materiile, care n-au fișă */
const middleLine = (size: Size) => size.height * (isPhone(size) ? 0.42 : 0.5);

function fitWhole(tree: Tree, size: Size): Camera {
  const { width, height } = size;
  const phone = isPhone(size);
  const reach = tree.edge + (tree.front ? 10 : 60);
  const bottom = phone ? 130 : 84;
  if (!tree.front) {
    return { x: width / 2, y: (height - bottom + 90) / 2, k: Math.min(width, height - bottom - 60) / (2 * reach) };
  }
  const wide = tree.width * (0.72 + 0.28 * ease((tree.edge - 250) / 750)) + 60;
  const k = Math.min((width - (phone ? 84 : 210)) / wide, (height - bottom - 120) / (reach * tree.stretch + 30));
  const tall = reach * tree.stretch * k;
  return {
    x: width / 2 + (phone ? 24 : 0),
    y: 110 + (height - bottom - 120 + tall) / 2 + (phone ? 45 * (1 - (tree.years - 5) / 3) : 0),
    k,
  };
}

const toTree = (cam: Camera, x: number, y: number): Point => ({ x: (x - cam.x) / cam.k, y: (y - cam.y) / cam.k });
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Lecția din fișă: cea aleasă sau, de aproape, cea din mijlocul ecranului */
function pickCurrent(v: MapView): string | null {
  if (v.selected) return v.selected;
  if (v.k <= cardZoom(v.size)) return null;
  const eye = toTree(v, v.size.width / 2, eyeLine(v.size));
  let best: LessonNode | null = null;
  let distance = Infinity;
  for (const l of v.tree.lessons.values()) {
    const d = far(l, eye) * v.k;
    if (isShown(l, v.year) && d < distance) [best, distance] = [l, d];
  }
  // Rămâne la lecția de acum până când alta e clar mai aproape
  const now = v.current ? v.tree.lessons.get(v.current) : undefined;
  if (now && isShown(now, v.year) && far(now, eye) * v.k < distance + 24) best = now;
  return distance > 130 ? null : (best?.key ?? null);
}

type Patch = Partial<Camera & Pick<MapView, "size" | "year" | "whole" | "selected">> & { front?: boolean; years?: number };

/** Orice schimbare trece pe aici, ca fișa, mărimea textului și copacul să rămână la zi. */
export function changeView(v: MapView, patch: Patch): MapView {
  const size = patch.size ?? v.size;
  const frame: Frame = {
    front: patch.front ?? v.tree.front,
    years: patch.years ?? v.tree.years,
    stretch: isPhone(size) ? 2.1 : 1.45,
  };
  const same = frame.front === v.tree.front && frame.years === v.tree.years && frame.stretch === v.tree.stretch;
  const tree = same ? v.tree : growTree(frame);
  const whole = fitWhole(tree, size);
  const { front: _front, years: _years, ...rest } = patch;
  const next: MapView = { ...v, ...rest, size, tree, fit: whole.k };
  if (next.whole) Object.assign(next, whole);
  next.large = next.k > (v.large ? 2.1 : 2.4);
  next.current = pickCurrent(next);
  return next;
}

export function startView(size: Size, front: boolean, year: Grade): MapView {
  const tree = growTree({ front, years: year, stretch: isPhone(size) ? 2.1 : 1.45 });
  return changeView(
    { size, year, tree, x: 0, y: 0, k: 1, fit: 1, whole: true, selected: null, current: null, large: false },
    {},
  );
}

/** Schimbă apropierea, cu punctul de sub deget pe loc */
export function zoomAt(v: MapView, x: number, y: number, factor: number): Patch {
  const k = Math.min(MAX_ZOOM, Math.max(v.fit * 0.8, v.k * factor));
  return { x: x - ((x - v.x) * k) / v.k, y: y - ((y - v.y) * k) / v.k, k, whole: false, selected: null };
}

const centerOn = (size: Size, p: Point, k: number, line = middleLine): Camera => ({ x: size.width / 2 - p.x * k, y: line(size) - p.y * k, k });

/** Numele stă firesc în continuarea rămurelei; pe ramurile culcate, deasupra sau dedesubt */
export type Side = "l" | "r" | "t" | "b";
export function sidesOf(tree: Tree, l: LessonNode): Side[] {
  const h: Side = l.x >= l.joint.x ? "r" : "l";
  const v: Side = l.y > l.joint.y ? "b" : "t";
  const other: Side = h === "r" ? "l" : "r";
  const flat = !tree.front && Math.abs(Math.cos((l.chapter.angle * Math.PI) / 180)) > 0.75;
  return flat ? [v, h, other] : [h, v, other];
}

/** Camera pe o lecție; pe telefon stă puțin în partea opusă numelui, ca numele să încapă */
export function lessonCamera(v: MapView, l: LessonNode): Camera {
  const k = lessonZoom(v.size);
  const side = sidesOf(v.tree, l)[0];
  const lean = !isPhone(v.size) ? 0 : side === "r" ? 14 : side === "l" ? -14 : 0;
  return centerOn(v.size, { x: l.x + lean / k, y: l.y }, k, eyeLine);
}

export const chapterCamera = (v: MapView, c: ChapterNode): Camera =>
  centerOn(v.size, middleOf(v.tree, c), v.tree.front && isPhone(v.size) ? 1.5 : 1.75);

/** Toate capitolele materiei, până la clasa aleasă */
export function subjectCamera(v: MapView, id: SubjectId): Camera {
  const nodes = [...v.tree.chapters.values()].filter((c) => c.subject.id === id && isShown(c, v.year));
  const xs = nodes.map((c) => c.x);
  const ys = nodes.map((c) => c.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min((v.size.width - 110) / (x1 - x0 + 40), (v.size.height - 330) / (y1 - y0 + 40), 1.3);
  return centerOn(v.size, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, Math.max(chaptersFrom(v.fit) * 1.27, k));
}

export type Target = { lesson: LessonNode } | { chapter: ChapterNode } | { subject: SubjectId };

/** Ce ai atins, dacă nu era un nume: ce e mai aproape, după cât de departe ești */
export function targetAt(v: MapView, x: number, y: number): Target | null {
  const at = toTree(v, x, y);
  const nearest = <T>(items: T[], distance: (item: T) => number) =>
    items.map((item) => ({ item, d: distance(item) * v.k })).sort((a, b) => a.d - b.d)[0];
  if (v.k < chaptersFrom(v.fit)) {
    const ids = (Object.keys(SHAPES) as SubjectId[]).filter((id) => SHAPES[id].from <= v.year);
    return { subject: nearest(ids, (id) => far(v.tree.nameAt(id), at)).item };
  }
  if (v.k >= 1) {
    const lesson = nearest([...v.tree.lessons.values()].filter((l) => isShown(l, v.year)), (l) => far(l, at));
    if (lesson.d < 60) return { lesson: lesson.item };
  }
  const chapter = nearest([...v.tree.chapters.values()].filter((c) => isShown(c, v.year)), (c) =>
    Math.min(far(c, at), far(middleOf(v.tree, c), at)),
  );
  return chapter.d < 130 ? { chapter: chapter.item } : null;
}

/** Drumul lin dintre două camere: punctul din mijloc și apropierea ajung deodată */
export function between(a: Camera, b: Camera, size: Size, t: number): Camera {
  const u = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
  const k = a.k * (b.k / a.k) ** u;
  const mid = { x: size.width / 2, y: size.height / 2 };
  const from = toTree(a, mid.x, mid.y);
  const to = toTree(b, mid.x, mid.y);
  const share = Math.abs(b.k - a.k) < 0.01 ? u : Math.min(1, Math.max(0, (((k - a.k) / (b.k - a.k)) * b.k) / k));
  return { x: mid.x - (from.x + (to.x - from.x) * share) * k, y: mid.y - (from.y + (to.y - from.y) * share) * k, k };
}
