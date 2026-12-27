import { useEffect, useMemo, useRef, type RefObject } from "react";
import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, SRGBColorSpace, Shape, ShapeGeometry, Vector3,
  type MeshStandardMaterial, type PointLight,
} from "three";
import Bike3D from "../bike/Bike3D";
import { useCalm } from "../calm";
import { LanternBody } from "../lantern/Lantern3D";
import type { Beam } from "../pieces/ledMaterials";
import { Teddy } from "../own/Creatures";
import { HEAD_FRONT } from "../lantern/lanternLayout";
import type { Insets } from "../view";
import { FrameRig, Moon, NIGHT, Pine, Stars, seeded, type Frame } from "./night";

/**
 * Tabăra de la finalul lecțiilor: e noapte, iar ce ai reparat rămâne aprins.
 * Fiecare lecție adaugă lumina ei.
 */

const GROUND = "#2c5a4c";
const LED_RED = "#ff4a30";
const LAMP = "#ffbe5c";

export type CampLight = "andrei" | "ana" | "mihai" | "radu";
/** Lanterna lui Radu are altă culoare decât a lui Andrei */
export const RADU_PAINT = "#a8483c";

const TENT = { half: 1.15, height: 1.6, depth: 2.3 };
const DOOR = { half: 0.42, height: 1.1 };
const FRAME: Frame = { width: 4.5, height: 4.6, look: new Vector3(0, 1.25, 0), fov: 30, rise: 0.16 };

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

function Tent({ at, turn, color, glow: glowColor = LED_RED, light, level: bright = 1 }: {
  at: [number, number, number];
  turn: number;
  color: string;
  glow?: string;
  /** Lumina de la intrare; lipsește = cortul e în întuneric */
  light?: RefObject<PointLight | null>;
  /** Cât de tare luminează, 0…1 */
  level?: number;
}) {
  const parts = useMemo(() => [slopeGeometry(1), slopeGeometry(-1), gableGeometry(true), gableGeometry(false)], []);
  const glow = useMemo(glowTexture, []);
  useEffect(() => () => {
    parts.forEach((g) => g.dispose());
    glow.dispose();
  }, [parts, glow]);
  const cloth = useRef<(MeshStandardMaterial | null)[]>([]);
  const lit = Boolean(light);
  useCalm(lit ? bright : 0, (level) => {
    for (const material of cloth.current) if (material) material.emissiveIntensity = 1.15 * level;
    if (light?.current) light.current.intensity = 9 * level;
  }, 0);
  const emissive = useMemo(() => new Color(color).lerp(new Color(glowColor), 0.55), [color, glowColor]);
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

const PINES: { at: [number, number, number]; size: number }[] = (() => {
  const random = seeded(5);
  return Array.from({ length: 16 }, (_, i) => {
    const x = -11 + (i / 15) * 22 + (random() - 0.5) * 0.9;
    return { at: [x, 0, -6 - random() * 4], size: 0.75 + random() * 0.55 };
  });
})();

export default function Camp({ insets, lit, andrei = 1, own }: {
  insets: Insets;
  lit: CampLight[];
  /** Cât luminează lanterna lui Andrei, 0…1 */
  andrei?: number;
  /** Lumina lanternei tale; cu ea ai găsit și ursulețul Anei */
  own?: Beam;
}) {
  const lantern = useRef<PointLight>(null);
  const lamp = useRef<PointLight>(null);
  const headlight = useRef<PointLight>(null);
  const inside = useRef<PointLight>(null);
  const ana = lit.includes("ana");
  const mihai = lit.includes("mihai");
  return (
    <>
      <color attach="background" args={[NIGHT]} />
      <fog attach="fog" args={[NIGHT, 14, 46]} />
      <FrameRig insets={insets} frame={FRAME} />
      <hemisphereLight args={["#9db4ea", "#2f4a48", 2]} />
      <directionalLight position={[4, 6, 2]} color="#c3d0f5" intensity={1.5} />
      <Stars />
      <Moon at={[5.4, 3.5, -44]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[60, 48]} />
        <meshStandardMaterial color={GROUND} roughness={1} />
      </mesh>
      {PINES.map((p) => <Pine key={p.at[0]} {...p} />)}

      <Tent at={[-0.35, 0, 0.2]} turn={0.42} color="#d9822b" light={lit.includes("andrei") ? lantern : undefined} level={andrei} />
      <Tent at={[1.75, 0, -2.4]} turn={-0.35} color="#4f7f9a" glow="#ff8a1c" light={ana ? lamp : undefined} />
      <Tent at={[-2.3, 0, -2.9]} turn={0.3} color="#6d8f4e" glow={LAMP} light={mihai ? headlight : undefined} />
      {mihai && (
        <group position={[-1.72, 0, -0.95]} rotation={[0, 0.75, 0]} scale={0.5}>
          <Bike3D lit />
        </group>
      )}
      {lit.includes("radu") && <Tent at={[0.35, 0, -5]} turn={0.1} color="#a5534a" light={inside} />}
      <pointLight ref={inside} position={[0.35, 0.5, -3.4]} color={LED_RED} intensity={0} distance={5} decay={1.7} />
      <pointLight ref={headlight} position={[-1.95, 0.5, -1.35]} color={LAMP} intensity={0} distance={6} decay={1.7} />

      {/* Lampa Anei, pe o buturugă, la intrarea ei */}
      <group position={[1.32, 0, -0.72]}>
        <mesh position={[0, 0.13, 0]}>
          <cylinderGeometry args={[0.2, 0.23, 0.26, 12]} />
          <meshStandardMaterial color="#5b4231" roughness={1} />
        </mesh>
        {ana && (
          <mesh position={[0, 0.44, 0]}>
            <sphereGeometry args={[0.18, 24, 16]} />
            <meshBasicMaterial color="#ffe2a6" toneMapped={false} />
          </mesh>
        )}
        <pointLight ref={lamp} position={[0, 0.5, 0.1]} color={LAMP} intensity={0} distance={6} decay={1.7} />
      </group>

      {own && (
        <>
          <group position={[1.78, 0, -0.35]} rotation={[0, -0.3, 0]} scale={0.62}><Teddy /></group>
          {/* Lanterna ta, pe iarbă, cu lumina ei colorată */}
          <group position={[-1.05, 0.11, 2.35]} rotation={[0, 0.75, 0]} scale={0.17}>
            <LanternBody />
            <mesh position={[0, 0, HEAD_FRONT - 0.03]} rotation={[0, Math.PI, 0]}>
              <circleGeometry args={[0.62, 24]} />
              <meshBasicMaterial color={own.glass} toneMapped={false} />
            </mesh>
          </group>
          <pointLight position={[-1.6, 0.4, 1.75]} color={own.light} intensity={5} distance={4} decay={1.6} />
        </>
      )}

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
