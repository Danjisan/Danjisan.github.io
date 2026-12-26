import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  FrontSide,
  type Group,
  type Mesh,
  type MeshLambertMaterial,
  type Vector3,
} from "three";
import { clamp01 } from "../engine/curves";
import { useBean } from "./PlantingSpot";

/**
 * O păstaie care se usucă și se desface ca o carte, de la codiță spre vârf, cu boabele la rând înăuntru.
 * Cine o folosește dă starea ei: în intro vine din timp, iar la recoltare poate veni din mâna elevului.
 */
export interface PodPose {
  /** Cât a crescut, 0..1 */
  size: number;
  /** 0 = verde, 1 = uscată */
  dry: number;
  /** 0 = închisă, 1 = desfăcută de tot */
  open: number;
}

export const POD_LENGTH = 0.135;
const WIDTH = 0.02;
const BULGE = 0.0075;
const STEPS = 40;
const LANES = 8;
/** Locul boabelor pe lungimea păstăii, 0..1 */
const BEANS = [0.17, 0.335, 0.5, 0.665, 0.82];
export const beanPlaces = (count: number): number[] =>
  count === 1 ? [0.5] : Array.from({ length: count }, (_, i) => 0.17 + (0.65 * i) / (count - 1));
const ANGLE = 1;

const smooth = (t: number) => t * t * (3 - 2 * t);
const openAt = (open: number, u: number) => smooth(clamp01(open * 1.8 - 0.8 * u));
/** Lățimea păstăii pe lungime: ascuțită la capete */
const outline = (u: number) => Math.min(1, Math.sin(Math.PI * clamp01(0.01 + 0.98 * u)) * 1.35) ** 0.75;

function valveGeometry(): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array((STEPS + 1) * (LANES + 1) * 3), 3));
  const index: number[] = [];
  for (let i = 0; i < STEPS; i++) {
    for (let k = 0; k < LANES; k++) {
      const a = i * (LANES + 1) + k;
      index.push(a, a + LANES + 1, a + 1, a + 1, a + LANES + 1, a + LANES + 2);
    }
  }
  geometry.setIndex(index);
  return geometry;
}

/** O jumătate, prinsă de cusătura din spate; `side` = în ce parte se deschide. */
function shapeValve(geometry: BufferGeometry, side: number, open: number, places: number[]) {
  const p = geometry.attributes.position;
  let n = 0;
  for (let i = 0; i <= STEPS; i++) {
    const u = i / STEPS;
    const angle = side * openAt(open, u) * (ANGLE + 0.18 * Math.sin(u * 5 + side));
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const wide = outline(u);
    // Se umflă în dreptul fiecărui bob
    const bump = 0.72 + 0.28 * Math.max(...places.map((b) => Math.exp(-(((u - b) / 0.055) ** 2))));
    for (let k = 0; k <= LANES; k++) {
      const across = k / LANES;
      const x = side * BULGE * wide * bump * Math.sin(Math.PI * across) ** 0.8;
      const z = WIDTH * wide * across;
      p.setXYZ(n++, x * cos + z * sin, -u * POD_LENGTH, -x * sin + z * cos - (WIDTH * wide) / 2);
    }
  }
  p.needsUpdate = true;
  geometry.computeVertexNormals();
}

const GREEN = new Color("#86b047");
const DRY = new Color("#d3b174");
const GREEN_INSIDE = new Color("#c9dc9a");
const DRY_INSIDE = new Color("#f1e3bd");

/** `at` = de unde atârnă; `turn` = spre ce parte se deschide (în jurul verticalei). */
export default function OpeningPod({ at, turn, pose, places = BEANS, taken }: {
  at: Vector3;
  turn: number;
  pose: () => PodPose;
  places?: number[];
  /** Boabele scoase deja, după locul din `places` */
  taken?: () => ReadonlySet<number>;
}) {
  const bean = useBean();
  const whole = useRef<Group>(null);
  const beans = useRef<(Mesh | null)[]>([]);
  const outside = useRef<(MeshLambertMaterial | null)[]>([]);
  const inside = useRef<(MeshLambertMaterial | null)[]>([]);
  const valves = useMemo(() => [-1, 1].map((side) => ({ side, geometry: valveGeometry() })), []);
  const shaped = useRef(-1);
  useEffect(() => {
    shaped.current = -1;
    return () => valves.forEach((v) => v.geometry.dispose());
  }, [valves]);

  useFrame(({ clock }) => {
    const { size, dry, open } = pose();
    const group = whole.current;
    if (!group) return;
    group.visible = size > 0;
    group.scale.setScalar(Math.max(1e-4, size));
    group.rotation.z = 0.02 * Math.sin(clock.elapsedTime * 0.9);
    outside.current.forEach((m) => m?.color.lerpColors(GREEN, DRY, dry));
    inside.current.forEach((m) => m?.color.lerpColors(GREEN_INSIDE, DRY_INSIDE, dry));
    const out = taken?.();
    if (out) beans.current.forEach((mesh, i) => mesh && out.has(i) && (mesh.visible = false));
    if (shaped.current === open) return;
    shaped.current = open;
    for (const { side, geometry } of valves) shapeValve(geometry, side, open, places);
    beans.current.forEach((mesh, i) => {
      if (!mesh) return;
      const seen = openAt(open, places[i]);
      const side = i % 2 ? 1 : -1;
      // Ascunse până se crapă păstaia, apoi se întorc cu fața spre noi
      mesh.visible = seen > 0.02 && !out?.has(i);
      mesh.position.set(side * 0.002 * seen, -places[i] * POD_LENGTH, 0.001 + 0.002 * seen);
      mesh.rotation.set(side * 1.1 * seen, 0, Math.PI / 2 + side * 0.12, "ZYX");
      mesh.scale.setScalar((0.95 + 0.2 * seen) * Math.min(1, 5.5 / places.length));
    });
  });

  return (
    <group position={at} rotation={[0, turn, 0]}>
      <group ref={whole}>
        {valves.map(({ side, geometry }, i) => (
          <group key={side}>
            <mesh geometry={geometry} castShadow receiveShadow frustumCulled={false}>
              <meshLambertMaterial ref={(m) => void (outside.current[i] = m)} side={side > 0 ? BackSide : FrontSide} />
            </mesh>
            <mesh geometry={geometry} receiveShadow frustumCulled={false}>
              <meshLambertMaterial ref={(m) => void (inside.current[i] = m)} side={side > 0 ? FrontSide : BackSide} />
            </mesh>
          </group>
        ))}
        {places.map((u, i) => (
          <mesh key={u} ref={(m) => void (beans.current[i] = m)} geometry={bean.geometry} material={bean.material} castShadow receiveShadow />
        ))}
        {/* Codița */}
        <mesh position={[0, 0.012, -0.004]} rotation={[-0.35, 0, 0]}>
          <cylinderGeometry args={[0.0014, 0.0022, 0.03, 6]} />
          <meshLambertMaterial color="#7f9a4a" />
        </mesh>
      </group>
    </group>
  );
}
