import { useMemo, useRef } from "react";
import { MathUtils, Mesh, Object3D, Vector3, type Color, type Group, type HemisphereLight, type MeshStandardMaterial, type SpotLight } from "three";
import { useSwitched } from "../calm";
import { FrameRig, NIGHT, Pine, Stars, seeded, type Frame } from "../camp/night";
import type { Insets } from "../view";
import Bike3D, { BUTTON_AT, GLASS_AT } from "./Bike3D";

/** Drumul spre tabără, noaptea. Fără far nu vezi ce e pe el; cu farul aprins, apare un arici. */

const FRAME: Frame = { width: 3.8, height: 5, look: new Vector3(0.35, 1.5, -0.6), fov: 36, rise: 0.24 };
/** Drumul și bicicleta merg în adâncime, puțin spre dreapta */
const HEADING = -MathUtils.degToRad(24);
const BIKE = new Vector3(-0.25, 0, 0.5);
const LAMP = "#ffd894";

/** Un loc de pe bicicletă, în scenă */
const onBike = (p: Vector3) => p.clone().add(BIKE).applyAxisAngle(new Vector3(0, 1, 0), HEADING);
export const ROAD_BUTTON = onBike(BUTTON_AT);

/** Pe întuneric e doar o umbră; culorile lui apar odată cu lumina. */
function Hedgehog({ lit }: { lit: boolean }) {
  const body = useRef<Group>(null);
  const colors = useRef<{ material: MeshStandardMaterial; full: Color }[]>([]);
  useSwitched(lit ? 1 : 0, (level) => {
    if (colors.current.length === 0) {
      body.current?.traverse((o) => {
        if (o instanceof Mesh) colors.current.push({ material: o.material, full: o.material.color.clone() });
      });
    }
    for (const { material, full } of colors.current) material.color.copy(full).multiplyScalar(0.12 + 0.88 * level);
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

const PINES: { at: [number, number, number]; size: number }[] = (() => {
  const random = seeded(17);
  return Array.from({ length: 18 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    return { at: [side * (2.6 + random() * 1.8), 0, -7 - row * 2.2 - random()], size: 0.65 + random() * 0.45 };
  });
})();

export default function NightRoad({ insets, lit, onFrame }: { insets: Insets; lit: boolean; onFrame?: () => void }) {
  const beam = useRef<SpotLight>(null);
  const sky = useRef<HemisphereLight>(null);
  const aim = useMemo(() => new Object3D(), []);
  useSwitched(lit ? 1 : 0, (level) => {
    if (beam.current) beam.current.intensity = 42 * level;
    if (sky.current) sky.current.intensity = 1.1 + 0.1 * level;
  });
  return (
    <>
      <color attach="background" args={[NIGHT]} />
      <fog attach="fog" args={[NIGHT, 12, 40]} />
      <FrameRig insets={insets} frame={FRAME} onFrame={onFrame} />
      <hemisphereLight ref={sky} args={["#8fa8e6", "#24343c", 1.1]} />
      <directionalLight position={[-3, 6, 5]} color="#b9c8f5" intensity={0.7} />
      <Stars />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[120, 120]} /><meshStandardMaterial color="#3a6a4c" roughness={1} /></mesh>
      <group rotation={[0, HEADING, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -22]}><planeGeometry args={[2.5, 110]} /><meshStandardMaterial color="#8b7a62" roughness={1} /></mesh>
        {PINES.map((p) => <Pine key={p.at[2]} {...p} />)}
        <group position={[0.35, 0.01, -3.5]} rotation={[0, 0.3, 0]} scale={1.15}><Hedgehog lit={lit} /></group>
        <group position={BIKE}>
          <Bike3D lit={lit} />
          <primitive object={aim} position={[0.3, 0, -4.4]} />
          <spotLight ref={beam} position={GLASS_AT} target={aim} color={LAMP} intensity={0} angle={0.52} penumbra={1} distance={16} decay={1.5} />
        </group>
      </group>
    </>
  );
}
