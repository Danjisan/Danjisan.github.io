import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { Color, MathUtils, Vector3 } from "three";
import type { PlantState } from "../engine/types";
import { plantLook } from "./labModels";
import PotPlant from "./PotPlant";

export interface LabPot {
  id: string;
  label: string;
  plant: PlantState;
}

const POT_SPACING = 0.32;
const POT_BOTTOM = -0.16;
/** Marginea de jos a cadrului: sub ghiveci, ca să încapă și eticheta. */
const FRAME_BOTTOM = POT_BOTTOM - 0.06;
const FOV = 35;
/** Direcția din care privește camera când se încadrează singură (puțin de sus și din dreapta). */
const VIEW_DIR = new Vector3(0.22, 0.18, 1).normalize();

interface ControlsLike {
  target: Vector3;
  update: () => void;
  addEventListener: (type: "start", fn: () => void) => void;
  removeEventListener: (type: "start", fn: () => void) => void;
}

function potX(index: number, count: number): number {
  return (index - (count - 1) / 2) * POT_SPACING;
}

/** Duce camera lin la cadrul cerut; se oprește dacă elevul rotește singur, până la următoarea schimbare de cadru. */
function CameraRig({ center, halfWidth, halfHeight, focusKey }: {
  center: Vector3;
  halfWidth: number;
  halfHeight: number;
  focusKey: string;
}) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as ControlsLike | null;
  const animating = useRef(true);
  const userTookOver = useRef(false);

  useEffect(() => {
    userTookOver.current = false;
  }, [focusKey]);

  useEffect(() => {
    if (!userTookOver.current) animating.current = true;
  }, [focusKey, center, halfWidth, halfHeight]);

  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      animating.current = false;
      userTookOver.current = true;
    };
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  useFrame((_, dt) => {
    if (!controls || !animating.current) return;
    const tan = Math.tan(MathUtils.degToRad(FOV / 2));
    const aspect = size.width / Math.max(1, size.height);
    const distance = Math.max(halfHeight / tan, halfWidth / (tan * aspect)) + 0.12;
    const goal = center.clone().addScaledVector(VIEW_DIR, distance);
    const k = 1 - Math.exp(-dt * 5);
    controls.target.lerp(center, k);
    camera.position.lerp(goal, k);
    controls.update();
    if (camera.position.distanceTo(goal) < 0.002 && controls.target.distanceTo(center) < 0.001) {
      animating.current = false;
    }
  });
  return null;
}

function Daylight({ daylight }: { daylight: number }) {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    scene.background = new Color("#16122a").lerp(new Color("#d9e3ec"), daylight);
  }, [scene, daylight]);
  return (
    <>
      <hemisphereLight args={["#ffffff", "#b3a58c"]} intensity={0.35 + 0.85 * daylight} />
      <directionalLight position={[0.8, 1.6, 1.2]} intensity={0.25 + 1.6 * daylight} />
      <directionalLight position={[-1, 0.6, -0.8]} intensity={0.3} />
    </>
  );
}

export default function LabScene({ pots, focus, daylight }: {
  pots: LabPot[];
  /** Id-ul ghiveciului încadrat sau "all" pentru comparație */
  focus: string;
  daylight: number;
}) {
  const focused = pots.map((p, i) => ({ ...p, x: potX(i, pots.length) })).filter((p) => focus === "all" || p.id === focus);
  const top = Math.max(...focused.map((p) => plantLook(p.plant).frameTopM));
  const minX = Math.min(...focused.map((p) => p.x));
  const maxX = Math.max(...focused.map((p) => p.x));
  const halfWidth = (maxX - minX) / 2 + Math.max(0.1, top * 0.32);
  const halfHeight = ((top - FRAME_BOTTOM) / 2) * 1.12;
  const cx = (minX + maxX) / 2;
  const cy = (top + FRAME_BOTTOM) / 2;
  const center = useMemo(() => new Vector3(cx, cy, 0), [cx, cy]);

  return (
    <Canvas camera={{ position: [0.3, 0.3, 1.4], fov: FOV, near: 0.01, far: 20 }} dpr={[1, 2]}>
      <Daylight daylight={daylight} />
      <mesh position={[0, POT_BOTTOM - 0.01, 0.02]}>
        <boxGeometry args={[1.4, 0.02, 0.5]} />
        <meshStandardMaterial color="#8b6b4a" roughness={0.9} />
      </mesh>
      {pots.map((p, i) => (
        <group key={p.id} position={[potX(i, pots.length), 0, 0]}>
          <Suspense fallback={null}>
            <PotPlant plant={p.plant} />
          </Suspense>
          <Html position={[0, POT_BOTTOM - 0.035, 0.06]} center className="bean-lab-tag">
            {p.label}
          </Html>
        </group>
      ))}
      <CameraRig center={center} halfWidth={halfWidth} halfHeight={halfHeight} focusKey={focus} />
      <OrbitControls makeDefault enablePan={false} minDistance={0.2} maxDistance={3} maxPolarAngle={Math.PI * 0.62} />
    </Canvas>
  );
}
