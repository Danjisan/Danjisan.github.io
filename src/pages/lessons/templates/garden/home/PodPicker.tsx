import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { DoubleSide, Vector2, Vector3, type Mesh, type MeshStandardMaterial } from "three";
import { PARTS_URL, POT_BOTTOM } from "../lab/labModels";
import type { PlantState } from "../engine/types";
import type { PotGrowth } from "../lab/potTimeline";
import type { PlantPart } from "../lab/plantShape";
import { podsOn, type ScreenPoint } from "./picking";

/** Cât de aproape de păstaie trebuie să treacă degetul (px) */
const REACH_PX = 34;
const FLY_S = 0.55;
const BOWL_PROFILE = [[0, 0.002], [0.03, 0.002], [0.048, 0.018], [0.056, 0.034]].map(([r, y]) => new Vector2(r, y));
const BOWL = new Vector3(0.14, POT_BOTTOM, 0.09);

/** Treci cu degetul peste păstăi: se desprind și cad în castron. */
export default function PodPicker({ plant, growth, sweep, onPick }: {
  /** Planta cu păstăile încă neculese */
  plant: PlantState;
  growth: PotGrowth;
  /** Pe unde a trecut degetul de la ultimul cadru */
  sweep: RefObject<ScreenPoint[]>;
  onPick: (keys: string[]) => void;
}) {
  const { structure, light } = growth;
  const pods = useMemo(() => podsOn(structure, plant, light), [structure, plant, light]);
  const camera = useThree((s) => s.camera);
  const canvas = useThree((s) => s.gl.domElement);
  const [flying, setFlying] = useState<PlantPart[]>([]);
  const point = useMemo(() => new Vector3(), []);
  useFrame(() => {
    const path = sweep.current.splice(0);
    if (path.length === 0) return;
    const box = canvas.getBoundingClientRect();
    const hit = pods.filter((p) =>
      [0.15, 0.5, 0.85].some((along) => {
        point.set(along * p.scale, 0, 0).applyQuaternion(p.quaternion).add(p.position).project(camera);
        const x = box.left + ((point.x + 1) / 2) * box.width;
        const y = box.top + ((1 - point.y) / 2) * box.height;
        return path.some((at) => Math.hypot(x - at.x, y - at.y) < REACH_PX);
      }),
    );
    const fresh = hit.filter((p) => !flying.some((f) => f.key === p.key));
    if (fresh.length === 0) return;
    setFlying([...flying, ...fresh]);
    onPick(fresh.map((p) => p.key));
  });
  return (
    <>
      <mesh position={BOWL}>
        <latheGeometry args={[BOWL_PROFILE, 32]} />
        <meshStandardMaterial color="#f3efe6" roughness={0.4} side={DoubleSide} />
      </mesh>
      {flying.map((pod, i) => (
        <FlyingPod key={pod.key} pod={pod} index={i} />
      ))}
    </>
  );
}

function FlyingPod({ pod, index }: { pod: PlantPart; index: number }) {
  const { nodes } = useGLTF(PARTS_URL) as unknown as { nodes: Record<string, Mesh> };
  const source = nodes.part_pod;
  const material = useMemo(() => {
    const copy = (source.material as MeshStandardMaterial).clone();
    copy.color.set(pod.color);
    return copy;
  }, [source, pod.color]);
  useEffect(() => () => material.dispose(), [material]);
  const mesh = useRef<Mesh>(null);
  const time = useRef(0);
  const end = useMemo(() => {
    const a = 2.4 * index;
    return new Vector3(-0.044 + 0.012 * Math.cos(a), 0.016 + 0.003 * Math.min(index, 8), 0.012 * Math.sin(a)).add(BOWL);
  }, [index]);
  useFrame((_, dt) => {
    if (!mesh.current || time.current >= 1) return;
    const t = (time.current = Math.min(1, time.current + Math.min(dt, 0.1) / FLY_S));
    mesh.current.position.lerpVectors(pod.position, end, t);
    mesh.current.position.y = pod.position.y + (end.y - pod.position.y) * t * t;
    // Aterizează culcată, fiecare puțin altfel
    mesh.current.rotation.set(0, 0.5 * Math.sin(2.4 * index) * t, 0);
  });
  return <mesh ref={mesh} geometry={source.geometry} material={material} position={pod.position} quaternion={pod.quaternion} scale={pod.scale} morphTargetInfluences={pod.morphs} />;
}
