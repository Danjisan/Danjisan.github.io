import { MathUtils, type PerspectiveCamera, Vector3 } from "three";
import { COUNTIES, countyByCode } from "../../../content/romania/counties";
import type { School, Town } from "../../../content/romania/schools";
import { TERMINAL_Y } from "../../lessons/templates/circuit3d/layout";
import { fitDistance, onPlane, START_VIEW, toScreen, type Roam, type ScreenPoint, type Size, type View } from "../../lessons/templates/circuit3d/view";
import { inCounty } from "./influence";

/** Harta folosește camera din lecții, fără rotire. Fața de sus a hărții stă la înălțimea pe care o urmărește camera. */
export const MAP_TOP = TERMINAL_Y;

export const MAP_START: View = { ...START_VIEW, elevation: MathUtils.degToRad(76), z: 0 };
export const MAP_ROAM: Roam = { x: 4.6, minZ: -3.2, maxZ: 3.2, maxZoom: 1, minZoom: 0.004 };
export const MAP_INSETS = { top: 0, bottom: 0 };
/** Harta întreagă, cu tot cu locul unde ajunge lumina la ultimul nivel */
const LIGHT = 0.7;
export const MAP_FIT = COUNTIES.flatMap(({ outline }) =>
  outline.flatMap((x, i) => (i % 2 ? [] : [new Vector3(x, MAP_TOP, -outline[i + 1]), new Vector3(x, MAP_TOP + LIGHT, -outline[i + 1])])),
);

/** Se vede toată țara: harta stă pe loc, iar pagina se derulează peste ea */
export const isWhole = (view: View) => view.zoom > 0.97;

/** Cu cât ești mai aproape, cu atât harta se poate muta mai mult; la toată țara stă în mijloc. */
export function holdMap(view: View): View {
  const free = MathUtils.clamp((1 - view.zoom) * 1.6, 0, 1);
  return {
    ...view,
    x: MathUtils.clamp(view.x, -MAP_ROAM.x * free, MAP_ROAM.x * free),
    z: MathUtils.clamp(view.z, MAP_ROAM.minZ * free, MAP_ROAM.maxZ * free),
  };
}

/** Județul de sub deget */
export function countyAt(at: ScreenPoint, camera: PerspectiveCamera, size: Size): string | null {
  const p = onPlane(at, MAP_TOP, camera, size);
  return (p && COUNTIES.find((county) => inCounty(p.x, -p.z, county))?.code) ?? null;
}

/** Loc liber sus și jos când te apropii: acolo marginile hărții se topesc în fundal */
const CLOSE_INSETS = { top: 24, bottom: 24 };

/** Vederea din care încape dreptunghiul dat, puțin mai din lateral decât țara */
function closeView(left: number, right: number, bottom: number, top: number, size: Size): View {
  const [x, y] = [(left + right) / 2, (bottom + top) / 2];
  const view = { ...MAP_START, elevation: MathUtils.degToRad(64), x, z: -y };
  // `fitDistance` măsoară față de mijlocul mesei din lecții.
  const corners = [left, right].flatMap((a) => [bottom, top].map((b) => new Vector3(a - x, MAP_TOP, START_VIEW.z + y - b)));
  const zoom = fitDistance(view, { ...size, insets: CLOSE_INSETS, fit: corners }) / fitDistance(view, { ...size, insets: MAP_INSETS, fit: MAP_FIT });
  return { ...view, zoom: Math.max(MAP_ROAM.minZoom!, zoom) };
}

export function countyView(code: string, size: Size): View {
  const { outline } = countyByCode(code)!;
  const xs = outline.filter((_, i) => i % 2 === 0);
  const ys = outline.filter((_, i) => i % 2 === 1);
  const view = closeView(Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys), size);
  return { ...view, zoom: view.zoom * 1.06 };
}

export function townView({ x, y, radius }: Town, size: Size): View {
  const r = radius * 1.15;
  return closeView(x - r, x + r, y - r, y + r, size);
}

/** Unde se vede pe ecran un loc de pe hartă */
export const onMap = (x: number, y: number, camera: PerspectiveCamera, size: Size): ScreenPoint =>
  toScreen(new Vector3(x, MAP_TOP, -y), camera, size);

/** Școlile de sub deget, cea mai apropiată prima */
export function schoolsAt(at: ScreenPoint, schools: School[], reach: number, camera: PerspectiveCamera, size: Size): string[] {
  return schools
    .map(({ id, x, y }) => {
      const seen = onMap(x, y, camera, size);
      return { id, distance: Math.hypot(seen.x - at.x, seen.y - at.y) };
    })
    .filter(({ distance }) => distance <= reach)
    .sort((a, b) => a.distance - b.distance)
    .map(({ id }) => id);
}
