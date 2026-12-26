import { useCallback, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { Plane, Raycaster, Vector2, Vector3, type PerspectiveCamera } from "three";
import type { HandAt } from "./useHand";

/** Locul din scenă aflat sub deget, în planul ghiveciului (cel cu fața spre cameră). */
export function useHandPoint(): (at: HandAt) => Vector3 | null {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const canvas = useThree((s) => s.gl.domElement);
  const { ray, plane, normal, origin } = useMemo(
    () => ({ ray: new Raycaster(), plane: new Plane(), normal: new Vector3(), origin: new Vector3() }),
    [],
  );
  return useCallback(
    (a) => {
      const box = canvas.getBoundingClientRect();
      ray.setFromCamera(new Vector2(((a.x - box.left) / box.width) * 2 - 1, 1 - ((a.y - a.lift - box.top) / box.height) * 2), camera);
      plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(normal).negate(), origin);
      return ray.ray.intersectPlane(plane, new Vector3());
    },
    [camera, canvas, ray, plane, normal, origin],
  );
}

/** Până trece de buză, obiectul vine prin fața ghiveciului; deasupra lui intră peste pământ. */
export function depthAt(y: number, above = 0.004): number {
  const t = Math.min(1, Math.max(0, y / 0.03));
  return 0.09 + (above - 0.09) * t;
}
