import { useEffect, useMemo, useRef } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Quaternion, Shape, ShapeGeometry, Vector3, type DirectionalLight, type HemisphereLight, type PointsMaterial } from "three";
import { useSwitched } from "../calm";
import { FrameRig, NIGHT, Pine, Stars, type Frame } from "../camp/night";
import type { Insets } from "../view";

/**
 * Cortul Anei, văzut din interior: lampa stă pe o ladă, în fața intrării deschise.
 * Cât lampa e aprinsă, afară pare beznă; când o stingi, apar stelele.
 */

const FLOOR = -0.9;
const WALL_Z = -2.2;
const TENT = { half: 3.7, top: 5 };
const DOOR = { half: 2.7, top: 4.1 };
const CLOTH = "#5d8fae";
const FRAME: Frame = { width: 3.75, height: 5.4, look: new Vector3(0, 1.65, 0), fov: 38, rise: 0.09 };

function slopeGeometry(side: 1 | -1) {
  const foot = [side * TENT.half, FLOOR];
  const points = [
    [0, TENT.top, WALL_Z], [foot[0], foot[1], WALL_Z], [foot[0], foot[1], 70],
    [0, TENT.top, WALL_Z], [foot[0], foot[1], 70], [0, TENT.top, 70],
  ].flat();
  const geometry = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function frontGeometry() {
  const shape = new Shape();
  shape.moveTo(-TENT.half, FLOOR);
  shape.lineTo(-DOOR.half, FLOOR);
  shape.lineTo(0, DOOR.top);
  shape.lineTo(DOOR.half, FLOOR);
  shape.lineTo(TENT.half, FLOOR);
  shape.lineTo(0, TENT.top);
  return new ShapeGeometry(shape);
}

/** Lampa stă pe ladă, micșorată cu totul */
const SCALE = 0.75;
const LIFT = FLOOR + 0.645;
/** Un loc de pe lampă, în cort */
export const inTent = (p: Vector3) => p.clone().multiplyScalar(SCALE).setY(p.y * SCALE + LIFT);

/** Foaia intrării, strânsă sul pe margine */
function RolledFlap({ side }: { side: 1 | -1 }) {
  const { position, turn, length } = useMemo(() => {
    const low = new Vector3(side * (DOOR.half + 0.03), FLOOR, WALL_Z + 0.08);
    const high = new Vector3(side * 0.03, DOOR.top, WALL_Z + 0.08);
    const along = high.clone().sub(low);
    return { position: low.clone().add(high).multiplyScalar(0.5), turn: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.clone().normalize()), length: along.length() };
  }, [side]);
  return (
    <mesh position={position} quaternion={turn}>
      <cylinderGeometry args={[0.05, 0.13, length, 12]} />
      <meshStandardMaterial color="#4b7894" roughness={0.9} />
    </mesh>
  );
}

function Crate() {
  return (
    <>
      <mesh position={[0, -0.05, 0]} receiveShadow><boxGeometry args={[2.7, 0.1, 1.7]} /><meshStandardMaterial color="#b98a5c" roughness={0.85} /></mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, -0.23 - i * 0.26, 0]}><boxGeometry args={[2.56, 0.22, 1.56]} /><meshStandardMaterial color={i % 2 ? "#a2764b" : "#ad8054"} roughness={0.9} /></mesh>
      ))}
    </>
  );
}

const TREES: { at: [number, number, number]; size: number }[] = [
  { at: [-5.2, FLOOR, -16], size: 1 }, { at: [-3.4, FLOOR, -18], size: 0.8 }, { at: [-1.7, FLOOR, -21], size: 0.62 },
  { at: [1.9, FLOOR, -20], size: 0.7 }, { at: [3.3, FLOOR, -17], size: 0.95 }, { at: [5.3, FLOOR, -18], size: 0.85 },
];

export default function TentInside({ insets, level, onFrame, children }: {
  insets: Insets;
  /** După ce s-a așezat camera: etichetele HTML urmează scena */
  onFrame?: () => void;
  /** Cât de tare luminează lampa, 0…1 */
  level: number;
  children: React.ReactNode;
}) {
  const stars = useRef<PointsMaterial>(null);
  const sky = useRef<HemisphereLight>(null);
  const fill = useRef<DirectionalLight>(null);
  const cloth = useMemo(() => [slopeGeometry(1), slopeGeometry(-1), frontGeometry()], []);
  useEffect(() => () => cloth.forEach((g) => g.dispose()), [cloth]);
  useSwitched(level, (value) => {
    if (stars.current) stars.current.opacity = 0.95 * (1 - value) ** 2;
    if (sky.current) sky.current.intensity = 1.9 - 0.7 * value;
    if (fill.current) fill.current.intensity = 1.2 * value;
  });
  return (
    <>
      <color attach="background" args={[NIGHT]} />
      <fog attach="fog" args={[NIGHT, 26, 62]} />
      <FrameRig insets={insets} frame={FRAME} onFrame={onFrame} />
      <hemisphereLight ref={sky} args={["#8fa8e6", "#2b3a48", 1.9]} />
      <directionalLight ref={fill} position={[0, 2, 8]} color="#ffd2a0" intensity={0} />
      <Stars material={stars} width={26} base={0} height={13} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR - 0.02, 0]}><planeGeometry args={[120, 90]} /><meshStandardMaterial color="#2c5a4c" roughness={1} /></mesh>
      {TREES.map((t) => <Pine key={t.at[0]} {...t} />)}
      {cloth.map((geometry, i) => (
        <mesh key={i} geometry={geometry} position={[0, 0, i === 2 ? WALL_Z : 0]}><meshStandardMaterial color={CLOTH} roughness={0.95} side={DoubleSide} /></mesh>
      ))}
      <RolledFlap side={1} />
      <RolledFlap side={-1} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR, 33.9]}><planeGeometry args={[TENT.half * 2, 72.2]} /><meshStandardMaterial color="#6f7f6a" roughness={1} /></mesh>
      <group position={[0, LIFT, 0]} scale={SCALE}>
        <Crate />
        {children}
      </group>
    </>
  );
}
