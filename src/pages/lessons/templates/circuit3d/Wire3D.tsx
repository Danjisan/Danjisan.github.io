import { memo, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshBasicMaterial, Object3D, Quaternion, Vector3, type Curve, type InstancedMesh } from "three";
import { electronSpeedPxPerS } from "../circuit/logic/electronFlow";
import { useSwitched, prefersReducedMotion } from "./calm";
import type { ClipPose, WireShape } from "./wires";

const RADIUS = 0.058;
const SPACING = 0.2;
const FORWARD = new Vector3(0, 0, 1);

/** Un cablu: izolație pe jumătate transparentă, cu electronii înăuntru. `current` > 0 = de la început spre sfârșit. */
export const Cable = memo(function Cable({ curve, color, current = 0, danger = false, selected = false }: {
  curve: Curve<Vector3>;
  color: string;
  current?: number;
  danger?: boolean;
  selected?: boolean;
}) {
  return (
    <group>
      {selected && (
        <mesh renderOrder={1}>
          <tubeGeometry args={[curve, 32, RADIUS * 2, 8]} />
          <meshBasicMaterial color="#fff3b0" transparent opacity={0.55} depthWrite={false} />
        </mesh>
      )}
      <mesh castShadow renderOrder={3}>
        <tubeGeometry args={[curve, 32, RADIUS, 8]} />
        <meshStandardMaterial color={color} roughness={0.45} transparent opacity={0.68} depthWrite={false} />
      </mesh>
      <Electrons curve={curve} current={current} danger={danger} />
    </group>
  );
});

/** Electronii de pe un drum; `scale` = mărimea lor față de cei din fire. */
export function Electrons({ curve, current, danger, scale = 1 }: { curve: Curve<Vector3>; current: number; danger: boolean; scale?: number }) {
  const mesh = useRef<InstancedMesh>(null);
  const size = useRef(0);
  const offset = useRef(0);
  /** Curentul rămas vizibil cât se sting electronii */
  const shown = useRef(0);
  const path = useMemo(() => ({ points: curve.getSpacedPoints(60), length: curve.getLength() }), [curve]);
  const count = Math.max(2, Math.round(path.length / SPACING));
  const still = useMemo(prefersReducedMotion, []);
  const dummy = useMemo(() => new Object3D(), []);
  const material = useMemo(() => new MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.9 }), []);
  const on = Math.abs(current) > 0;

  useSwitched(on ? 1 : 0, (value) => {
    size.current = value;
  }, 0);

  useFrame(({ invalidate }, dt) => {
    if (!mesh.current) return;
    if (on) shown.current = current;
    mesh.current.visible = size.current > 0;
    if (size.current === 0) return;
    material.color.set(danger ? "#fb923c" : "#8fe0ff");
    // Electronii merg invers față de sensul convențional al curentului.
    const speed = still ? 0 : -Math.sign(shown.current) * (electronSpeedPxPerS(shown.current) / 100);
    offset.current = (offset.current + speed * Math.min(dt, 0.05) + path.length) % path.length;
    for (let i = 0; i < count; i++) {
      const at = (((i / count) * path.length + offset.current) % path.length) / path.length * 60;
      const k = Math.min(59, Math.floor(at));
      dummy.position.lerpVectors(path.points[k], path.points[k + 1], at - k);
      dummy.scale.setScalar(size.current * scale);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    if (!still) invalidate();
  });

  return (
    <instancedMesh key={count} ref={mesh} args={[undefined, undefined, count]} material={material} frustumCulled={false} renderOrder={4} visible={false}>
      <sphereGeometry args={[0.042, 8, 6]} />
    </instancedMesh>
  );
}

/** Clește crocodil: două fălci de metal și un mâner de plastic. */
function Clip({ pose, color, active }: { pose: ClipPose; color: string; active: boolean }) {
  const { tip, tail } = pose;
  const { rotation, length } = useMemo(() => {
    const along = tail.clone().sub(tip);
    return { rotation: new Quaternion().setFromUnitVectors(FORWARD, along.clone().normalize()), length: along.length() };
  }, [tip, tail]);
  return (
    <group position={tip} quaternion={rotation} scale={active ? 1.15 : 1}>
      {[1, -1].map((side) => (
        <mesh key={side} position={[0, side * 0.045, length * 0.17]} rotation={[side * 0.2, 0, 0]} castShadow>
          <boxGeometry args={[0.12, 0.035, length * 0.5]} />
          <meshStandardMaterial color="#d5dae0" metalness={0.55} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 0, length * 0.68]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.12, length * 0.6, 12]} />
        <meshStandardMaterial color={active ? "#ffd45c" : color} roughness={0.55} />
      </mesh>
    </group>
  );
}

const GRAY = "#7d8794";
const CLIP_GRAY = "#59616e";

/** Fir între piese: gri dacă nu i se cere altă culoare, cu câte un clește la fiecare capăt. */
export default memo(function Wire3D({ shape, current, danger, selected, held, color = GRAY, clipColor = CLIP_GRAY }: {
  shape: WireShape;
  current: number;
  danger: boolean;
  selected: boolean;
  /** Capătul ținut în mână */
  held?: "from" | "to";
  color?: string;
  clipColor?: string;
}) {
  return (
    <group>
      <Cable curve={shape.curve} color={color} current={current} danger={danger} selected={selected} />
      <Clip pose={shape.from} color={clipColor} active={held === "from"} />
      <Clip pose={shape.to} color={clipColor} active={held === "to"} />
    </group>
  );
});
