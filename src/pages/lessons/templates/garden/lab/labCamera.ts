import { Vector3, type Box3, type Intersection, type Material, type Mesh, type Object3D, type PerspectiveCamera } from "three";
import type { PlantState } from "../engine/types";
import { EMERGED_STAGE } from "../engine/step";
import { SEED_DEPTH } from "./labModels";

/** Calculele camerei din laborator, fără React: zoom spre un punct, limitele țintei și zonele de privit de aproape. */

/** Cât de aproape poate veni camera de ce privește (m): la 5 cm, o frunză de ~4 cm umple cadrul. */
export const MIN_DISTANCE = 0.05;
export const MAX_DISTANCE = 3;
/** Sub atâția pixeli e o atingere, nu o tragere. */
export const TAP_SLOP_PX = 6;

export interface CameraFrame {
  center: Vector3;
  halfWidth: number;
  halfHeight: number;
  /** Cât se mai trage camera în spate, peste ce cere cadrul (m) */
  margin: number;
  /** Păstrează unghiul din care privește elevul și nu se depărtează dacă e deja mai aproape */
  keepAngle?: boolean;
}

/** Cât din imagine e acoperit de interfață, sus și jos (px). */
export interface ScreenInsets {
  top: number;
  bottom: number;
}

/** Cel mai puțin loc pe care îl lăsăm ghivecelor, oricât ar acoperi interfața (parte din înălțime). */
const MIN_FREE = 0.25;

/**
 * Cadrul încape în partea rămasă liberă: `free` = ce parte din înălțime e liberă,
 * `shift` = cu câți pixeli urcă centrul imaginii ca să ajungă la mijlocul ei.
 */
export function freeArea(height: number, { top, bottom }: ScreenInsets): { free: number; shift: number } {
  return {
    free: Math.min(1, Math.max(MIN_FREE, (height - top - bottom) / Math.max(1, height))),
    shift: (bottom - top) / 2,
  };
}

/** Poziție pe ecran, în coordonate normalizate (-1..1, y în sus). */
export interface ScreenPoint {
  x: number;
  y: number;
}

/**
 * Mută camera și ținta fără să schimbe direcția privirii: punctul din planul țintei aflat sub `from`
 * ajunge sub `to`, iar distanța se înmulțește cu `factor`. Acoperă rotița (from = to) și gestul cu două degete.
 */
export function zoomPan(
  camera: PerspectiveCamera,
  target: Vector3,
  from: ScreenPoint,
  to: ScreenPoint,
  factor: number,
): void {
  const back = camera.position.clone().sub(target);
  const distance = back.length();
  const next = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, distance * factor));
  const tan = Math.tan((camera.fov * Math.PI) / 360);
  const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  target
    .addScaledVector(right, (from.x * distance - to.x * next) * tan * camera.aspect)
    .addScaledVector(up, (from.y * distance - to.y * next) * tan);
  camera.position.copy(target).addScaledVector(back, next / distance);
}

/** Ține ținta în jurul ghivecelor; camera se mută cu aceeași diferență, ca imaginea să nu se rotească. */
export function keepTargetInside(camera: PerspectiveCamera, target: Vector3, bounds: Box3): void {
  const before = target.clone();
  bounds.clampPoint(target, target);
  camera.position.add(target).sub(before);
}

/** Primul obiect opac; prin sticlă, apă și raza de lumină se vede, deci se poate și ținti. */
export function firstOpaque(hits: Intersection[]): Intersection | undefined {
  return hits.find((hit) => {
    const material = (hit.object as Mesh).material as Material | Material[] | undefined;
    return material !== undefined && !(Array.isArray(material) ? material[0] : material).transparent;
  });
}

/** Numele grupului din scenă care ține ghiveciul cu planta, fără recuzita din jur. */
export const SPECIMEN = "specimen";

export function isSpecimen(object: Object3D): boolean {
  for (let o: Object3D | null = object; o; o = o.parent) if (o.name === SPECIMEN) return true;
  return false;
}

export type PlantRegion = "leaves" | "stem" | "roots";

export interface RegionFrame {
  region: PlantRegion;
  label: string;
  /** Lipsește cât timp partea aceea nu a apărut încă */
  view?: { y: number; half: number };
}

/** Zonele de privit de aproape, din înălțimea de acum a plantei (coordonatele ghiveciului, solul la y = 0). */
export function regionFrames(plant: PlantState): RegionFrame[] {
  const height = plant.stage >= EMERGED_STAGE ? plant.heightCm / 100 : 0;
  return [
    {
      region: "leaves",
      label: "Frunze",
      view: height > 0 ? { y: height * 0.8, half: Math.max(0.04, height * 0.28) } : undefined,
    },
    {
      region: "stem",
      label: "Tulpină",
      view: height > 0 ? { y: height * 0.35, half: Math.max(0.03, height * 0.3) } : undefined,
    },
    plant.germination < 1
      ? { region: "roots", label: "Sămânță", view: { y: -SEED_DEPTH, half: 0.03 } }
      : { region: "roots", label: "Rădăcini", view: { y: -0.075, half: 0.085 } },
  ];
}
