import { describe, expect, it } from "vitest";
import { Box3, PerspectiveCamera, Vector3 } from "three";
import { MIN_DISTANCE, freeArea, keepTargetInside, zoomPan } from "../labCamera";

function setup() {
  const camera = new PerspectiveCamera(35, 1.5, 0.005, 20);
  const target = new Vector3(0, 0.1, 0);
  camera.position.set(0.3, 0.3, 1);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return { camera, target };
}

/** Punctul din planul țintei aflat sub (x, y) pe ecran. */
function underScreen(camera: PerspectiveCamera, target: Vector3, x: number, y: number): Vector3 {
  camera.updateMatrixWorld();
  const forward = camera.getWorldDirection(new Vector3());
  const ray = new Vector3(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
  const depth = target.clone().sub(camera.position).dot(forward);
  return camera.position.clone().addScaledVector(ray, depth / ray.dot(forward));
}

describe("zoomPan", () => {
  it("ține sub cursor punctul spre care se apropie", () => {
    const { camera, target } = setup();
    const before = underScreen(camera, target, 0.5, -0.4);
    zoomPan(camera, target, { x: 0.5, y: -0.4 }, { x: 0.5, y: -0.4 }, 0.3);
    expect(underScreen(camera, target, 0.5, -0.4).distanceTo(before)).toBeLessThan(1e-5);
  });

  it("la două degete, punctul ciupit urmează degetele", () => {
    const { camera, target } = setup();
    const before = underScreen(camera, target, 0.2, 0.1);
    zoomPan(camera, target, { x: 0.2, y: 0.1 }, { x: -0.3, y: 0.4 }, 0.6);
    expect(underScreen(camera, target, -0.3, 0.4).distanceTo(before)).toBeLessThan(1e-5);
  });

  it("se oprește la distanța minimă și nu rotește privirea", () => {
    const { camera, target } = setup();
    const direction = target.clone().sub(camera.position).normalize();
    zoomPan(camera, target, { x: 0, y: 0 }, { x: 0, y: 0 }, 0.0001);
    expect(camera.position.distanceTo(target)).toBeCloseTo(MIN_DISTANCE, 6);
    expect(target.clone().sub(camera.position).normalize().distanceTo(direction)).toBeLessThan(1e-6);
  });
});

describe("keepTargetInside", () => {
  it("aduce ținta înapoi și mută camera la fel", () => {
    const { camera, target } = setup();
    const offset = camera.position.clone().sub(target);
    target.x += 5;
    camera.position.x += 5;
    keepTargetInside(camera, target, new Box3(new Vector3(-0.4, -0.16, -0.1), new Vector3(0.4, 0.5, 0.1)));
    expect(target.x).toBeCloseTo(0.4);
    expect(camera.position.clone().sub(target).distanceTo(offset)).toBeLessThan(1e-6);
  });
});

describe("freeArea", () => {
  it("mută centrul spre mijlocul părții libere", () => {
    expect(freeArea(800, { top: 100, bottom: 300 })).toEqual({ free: 0.5, shift: 100 });
    expect(freeArea(800, { top: 0, bottom: 0 })).toEqual({ free: 1, shift: 0 });
  });

  it("lasă mereu loc ghivecelor, chiar dacă interfața acoperă tot", () => {
    expect(freeArea(300, { top: 200, bottom: 200 }).free).toBeGreaterThan(0);
  });
});
