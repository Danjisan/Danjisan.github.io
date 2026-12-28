import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DirectionalLight, Matrix4, Vector3 } from "three";

export interface Area {
  min: Vector3;
  max: Vector3;
  /** La câte cadre se refac umbrele: se mișcă doar vântul, iar refăcute mereu costă cât desenul întreg */
  shadowEvery: number;
}

/** De unde vine lumina: mereu din același loc, oricât de repede trece timpul. */
const FROM = new Vector3(-2.2, 3.4, 1.6).normalize().multiplyScalar(5);
const view = new Matrix4();
const corner = new Vector3();
const ZERO = new Vector3();
const UP = new Vector3(0, 1, 0);

/** Strânge camera umbrelor pe o zonă: cu cât e mai mică, cu atât umbrele sunt mai clare. */
function cover(light: DirectionalLight, { min, max }: Area) {
  light.target.position.addVectors(min, max).multiplyScalar(0.5);
  light.position.copy(light.target.position).add(FROM);
  view.lookAt(FROM, ZERO, UP).setPosition(light.position).invert();
  const low = new Vector3(Infinity, Infinity, Infinity);
  const high = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) {
        corner.set(x, y, z).applyMatrix4(view);
        low.min(corner);
        high.max(corner);
      }
    }
  }
  const camera = light.shadow.camera;
  Object.assign(camera, { left: low.x, right: high.x, bottom: low.y, top: high.y, near: -high.z - 0.1, far: -low.z + 0.1 });
  camera.updateProjectionMatrix();
}

/** Lumina soarelui, constantă, cu umbre pe zona pe care o arată camera. */
export default function SunLight({ area }: { area: () => Area }) {
  const light = useMemo(() => {
    const l = new DirectionalLight("#fff3dc", 2.3);
    l.castShadow = true;
    l.shadow.mapSize.setScalar(2048);
    l.shadow.normalBias = 0.006;
    l.shadow.bias = -0.0004;
    l.shadow.autoUpdate = false;
    return l;
  }, []);
  const covered = useMemo<{ area: Area | null }>(() => ({ area: null }), []);
  const tick = useRef(0);
  useEffect(() => () => light.dispose(), [light]);
  useFrame(() => {
    const now = area();
    if (tick.current++ % now.shadowEvery === 0) light.shadow.needsUpdate = true;
    if (covered.area === now) return;
    light.shadow.needsUpdate = true;
    covered.area = now;
    cover(light, now);
  });
  return (
    <>
      <primitive object={light} />
      <primitive object={light.target} />
    </>
  );
}
