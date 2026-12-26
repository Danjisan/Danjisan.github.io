import { useMemo } from "react";
import { DoubleSide, Quaternion, Vector3 } from "three";

/** Bicicleta lui Mihai. Stă pe y = 0, cu fața spre −z; farul e pe ghidon, cu butonul în spate. */

type Point = [number, number, number];
const WHEEL = 0.62;
const REAR: Point = [0, WHEEL, 0.98];
const FRONT: Point = [0, WHEEL, -0.98];
const CRANK: Point = [0, 0.5, 0.14];
const SEAT: Point = [0, 1.3, 0.42];
const HEAD: Point = [0, 1.32, -0.6];
const HEAD_LOW: Point = [0, 1.1, -0.67];
const BAR: Point = [0, 1.56, -0.54];
const LIGHT: Point = [0, 1.76, -0.72];

/** Farul, în coordonatele bicicletei: butonul din spate și sticla din față */
export const BUTTON_AT = new Vector3(LIGHT[0], LIGHT[1], LIGHT[2] + 0.22);
export const GLASS_AT = new Vector3(LIGHT[0], LIGHT[1], LIGHT[2] - 0.2);

const PAINT = { color: "#d8402f", roughness: 0.4 };
const METAL = { color: "#c9ced6", metalness: 0.35, roughness: 0.35 };
const RUBBER = { color: "#23252c", roughness: 0.85 };

function Tube({ from, to, radius = 0.035, material = PAINT }: { from: Point; to: Point; radius?: number; material?: { color: string; metalness?: number; roughness: number } }) {
  const { position, turn, length } = useMemo(() => {
    const a = new Vector3(...from);
    const along = new Vector3(...to).sub(a);
    return { position: a.addScaledVector(along, 0.5), turn: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.clone().normalize()), length: along.length() };
  }, [from, to]);
  return (
    <mesh position={position} quaternion={turn}>
      <cylinderGeometry args={[radius, radius, length, 12]} />
      <meshStandardMaterial {...material} />
    </mesh>
  );
}

function Wheel({ at }: { at: Point }) {
  return (
    <group position={at} rotation={[0, Math.PI / 2, 0]}>
      <mesh><torusGeometry args={[WHEEL - 0.05, 0.05, 10, 40]} /><meshStandardMaterial {...RUBBER} /></mesh>
      <mesh><torusGeometry args={[WHEEL - 0.11, 0.018, 8, 40]} /><meshStandardMaterial {...METAL} /></mesh>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <mesh key={i} rotation={[0, 0, (i * Math.PI) / 7]}><cylinderGeometry args={[0.006, 0.006, (WHEEL - 0.1) * 2, 4]} /><meshStandardMaterial {...METAL} /></mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.055, 0.055, 0.16, 14]} /><meshStandardMaterial {...METAL} /></mesh>
    </group>
  );
}

const both = (p: Point, x: number): [Point, Point] => [[x, p[1], p[2]], [-x, p[1], p[2]]];

export default function Bike3D({ lit }: { lit: boolean }) {
  return (
    <group>
      <Wheel at={REAR} />
      <Wheel at={FRONT} />
      <Tube from={CRANK} to={SEAT} />
      <Tube from={[0, 1.18, 0.38]} to={HEAD} />
      <Tube from={CRANK} to={HEAD_LOW} radius={0.042} />
      <Tube from={HEAD_LOW} to={BAR} radius={0.045} />
      {both(REAR, 0.09).map((axle, i) => (
        <group key={i}>
          <Tube from={axle} to={[axle[0] * 0.4, 1.16, 0.36]} radius={0.02} />
          <Tube from={axle} to={[axle[0] * 0.6, CRANK[1], CRANK[2]]} radius={0.022} />
          <Tube from={[axle[0], FRONT[1], FRONT[2]]} to={[axle[0], 1.02, -0.72]} radius={0.024} />
          <Tube from={[axle[0], 1.02, -0.72]} to={[0, 1.12, -0.67]} radius={0.028} />
        </group>
      ))}

      {/* Aripa din spate, cu catadioptru */}
      <mesh position={REAR} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[WHEEL + 0.05, 0.05, 6, 24, Math.PI * 0.62]} />
        <meshStandardMaterial {...PAINT} />
      </mesh>
      <mesh position={[0, 1.02, REAR[2] + 0.58]} rotation={[0.5, 0, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.03, 16]} />
        <meshStandardMaterial color="#ff5a3c" emissive="#ff2a10" emissiveIntensity={0.35} roughness={0.3} />
      </mesh>

      {/* Șaua */}
      <Tube from={SEAT} to={[0, 1.44, 0.46]} radius={0.026} material={METAL} />
      <mesh position={[0, 1.49, 0.52]} scale={[0.15, 0.06, 0.2]}><sphereGeometry args={[1, 20, 12]} /><meshStandardMaterial {...RUBBER} /></mesh>
      <mesh position={[0, 1.49, 0.34]} scale={[0.06, 0.045, 0.2]}><sphereGeometry args={[1, 16, 10]} /><meshStandardMaterial {...RUBBER} /></mesh>

      {/* Pedalele */}
      <mesh position={[0.07, CRANK[1], CRANK[2]]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.16, 0.16, 0.025, 24]} /><meshStandardMaterial {...METAL} /></mesh>
      {[1, -1].map((side) => (
        <group key={side}>
          <Tube from={[side * 0.1, CRANK[1], CRANK[2]]} to={[side * 0.12, CRANK[1] - side * 0.2, CRANK[2] - side * 0.16]} radius={0.018} material={METAL} />
          <mesh position={[side * 0.2, CRANK[1] - side * 0.2, CRANK[2] - side * 0.16]}><boxGeometry args={[0.16, 0.035, 0.11]} /><meshStandardMaterial {...RUBBER} /></mesh>
          {/* Ghidonul, întors spre tine, cu mânerele de cauciuc */}
          <Tube from={BAR} to={[side * 0.4, 1.66, -0.5]} radius={0.024} material={METAL} />
          <Tube from={[side * 0.4, 1.66, -0.5]} to={[side * 0.5, 1.64, -0.36]} radius={0.024} material={METAL} />
          <Tube from={[side * 0.47, 1.645, -0.4]} to={[side * 0.56, 1.625, -0.2]} radius={0.04} material={RUBBER} />
        </group>
      ))}

      {/* Farul */}
      <Tube from={BAR} to={[0, LIGHT[1] - 0.1, LIGHT[2]]} radius={0.03} material={METAL} />
      <group position={LIGHT}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.19, 0.13, 0.36, 28, 1, true]} /><meshStandardMaterial color="#2a5d78" roughness={0.4} side={DoubleSide} /></mesh>
        <mesh position={[0, 0, 0.18]} scale={[1, 1, 0.35]}><sphereGeometry args={[0.13, 24, 14]} /><meshStandardMaterial color="#2a5d78" roughness={0.4} /></mesh>
        <mesh position={[0, 0, 0.215]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.075, 0.085, 0.05, 24]} /><meshStandardMaterial color="#e2662c" roughness={0.45} /></mesh>
        <mesh position={[0, 0, -0.17]} rotation={[0, Math.PI, 0]}><circleGeometry args={[0.185, 28]} /><meshBasicMaterial color={lit ? "#ffe9b0" : "#3a4552"} toneMapped={false} /></mesh>
      </group>
    </group>
  );
}
