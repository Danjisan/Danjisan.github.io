import { useEffect, useMemo, useRef, type RefObject } from "react";
import { invalidate, useFrame, useThree } from "@react-three/fiber";
import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, MathUtils, SRGBColorSpace, Shape, ShapeGeometry, Vector3,
  type MeshStandardMaterial, type PerspectiveCamera, type PointLight,
} from "three";
import { useCalm } from "../calm";
import { LanternBody } from "../lantern/Lantern3D";
import { HEAD_FRONT } from "../lantern/lanternLayout";
import type { Insets } from "../view";

/**
 * Tabăra de la finalul lecțiilor: e noapte, iar ce ai reparat rămâne aprins.
 * Deocamdată e aprins doar cortul lui Andrei; celelalte lumini vin odată cu lecțiile lor.
 */

const NIGHT = "#101c38";
const GROUND = "#2c5a4c";
const LED_RED = "#ff4a30";

const TENT = { half: 1.15, height: 1.6, depth: 2.3 };
const DOOR = { half: 0.42, height: 1.1 };
/** Cât trebuie să se vadă: lățimea și înălțimea scenei, în jurul punctului privit */
const FRAME = { width: 4.5, height: 4.6, look: new Vector3(0, 1.25, 0) };
const FOV = 30;

function CampRig({ insets }: { insets: Insets }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  useEffect(() => invalidate(), [insets]);
  useFrame(({ size }) => {
    const { top, bottom } = insets;
    const focal = size.height / 2 / Math.tan(MathUtils.degToRad(FOV / 2));
    const room = Math.max(120, size.height - top - bottom);
    const distance = focal * Math.max(FRAME.width / size.width, FRAME.height / room);
    camera.fov = FOV;
    camera.aspect = size.width / size.height;
    camera.near = 0.5;
    camera.far = 200;
    camera.setViewOffset(size.width, size.height, 0, (bottom - top) / 2, size.width, size.height);
    camera.position.copy(FRAME.look).add(new Vector3(0, 0.16, 1).normalize().multiplyScalar(distance));
    camera.lookAt(FRAME.look);
    camera.updateMatrixWorld();
  }, -2);
  return null;
}

/** Numere mereu la fel, ca cerul și copacii să nu sară la fiecare deschidere */
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function Stars() {
  const geometry = useMemo(() => {
    const random = seeded(11);
    const points: number[] = [];
    for (let i = 0; i < 260; i++) points.push((random() - 0.5) * 90, 2 + random() ** 1.3 * 42, -46);
    return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <points geometry={geometry}>
      <pointsMaterial color="#e9eeff" size={2.2} sizeAttenuation={false} transparent opacity={0.85} fog={false} />
    </points>
  );
}

/** Lumina de dinăuntru, văzută prin pânză: tare jos, la mijloc, și tot mai slabă spre margini. */
function glowTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 82, 4, 64, 82, 84);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.45, "#a8a8a8");
  gradient.addColorStop(1, "#4a4a4a");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** O pantă a cortului, puțin lăsată la mijloc, ca pânza întinsă pe funii */
