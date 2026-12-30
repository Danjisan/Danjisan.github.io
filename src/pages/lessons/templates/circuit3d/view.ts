import { MathUtils, PerspectiveCamera, Plane, Ray, Vector2, Vector3, Raycaster } from "three";
import { BODIES, TERMINALS, TERMINAL_Y } from "./layout";

/** Camera probei: calcule fără React, folosite de scenă, de gesturi și de teste. */

/** Loc liber pentru textul de sus și butoanele de jos (px) */
export const INSET_TOP = 170;
export const INSET_BOTTOM = 110;
const INSET_SIDE = 16;

const FOV = 32;
const deg = MathUtils.degToRad;

/** Limitele, ca să nu se piardă masa. Înălțimea e unghiul față de masă: 90° = drept de sus. */
export const LIMITS = {
  azimuth: deg(75),
  minElevation: deg(40),
  maxElevation: deg(82),
  minZoom: 0.45,
  maxZoom: 1.12,
  target: { x: 1.5, minZ: -2.4, maxZ: 2.7 },
};

export interface View {
  azimuth: number;
  elevation: number;
  /** 1 = toată masa încape între text și butoane; mai mic = mai aproape */
  zoom: number;
  /** Punctul de pe masă din centrul zonei libere */
  x: number;
  z: number;
}

export const START_VIEW: View = { azimuth: 0, elevation: deg(55), zoom: 1, x: 0, z: 0.04 };

/** Până unde ajunge centrul vederii și cât de departe se poate depărta */
export interface Roam {
  x: number;
  minZ: number;
  maxZ: number;
  maxZoom: number;
  /** Cât de aproape se poate ajunge; lipsește = ca la masă */
  minZoom?: number;
}

/** Cât acoperă textul și butoanele, sus și jos (px) */
export interface Insets {
  top: number;
  bottom: number;
}

export interface Size {
  width: number;
  height: number;
  /** Lipsește = cât lasă liber probele 1–3 */
  insets?: Insets;
  /** Ce trebuie să încapă la zoom 1; lipsește = masa cu patru piese */
  fit?: readonly Vector3[];
  /** Cât se poate plimba și depărta camera; lipsește = cât la masa cu patru piese */
  roam?: Roam;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

/** Ce trebuie să se vadă mereu la zoom 1: capetele și colțurile pieselor. */
const FIT_POINTS: Vector3[] = [
  ...TERMINALS.map((t) => t.position),
  ...Object.values(BODIES).flatMap(({ min, max }) =>
    [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new Vector3(x, y, z)))),
  ),
];

function backDirection(view: View): Vector3 {
  const flat = Math.cos(view.elevation);
  return new Vector3(Math.sin(view.azimuth) * flat, Math.sin(view.elevation), Math.cos(view.azimuth) * flat);
}

const insetsOf = ({ insets }: Size): Insets => insets ?? { top: INSET_TOP, bottom: INSET_BOTTOM };

/** Distanța de la care toate piesele încap în zona liberă, din unghiul dat. */
export function fitDistance(seen: Pick<View, "azimuth" | "elevation">, size: Size): number {
  // Masa liberă e lungă: privită din lateral ar cere altă distanță și s-ar îndepărta singură când o răsucești.
  const view = size.fit ? { ...seen, azimuth: 0 } : seen;
  const back = backDirection({ ...START_VIEW, ...view });
  const right = new Vector3(Math.cos(view.azimuth), 0, -Math.sin(view.azimuth));
  const up = new Vector3().crossVectors(back, right);
  const focal = size.height / 2 / Math.tan(deg(FOV / 2));
  const halfWidth = Math.max(80, size.width / 2 - INSET_SIDE);
  const { top, bottom } = insetsOf(size);
  const halfHeight = Math.max(80, (size.height - top - bottom) / 2);
  const center = new Vector3(START_VIEW.x, TERMINAL_Y, START_VIEW.z);
  let distance = 0;
  for (const point of size.fit ?? FIT_POINTS) {
    const p = point.clone().sub(center);
    const spread = Math.max(Math.abs(p.dot(right)) / halfWidth, Math.abs(p.dot(up)) / halfHeight);
    distance = Math.max(distance, spread * focal + p.dot(back));
  }
  return distance;
}

