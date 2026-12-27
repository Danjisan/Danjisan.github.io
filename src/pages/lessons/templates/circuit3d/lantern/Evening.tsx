import { useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { Object3D, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial, type SpotLight } from "three";
import { useCalm, useSwitched } from "../calm";
import { LED_COLORS, type Beam } from "../pieces/ledMaterials";
import { HEAD_FRONT, LANTERN_FRAME } from "./lanternLayout";

/** Răsplata: se face seară, iar lanterna luminează peretele. Fără con de lumină în aer, doar ce atinge ea. */

const WALL_Z = -5.6;

export default function Evening({ dark, level: light, beam = LED_COLORS.red.beam }: { dark: boolean; beam?: Beam; /** Cât luminează lanterna, 0…1 */ level: number }) {
  const wall = useRef<Mesh>(null);
  const spot = useRef<SpotLight>(null);
  const glow = useRef<Mesh>(null);
  const target = useMemo(() => new Object3D(), []);
  const invalidate = useThree((s) => s.invalidate);

  useCalm(dark ? 1 : 0, (level) => {
    if (!wall.current) return;
    wall.current.visible = level > 0;
    (wall.current.material as MeshStandardMaterial).opacity = level;
  });
  useSwitched(light, (level) => {
    if (spot.current) spot.current.intensity = 17 * level * level;
    if (glow.current) {
      glow.current.visible = level > 0;
      (glow.current.material as MeshBasicMaterial).opacity = level;
    }
    invalidate();
  });

  return (
    <>
      <mesh ref={wall} position={[0, 10, WALL_Z]} visible={false} receiveShadow>
        <planeGeometry args={[60, 20]} />
        <meshStandardMaterial color="#d9cdb8" roughness={0.9} transparent opacity={0} />
      </mesh>
      <group position={LANTERN_FRAME.position} quaternion={LANTERN_FRAME.turn}>
        <primitive object={target} position={[0, 0, WALL_Z]} />
        <spotLight ref={spot} position={[0, 0, HEAD_FRONT + 0.1]} target={target} color={beam.light} intensity={0} angle={0.5} penumbra={0.55} distance={14} decay={1.6} />
        <mesh ref={glow} position={[0, 0, HEAD_FRONT - 0.03]} rotation={[0, Math.PI, 0]} visible={false}>
          <circleGeometry args={[0.6, 32]} />
          <meshBasicMaterial color={beam.glass} transparent opacity={0} toneMapped={false} />
        </mesh>
      </group>
    </>
  );
}
