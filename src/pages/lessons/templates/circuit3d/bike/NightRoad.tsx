import { useEffect, useMemo, useRef } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, MathUtils, Object3D, Vector3, type HemisphereLight, type MeshBasicMaterial, type SpotLight } from "three";
import { useSwitched } from "../calm";
import Hedgehog from "../camp/Hedgehog";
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

const PINES: { at: [number, number, number]; size: number }[] = (() => {
  const random = seeded(17);
  return Array.from({ length: 18 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    return { at: [side * (2.6 + random() * 1.8), 0, -7 - row * 2.2 - random()], size: 0.65 + random() * 0.45 };
  });
})();

/** Întunericul din fața bicicletei: [cât de departe, cât acoperă]. Ariciul stă unde e negru de tot. */
const DARK: [number, number][] = [[-0.3, 0], [-1.3, 0.55], [-2.5, 1], [-70, 1]];

function darkGeometry(): BufferGeometry {
  const position = DARK.flatMap(([z]) => [-60, 0, z, 60, 0, z]);
  const color = DARK.flatMap(([, alpha]) => [0, 0, 0, alpha, 0, 0, 0, alpha]);
  const index = DARK.slice(1).flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(color, 4));
  geometry.setIndex(index);
  return geometry;
}

export default function NightRoad({ insets, lit, onFrame }: { insets: Insets; lit: boolean; onFrame?: () => void }) {
  const beam = useRef<SpotLight>(null);
  const sky = useRef<HemisphereLight>(null);
  const dark = useRef<MeshBasicMaterial>(null);
  const aim = useMemo(() => new Object3D(), []);
  const shade = useMemo(darkGeometry, []);
  useEffect(() => () => shade.dispose(), [shade]);
  useSwitched(lit ? 1 : 0, (level) => {
    if (beam.current) beam.current.intensity = 42 * level;
    if (dark.current) dark.current.opacity = 1 - level;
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
        <mesh geometry={shade} position={[0, 0.02, 0]}><meshBasicMaterial ref={dark} vertexColors transparent depthWrite={false} side={DoubleSide} /></mesh>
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
