import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, MathUtils, Object3D, Vector3, type Group, type PerspectiveCamera, type SpotLight } from "three";
import Hedgehog from "../camp/Hedgehog";
import { FrameRig, NIGHT, Pine, Stars, seeded, type Frame } from "../camp/night";
import { LanternBody } from "../lantern/Lantern3D";
import { HEAD_FRONT } from "../lantern/lanternLayout";
import type { Beam } from "../pieces/ledMaterials";
import { rayAt, toScreen, type Insets, type ScreenPoint } from "../view";
import { Owl, Teddy } from "./Creatures";

/** Pădurea de lângă tabără, pe întuneric: se vede doar ce luminează lanterna, pe care o miști cu degetul. */

export type Find = "teddy" | "owl" | "hedgehog";

const FRAME: Frame = { width: 4.2, height: 5.4, look: new Vector3(0, 1.1, -1), fov: 34, rise: 0.24 };
/** Mijlocul fiecăruia, unde trebuie să bată lumina */
const FINDS: Record<Find, Vector3> = {
  teddy: new Vector3(-1.05, 0.62, -2),
  owl: new Vector3(1.32, 1.72, -3),
  hedgehog: new Vector3(1.05, 0.25, 0.2),
};
const LANTERN_AT = new Vector3(0.1, 0.5, 4.1);
/** Cât de aproape de mijloc și cât timp trebuie să stea lumina */
const NEAR = 0.8;
const HOLD_S = 0.45;
/** Până unde ajunge lumina când e îndreptată spre cer */
const FAR = 9;

const PINES: { at: [number, number, number]; size: number }[] = (() => {
  const random = seeded(41);
  return Array.from({ length: 14 }, (_, i) => ({ at: [-7 + i * 1.1 + random() * 0.5, 0, -5.4 - random() * 3.4], size: 0.9 + random() * 0.6 }));
})();
const GRASS: { at: [number, number, number]; turn: number; size: number }[] = (() => {
  const random = seeded(7);
  return Array.from({ length: 46 }, () => ({ at: [(random() - 0.5) * 8, 0, 1.8 - random() * 6.4], turn: random() * 3, size: 0.6 + random() * 0.8 }));
})();
const STONES: [number, number, number, number][] = [[0.15, 0.1, -1.3, 0.3], [-1.75, 0.08, 0.3, 0.24], [1.95, 0.1, -1.4, 0.34], [-0.35, 0.05, 0.9, 0.15]];

function Mushroom({ at, size }: { at: [number, number, number]; size: number }) {
  return (
    <group position={at} scale={size}>
      <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.05, 0.07, 0.24, 12]} /><meshStandardMaterial color="#efe3cc" roughness={0.9} /></mesh>
      <mesh position={[0, 0.22, 0]} scale={[1, 0.75, 1]}><sphereGeometry args={[0.17, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#cf3b2c" roughness={0.6} /></mesh>
      {[[0.06, 0.12], [-0.08, 0.07], [0, 0.03]].map(([x, z]) => (
        <mesh key={x} position={[x, 0.33 - Math.hypot(x, z) * 0.28, z]}><sphereGeometry args={[0.024, 10, 8]} /><meshStandardMaterial color="#fff" roughness={0.9} /></mesh>
      ))}
    </group>
  );
}

