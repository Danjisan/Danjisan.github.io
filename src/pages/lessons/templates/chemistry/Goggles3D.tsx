import { useEffect, useMemo, type Ref } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, type Group } from "three";

/** Ochelari de laborator: vizor transparent dintr-o bucată, ramă moale lipită de față, aerisiri și bandă elastică. */

const HALF_WIDTH = 3.1;
const HALF_HEIGHT = 1.45;
/** Raza pe care se curbează vizorul în jurul feței */
const BEND = 4.6;
const LOOP = 120;

/** Conturul vizorului; jos, la mijloc, urcă pentru nas */
function outline(i: number, grow = 0): [number, number] {
  const a = (i / LOOP) * Math.PI * 2;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const r = 1 / (Math.abs(c) ** 3.4 + Math.abs(s) ** 3.4) ** (1 / 3.4);
  const x = r * c * (HALF_WIDTH + grow);
  const nose = s < 0 ? 0.95 * Math.exp(-((x / 0.72) ** 2)) : 0;
  return [x, r * s * (HALF_HEIGHT + grow) + nose];
}

const bend = (x: number, y: number, z: number): [number, number, number] => {
  const a = x / BEND;
  return [Math.sin(a) * (BEND + z), y, Math.cos(a) * (BEND + z) - BEND];
};

function grid(rows: number, columns: number, closed: boolean, at: (row: number, column: number) => [number, number, number]): BufferGeometry {
  const points: number[] = [];
  const faces: number[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) points.push(...at(r, c));
  for (let r = 0; r + 1 < rows; r++) {
    for (let c = 0; c < (closed ? columns : columns - 1); c++) {
      const next = (c + 1) % columns;
      const [a, b, d, e] = [r * columns + c, r * columns + next, (r + 1) * columns + c, (r + 1) * columns + next];
      faces.push(a, b, e, a, e, d);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(points, 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape;
}

/** Secțiunea ramei: [spre exterior, spre față], de jur împrejur */
const RIM: [number, number][] = [[0, 0.12], [0.16, 0.16], [0.3, 0.06], [0.34, -0.2], [0.36, -0.9], [0.5, -1.25], [0.46, -1.36], [0.3, -1.3], [0.16, -0.9], [0.06, -0.2], [0, 0.12]];

const frameShape = () => grid(RIM.length, LOOP, true, (r, c) => {
  const [out, front] = RIM[r];
  const [x, y] = outline(c, out);
  return bend(x, y, front);
});
const lensShape = () => grid(9, LOOP, true, (r, c) => {
  const [x, y] = outline(c, 0.05);
  const k = 1 - r / 8;
  // Mijlocul e puțin mai sus, ca triunghiurile să nu treacă peste decupajul pentru nas.
  return bend(x * k, 0.25 + (y - 0.25) * k, 0.1);
});
/** Banda: pleacă dintr-o parte, trece prin spate și revine */
const strapShape = () => grid(2, 60, false, (r, c) => {
  const a = -0.15 + (c / 59) * (Math.PI + 0.3);
  const [x, , z] = bend(HALF_WIDTH + 0.35, 0, -0.55);
  return [Math.cos(a) * (x + 0.12), 0.1 + (r ? 0.36 : -0.36), z - Math.max(0, Math.sin(a)) * 3.3];
});

export default function Goggles({ ref }: { ref: Ref<Group> }) {
  const shapes = useMemo(() => ({ frame: frameShape(), lens: lensShape(), strap: strapShape() }), []);
  useEffect(() => () => Object.values(shapes).forEach((shape) => shape.dispose()), [shapes]);
  const vents = useMemo(() => [-1.9, -1.35, -0.8, 0.8, 1.35, 1.9].map((x) => ({ at: bend(x, HALF_HEIGHT + 0.36, -0.5), turn: x / BEND })), []);
  return (
    <group ref={ref}>
      <mesh geometry={shapes.strap} castShadow>
        <meshStandardMaterial color="#1c2429" roughness={0.85} side={DoubleSide} />
      </mesh>
      <mesh geometry={shapes.frame} castShadow>
        <meshStandardMaterial color="#2c6fb3" roughness={0.42} envMapIntensity={0.8} side={DoubleSide} />
      </mesh>
      {vents.map(({ at, turn }) => (
        <mesh key={turn} position={at} rotation-y={turn}>
          <boxGeometry args={[0.36, 0.14, 0.55]} />
          <meshStandardMaterial color="#174a80" roughness={0.6} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={bend(s * (HALF_WIDTH + 0.38), 0.1, -0.5)} rotation-y={s * 0.75}>
          <boxGeometry args={[0.22, 0.95, 0.6]} />
          <meshStandardMaterial color="#174a80" roughness={0.6} />
        </mesh>
      ))}
      <mesh geometry={shapes.lens} renderOrder={7}>
        <meshStandardMaterial color="#dff4ff" transparent opacity={0.3} roughness={0.05} metalness={0.25} envMapIntensity={2.4} depthWrite={false} side={DoubleSide} />
      </mesh>
      {/* Dunga de lumină de pe vizor */}
      {[[-1.75, 0.5], [-1.2, 0.18]].map(([x, wide]) => (
        <mesh key={x} position={bend(x, 0.3, 0.14)} rotation={[0, x / BEND, -0.35]} renderOrder={8}>
          <planeGeometry args={[wide * 0.5, 1.5]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
