import { useMemo, useRef } from "react";
import { Mesh, Object3D, Vector3, type Color, type Group, type MeshStandardMaterial } from "three";
import { useSwitched } from "../calm";
import { seeded } from "./night";

/** Ariciul. Pe întuneric nu se vede deloc; iese din negru odată cu lumina. */
export default function Hedgehog({ lit }: { lit: boolean }) {
  const body = useRef<Group>(null);
  const colors = useRef<{ material: MeshStandardMaterial; full: Color }[]>([]);
  useSwitched(lit ? 1 : 0, (level) => {
    if (colors.current.length === 0) {
      body.current?.traverse((o) => {
        if (o instanceof Mesh) colors.current.push({ material: o.material, full: o.material.color.clone() });
      });
    }
    for (const { material, full } of colors.current) material.color.copy(full).multiplyScalar(level);
    if (body.current) body.current.visible = level > 0;
  });
  const spikes = useMemo(() => {
    const random = seeded(31);
    return Array.from({ length: 70 }, () => {
      // Pe jumătatea de sus și din spate a corpului
      const around = random() * Math.PI * 2;
      const down = Math.acos(1 - random() * 0.95);
      const out = new Vector3(Math.sin(down) * Math.cos(around), Math.cos(down), Math.sin(down) * Math.sin(around));
      if (out.x < -0.55) out.x *= -0.6;
      const o = new Object3D();
      o.position.set(out.x * 0.3, 0.2 + out.y * 0.23, out.z * 0.22);
      o.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), out.clone().add(new Vector3(0.5, 0.15, 0)).normalize());
      return { position: o.position, quaternion: o.quaternion };
    });
  }, []);
  return (
    <group ref={body}>
      <mesh position={[0, 0.2, 0]} scale={[0.33, 0.22, 0.23]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#6b4b35" roughness={1} /></mesh>
      {spikes.map((s, i) => (
        <mesh key={i} {...s}><coneGeometry args={[0.02, 0.15, 5]} /><meshStandardMaterial color={i % 3 ? "#8a6a4c" : "#d9c19c"} roughness={0.9} /></mesh>
      ))}
      {/* Botul, spre stânga */}
      <mesh position={[-0.33, 0.15, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.12, 0.26, 16]} /><meshStandardMaterial color="#d8b48c" roughness={1} /></mesh>
      <mesh position={[-0.46, 0.15, 0]}><sphereGeometry args={[0.03, 12, 8]} /><meshStandardMaterial color="#1c1a1a" roughness={0.4} /></mesh>
      {[1, -1].map((side) => (
        <group key={side}>
          <mesh position={[-0.33, 0.22, side * 0.075]}><sphereGeometry args={[0.022, 10, 8]} /><meshStandardMaterial color="#15120f" roughness={0.2} /></mesh>
          <mesh position={[-0.24, 0.31, side * 0.1]}><sphereGeometry args={[0.045, 12, 8]} /><meshStandardMaterial color="#c79b74" roughness={1} /></mesh>
          {[-0.16, 0.16].map((x) => <mesh key={x} position={[x, 0.03, side * 0.1]}><sphereGeometry args={[0.045, 10, 8]} /><meshStandardMaterial color="#c79b74" roughness={1} /></mesh>)}
        </group>
      ))}
    </group>
  );
}