export default function NightSearch({ insets, beam: { light: tint, glass }, level, aim, onFind }: {
  insets: Insets;
  beam: Beam;
  /** Cât luminează lanterna, 0…1 */
  level: number;
  /** Unde ține elevul degetul, în pixelii scenei; null = încă nu a atins */
  aim: RefObject<ScreenPoint | null>;
  /** Lumina a stat destul pe cineva */
  onFind: (find: Find) => void;
}) {
  const beam = useRef<SpotLight>(null);
  const lantern = useRef<Group>(null);
  const target = useMemo(() => new Object3D(), []);
  const spot = useRef(new Vector3(-0.15, 0, 1.6));
  const hold = useRef({ id: null as Find | null, for: 0, told: false });
  // Lumina curată a LED-ului ar ascunde culorile celorlalte lucruri; puțin alb le lasă să se vadă.
  const light = useMemo(() => new Color(tint).lerp(new Color("#fff"), 0.45), [tint]);

  useFrame(({ camera, size, invalidate }, dt) => {
    const step = Math.min(dt, 0.05);
    const eye = camera as PerspectiveCamera;
    if (aim.current) {
      // Telefonul se poate întoarce între timp: locul rămâne pe ecran.
      const ray = rayAt({ x: Math.min(aim.current.x, size.width), y: Math.min(aim.current.y, size.height * 0.92) }, eye, size);
      // Pe pământ dacă e aproape, altfel pe brazii din fund
      const down = ray.direction.y < -0.001 ? -ray.origin.y / ray.direction.y : Infinity;
      const back = (-FAR + 3 - ray.origin.z) / ray.direction.z;
      const wanted = ray.at(Math.min(down, back), new Vector3());
      spot.current.lerp(wanted, 1 - Math.exp(-11 * step));
      if (spot.current.distanceTo(wanted) > 0.01) invalidate();
    }
    target.position.copy(spot.current);
    if (lantern.current) {
      lantern.current.lookAt(spot.current);
      lantern.current.updateMatrixWorld();
    }
    // Lumina vine de lângă ochi, nu din lanternă: așa pe iarbă cade o pată rotundă, nu un con cu margini.
    beam.current?.position.copy(eye.position).lerp(LANTERN_AT, 0.45);
    // Pe ecran, fiindcă acolo le potrivește elevul.
    const at = toScreen(spot.current, eye, size);
    const seen = level > 0 && aim.current
      ? (Object.keys(FINDS) as Find[]).find((id) => {
          const p = toScreen(FINDS[id], eye, size);
          const near = toScreen(FINDS[id].clone().setX(FINDS[id].x + NEAR), eye, size).x - p.x;
          return Math.hypot(p.x - at.x, p.y - at.y) < near;
        }) ?? null
      : null;
    const now = hold.current;
    if (seen !== now.id) hold.current = { id: seen, for: 0, told: false };
    else if (seen && !now.told) {
      now.for += step;
      if (now.for >= HOLD_S) {
        now.told = true;
        onFind(seen);
      }
    }
    if (seen && !hold.current.told) invalidate();
  });

  return (
    <>
      <color attach="background" args={[NIGHT]} />
      <fog attach="fog" args={[NIGHT, 26, 60]} />
      <FrameRig insets={insets} frame={FRAME} />
      {/* Fără lumină din cer: ce nu e luminat de lanternă e negru, deci nu i se vede conturul. */}
      <Stars />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[90, 90, 1, 1]} /><meshStandardMaterial color="#4c7a50" roughness={1} /></mesh>
      {PINES.map((p) => <Pine key={p.at[0]} {...p} />)}
      {GRASS.map(({ at, turn, size }, i) => (
        <group key={i} position={at} rotation={[0, turn, 0]} scale={size}>
          {[-0.3, 0, 0.3].map((lean) => <mesh key={lean} position={[lean * 0.16, 0.1, 0]} rotation={[0, 0, -lean]}><coneGeometry args={[0.02, 0.24, 4]} /><meshStandardMaterial color="#6fa05a" roughness={1} /></mesh>)}
        </group>
      ))}
      {STONES.map(([x, y, z, r]) => <mesh key={x} position={[x, y, z]} scale={[r, r * 0.65, r * 0.85]}><dodecahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#8d9096" roughness={1} flatShading /></mesh>)}
      <Mushroom at={[-0.45, 0, -0.35]} size={1} />
      <Mushroom at={[-0.2, 0, -0.5]} size={0.7} />
      <Mushroom at={[1.85, 0, -0.5]} size={0.85} />

      {/* Ursulețul, căzut după un buștean */}
      <group position={[-1.05, 0.02, -2.05]} rotation={[-0.1, 0.25, 0.1]}><Teddy /></group>
      <mesh position={[-1.15, 0.17, -1.55]} rotation={[0, 0.12, Math.PI / 2]}><cylinderGeometry args={[0.18, 0.2, 1.7, 16]} /><meshStandardMaterial color="#7a5a40" roughness={1} /></mesh>
      {[1, -1].map((side) => <mesh key={side} position={[-1.15 + side * 0.845, 0.17, -1.55 - side * 0.102]} rotation={[0, (side * Math.PI) / 2 + 0.12, 0]}><circleGeometry args={[side > 0 ? 0.18 : 0.2, 16]} /><meshStandardMaterial color="#c9a274" roughness={1} /></mesh>)}

      {/* Bufnița, pe un ciot înalt */}
      <mesh position={[1.32, 0.7, -3]}><cylinderGeometry args={[0.24, 0.32, 1.4, 12]} /><meshStandardMaterial color="#6d5039" roughness={1} /></mesh>
      <group position={[1.32, 1.38, -2.98]} rotation={[0, -0.2, 0]}><Owl /></group>

      <group position={[1.05, 0, 0.2]} rotation={[0, -0.25, 0]} scale={0.95}><Hedgehog lit /></group>

      {/* Lanterna ta, ținută de jos; capul ei e pe -z, iar `lookAt` întoarce +z spre țintă */}
      <group ref={lantern} position={LANTERN_AT}>
        <group rotation={[0, Math.PI, 0]} scale={0.27}>
          <LanternBody />
          <mesh position={[0, 0, HEAD_FRONT - 0.03]} rotation={[0, Math.PI, 0]}><circleGeometry args={[0.62, 24]} /><meshBasicMaterial color={level > 0 ? glass : "#3a4552"} toneMapped={false} /></mesh>
        </group>
      </group>
      <pointLight position={[0.7, 2, 5.4]} color="#9db4ea" intensity={3} distance={3.4} decay={1.5} />
      <primitive object={target} />
      <spotLight ref={beam} target={target} color={light} intensity={MathUtils.lerp(0, 46, level)} angle={0.125} penumbra={0.9} distance={30} decay={0.9} />
    </>
  );
}