export function applyView(camera: PerspectiveCamera, view: View, size: Size): void {
  const target = new Vector3(view.x, TERMINAL_Y, view.z);
  camera.fov = FOV;
  camera.aspect = size.width / size.height;
  const distance = fitDistance(view, size) * view.zoom;
  // Foarte aproape (harta, la nivel de oraș), planul din față nu trebuie să taie masa.
  camera.near = Math.min(0.5, distance * 0.2);
  camera.far = 120;
  // Centrul imaginii se mută în mijlocul zonei libere dintre text și butoane.
  const { top, bottom } = insetsOf(size);
  const shift = (top - bottom) / 2;
  camera.setViewOffset(size.width, size.height, 0, -shift, size.width, size.height);
  camera.position.copy(target).addScaledVector(backDirection(view), distance);
  camera.lookAt(target);
  camera.updateMatrixWorld();
}

export function toScreen(point: Vector3, camera: PerspectiveCamera, size: Size): ScreenPoint {
  const p = point.clone().project(camera);
  return { x: ((p.x + 1) / 2) * size.width, y: ((1 - p.y) / 2) * size.height };
}

const raycaster = new Raycaster();

export function rayAt(at: ScreenPoint, camera: PerspectiveCamera, size: Size): Ray {
  raycaster.setFromCamera(new Vector2((at.x / size.width) * 2 - 1, 1 - (at.y / size.height) * 2), camera);
  return raycaster.ray.clone();
}

/** Punctul de sub deget, la înălțimea dată deasupra mesei. */
export function onPlane(at: ScreenPoint, y: number, camera: PerspectiveCamera, size: Size): Vector3 | null {
  return rayAt(at, camera, size).intersectPlane(new Plane(new Vector3(0, 1, 0), -y), new Vector3());
}

const HOME_ROAM: Roam = { ...LIMITS.target, maxZoom: LIMITS.maxZoom, minZoom: LIMITS.minZoom };

export function clampView(view: View, target = HOME_ROAM): View {
  return {
    azimuth: MathUtils.clamp(view.azimuth, -LIMITS.azimuth, LIMITS.azimuth),
    elevation: MathUtils.clamp(view.elevation, LIMITS.minElevation, LIMITS.maxElevation),
    zoom: MathUtils.clamp(view.zoom, target.minZoom ?? LIMITS.minZoom, target.maxZoom),
    x: MathUtils.clamp(view.x, -target.x, target.x),
    z: MathUtils.clamp(view.z, target.minZ, target.maxZ),
  };
}

/** Rotirea cu un deget, cu aceeași viteză ca la OrbitControls (deci ca la fasole). */
export function rotateView(view: View, dx: number, dy: number, size: Size): View {
  const perPixel = (2 * Math.PI) / size.height;
  return clampView({ ...view, azimuth: view.azimuth - dx * perPixel, elevation: view.elevation + dy * perPixel }, size.roam);
}

const scratch = new PerspectiveCamera();

/** Apropiere și deplasare: locul de pe masă aflat sub `from` ajunge sub `to`. */
export function zoomView(view: View, from: ScreenPoint, to: ScreenPoint, factor: number, size: Size): View {
  const next = clampView({ ...view, zoom: view.zoom * factor }, size.roam);
  applyView(scratch, view, size);
  const before = onPlane(from, TERMINAL_Y, scratch, size);
  applyView(scratch, next, size);
  const after = onPlane(to, TERMINAL_Y, scratch, size);
  if (!before || !after) return next;
  return clampView({ ...next, x: next.x + before.x - after.x, z: next.z + before.z - after.z }, size.roam);
}

export function isSameView(a: View, b: View): boolean {
  return (Object.keys(b) as (keyof View)[]).every((k) => Math.abs(a[k] - b[k]) < 0.02);
}

export function mixView(from: View, to: View, t: number): View {
  const mix = (k: keyof View) => MathUtils.lerp(from[k], to[k], t);
  return { azimuth: mix("azimuth"), elevation: mix("elevation"), zoom: mix("zoom"), x: mix("x"), z: mix("z") };
}