function slopeGeometry(side: 1 | -1): BufferGeometry {
  const n = 8;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    for (let k = 0; k <= n; k++) {
      const u = i / n;
      const down = k / n;
      const sag = Math.sin(Math.PI * u) * 0.07;
      const curve = Math.sin(Math.PI * down) * 0.06;
      position.push(side * (TENT.half * down - curve), TENT.height * (1 - down) - sag * (1 - down) - curve, TENT.depth * (0.5 - u));
      uv.push(u, 1 - down);
      if (i < n && k < n) {
        const a = i * (n + 1) + k;
        index.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function gableGeometry(door: boolean): ShapeGeometry {
  const { half, height } = TENT;
  const shape = new Shape();
  shape.moveTo(-half, 0);
  if (door) {
    shape.lineTo(-DOOR.half, 0);
    shape.lineTo(0, DOOR.height);
    shape.lineTo(DOOR.half, 0);
  }
  shape.lineTo(half, 0);
  shape.lineTo(0, height);
  const geometry = new ShapeGeometry(shape);
  const position = geometry.getAttribute("position");
  const uv = Array.from({ length: position.count }, (_, i) => [position.getX(i) / (half * 2) + 0.5, position.getY(i) / height]).flat();
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return geometry;
}

function Tent({ at, turn, color, light }: { at: [number, number, number]; turn: number; color: string; light?: RefObject<PointLight | null> }) {
  const parts = useMemo(() => [slopeGeometry(1), slopeGeometry(-1), gableGeometry(true), gableGeometry(false)], []);
  const glow = useMemo(glowTexture, []);
  useEffect(() => () => {
    parts.forEach((g) => g.dispose());
    glow.dispose();
  }, [parts, glow]);
  const cloth = useRef<(MeshStandardMaterial | null)[]>([]);
  const lit = Boolean(light);
  useCalm(lit ? 1 : 0, (level) => {
    for (const material of cloth.current) if (material) material.emissiveIntensity = 1.15 * level;
    if (light?.current) light.current.intensity = 9 * level;
  }, 0);
  const emissive = useMemo(() => new Color(color).lerp(new Color(LED_RED), 0.55), [color]);
  return (
    <group position={at} rotation={[0, turn, 0]}>
      {parts.map((geometry, i) => (
        <mesh key={i} geometry={geometry} position={[0, 0, i === 2 ? TENT.depth / 2 : i === 3 ? -TENT.depth / 2 : 0]}>
          <meshStandardMaterial
            ref={(material) => {
              cloth.current[i] = material;
            }}
            color={color}
            emissive={emissive}
            emissiveMap={glow}
            emissiveIntensity={0}
            roughness={0.9}
            side={DoubleSide}
          />
        </mesh>
      ))}
      {[1, -1].map((side) => (
        <mesh key={side} position={[0, TENT.height / 2, (side * TENT.depth) / 2]}>
          <cylinderGeometry args={[0.025, 0.025, TENT.height + 0.1, 8]} />
          <meshStandardMaterial color="#c9b28a" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function Pine({ at, size }: { at: [number, number, number]; size: number }) {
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

const PINES: { at: [number, number, number]; size: number }[] = (() => {
  const random = seeded(5);
  return Array.from({ length: 16 }, (_, i) => {
    const x = -11 + (i / 15) * 22 + (random() - 0.5) * 0.9;
    return { at: [x, 0, -6 - random() * 4], size: 0.75 + random() * 0.55 };
  });
})();

export default function Camp({ insets }: { insets: Insets }) {
  const lantern = useRef<PointLight>(null);
  return (
    <>
      <color attach="background" args={[NIGHT]} />
      <fog attach="fog" args={[NIGHT, 14, 46]} />
      <CampRig insets={insets} />
      <hemisphereLight args={["#9db4ea", "#2f4a48", 2]} />
      <directionalLight position={[4, 6, 2]} color="#c3d0f5" intensity={1.5} />
      <Stars />
      <mesh position={[5.4, 3.5, -44]}>
        <circleGeometry args={[1.25, 40]} />
        <meshBasicMaterial color="#f4efd8" fog={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[60, 48]} />
        <meshStandardMaterial color={GROUND} roughness={1} />
      </mesh>
      {PINES.map((p) => <Pine key={p.at[0]} {...p} />)}

      <Tent at={[-0.35, 0, 0.2]} turn={0.42} color="#d9822b" light={lantern} />
      <Tent at={[1.75, 0, -2.4]} turn={-0.35} color="#4f7f9a" />
      <Tent at={[-2.3, 0, -2.9]} turn={0.3} color="#6d8f4e" />

      {/* Lanterna stă pe un buștean, la intrare, cu lumina spre cort */}
      <group position={[0.75, 0, 1.75]}>
        <mesh position={[0, 0.13, 0]} rotation={[0, 0.5, Math.PI / 2]}>
          <cylinderGeometry args={[0.14, 0.15, 0.85, 14]} />
          <meshStandardMaterial color="#5b4231" roughness={1} />
        </mesh>
        <group position={[0, 0.36, 0]} rotation={[0, 0.62, 0]} scale={0.16}>
          <LanternBody />
          <mesh position={[0, 0, HEAD_FRONT - 0.03]} rotation={[0, Math.PI, 0]}>
            <circleGeometry args={[0.62, 24]} />
            <meshBasicMaterial color="#ff8a6a" toneMapped={false} />
          </mesh>
        </group>
      </group>
      <pointLight ref={lantern} position={[0.1, 0.55, 1.1]} color={LED_RED} intensity={0} distance={9} decay={1.7} />
    </>
  );
}
