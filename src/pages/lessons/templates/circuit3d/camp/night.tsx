import { useEffect, useMemo, useRef, type Ref } from "react";
import { invalidate, useFrame, useThree } from "@react-three/fiber";
import { BufferGeometry, Float32BufferAttribute, MathUtils, Vector3, type PerspectiveCamera, type PointsMaterial } from "three";
import type { Insets } from "../view";

/** Noaptea din tabără: cerul, luna și brazii, aceleași la fiecare lecție. */

export const NIGHT = "#101c38";

export interface Frame {
  /** Cât trebuie să se vadă, în jurul punctului privit */
  width: number;
  height: number;
  look: Vector3;
  fov: number;
  /** Cât de sus stă camera, față de cât de departe e */
  rise: number;
}

/** Camera pentru o scenă privită dintr-un singur loc: tot ce cere `frame` încape în zona liberă. */
export function FrameRig({ insets: target, frame, onFrame }: { insets: Insets; frame: Frame; onFrame?: () => void }) {
  const now = useRef<Insets | null>(null);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  useEffect(() => invalidate(), [target]);
  useFrame(({ size }, dt) => {
    // Când textul crește, scena se mută lin, nu sare. Prima măsurătoare se aplică direct.
    const from = now.current ?? target;
    const k = 1 - Math.exp(-9 * Math.min(dt, 0.05));
    const next = { top: MathUtils.lerp(from.top, target.top, k), bottom: MathUtils.lerp(from.bottom, target.bottom, k) };
    const near = Math.abs(next.top - target.top) + Math.abs(next.bottom - target.bottom) < 0.5;
    const { top, bottom } = near ? target : next;
    if (target.top > 0) now.current = { top, bottom };
    if (!near) invalidate();
    const focal = size.height / 2 / Math.tan(MathUtils.degToRad(frame.fov / 2));
    const room = Math.max(120, size.height - top - bottom);
    const distance = focal * Math.max(frame.width / size.width, frame.height / room);
    camera.fov = frame.fov;
    camera.aspect = size.width / size.height;
    camera.near = 0.5;
    camera.far = 200;
    camera.setViewOffset(size.width, size.height, 0, (bottom - top) / 2, size.width, size.height);
    camera.position.copy(frame.look).add(new Vector3(0, frame.rise, 1).normalize().multiplyScalar(distance));
    camera.lookAt(frame.look);
    camera.updateMatrixWorld();
    onFrame?.();
  }, -2);
  return null;
}

/** Numere mereu la fel, ca cerul și copacii să nu sară la fiecare deschidere */
export function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export function Stars({ material, width = 90, base = 2, height = 42 }: {
  material?: Ref<PointsMaterial>;
  /** Bucata de cer pe care se împart; mai mică = mai dese */
  width?: number;
  base?: number;
  height?: number;
}) {
  const geometry = useMemo(() => {
    const random = seeded(11);
    const points: number[] = [];
    for (let i = 0; i < 260; i++) {
      const x = (random() - 0.5) * width;
      // Un număr sărit: altfel stelele vecine se înșiră pe linii
      random();
      points.push(x, base + random() ** 1.3 * height, -46);
    }
    return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
  }, [width, base, height]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <points geometry={geometry}>
      <pointsMaterial ref={material} color="#e9eeff" size={2.2} sizeAttenuation={false} transparent opacity={0.85} fog={false} />
    </points>
  );
}

export function Pine({ at, size }: { at: [number, number, number]; size: number }) {
  return (
    <group position={at} scale={size}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.09, 0.13, 0.6, 7]} />
        <meshStandardMaterial color="#3b2c22" roughness={1} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 1 + i * 0.62, 0]}>
          <coneGeometry args={[0.85 - i * 0.22, 1.25, 9]} />
          <meshStandardMaterial color="#1f4a3c" roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  );
}

export function Moon({ at }: { at: [number, number, number] }) {
  return (
    <mesh position={at}>
      <circleGeometry args={[1.25, 40]} />
      <meshBasicMaterial color="#f4efd8" fog={false} />
    </mesh>
  );
}
