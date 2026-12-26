import { useLayoutEffect, useMemo } from "react";
import { Html, useGLTF } from "@react-three/drei";
import {
  Color as ThreeColor,
  DoubleSide,
  Vector3,
  type Color,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { FASOLE_CURVES } from "../engine/fasoleCurves";
import type { PlantState } from "../engine/types";
import { ZONE_LABEL, type MicroZone } from "../microscope/slides";
import { useCalmMoisture } from "./calmLight";
import { POT_URL, soilColor } from "./labModels";
import ProceduralPlant from "./ProceduralPlant";
import type { PotGrowth } from "./potTimeline";

/** Punctul atins e în coordonatele ghiveciului. */
export type MicroPick = (zone: MicroZone, point: Vector3) => void;

type Point = [number, number, number];

/** Raza pământului la suprafață în `garden_pot_glass.glb` (`POT_R_TOP` din `tools/blender`) și cât e turtit în față (`POT_FRONT`). */
const POT_RADIUS = 0.073;
const POT_FRONT = 0.5;
const PUDDLE_COLOR = "#3f9be8";

useGLTF.preload(POT_URL);

/** Copie proprie a modelului, cu materialele clonate, ca fiecare ghiveci să-și poată schimba culorile. */
function useOwnCopy(url: string): Object3D {
  const { scene } = useGLTF(url);
  return useMemo(() => {
    const root = scene.clone(true);
    root.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => m.clone()) : mesh.material.clone();
    });
    forEachMesh(root, (_, material) => {
      material.userData.baseColor = material.color.clone();
    });
    return root;
  }, [scene]);
}

/** Culoarea din model (sau cea dată), întunecată cu `shade` (1 = lumină normală). */
function paint(material: MeshStandardMaterial, shade: number, color?: string) {
  if (color) material.color.set(color);
  else material.color.copy(material.userData.baseColor as Color);
  material.color.multiplyScalar(shade);
}

function forEachMesh(root: Object3D, fn: (mesh: Mesh, material: MeshStandardMaterial) => void) {
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh) fn(mesh, mesh.material as MeshStandardMaterial);
  });
}

function Pot({ soilColor: color, shade }: { soilColor: string; shade: number }) {
  const root = useOwnCopy(POT_URL);
  useLayoutEffect(() => {
    forEachMesh(root, (_, material) => {
      paint(material, shade, material.name === "soil" ? color : undefined);
      if (material.name === "pot_glass") {
        material.transparent = true;
        material.opacity = 0.16;
        material.depthWrite = false;
      }
    });
  }, [root, color, shade]);
  return <primitive object={root} />;
}

/** Peste `optHigh` pământul nu mai ține apa: apare un strat de apă deasupra, cu atât mai gros cu cât e mai ud. */
function Puddle({ moisture, shade }: { moisture: number; shade: number }) {
  const color = useMemo(() => new ThreeColor(PUDDLE_COLOR).multiplyScalar(shade), [shade]);
  const { optHigh, max } = FASOLE_CURVES.moisture;
  const t = Math.min(1, (moisture - optHigh) / (max - optHigh));
  if (t <= 0) return null;
  const depth = 0.004 + 0.006 * t;
  return (
    <group>
      {[1, POT_FRONT].map((flat, i) => (
        <mesh key={flat} position={[0, depth / 2, 0]} scale={[1, 1, flat]}>
          <cylinderGeometry args={[POT_RADIUS, POT_RADIUS, depth, 32, 1, false, (i === 0 ? 1 : -1) * (Math.PI / 2), Math.PI]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.25}
            transparent
            opacity={0.55 + 0.25 * t}
            roughness={0.08}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

function Soil({ moisture, shade }: { moisture: number; shade: number }) {
  const shown = useCalmMoisture(moisture);
  return (
    <>
      <Pot soilColor={soilColor(shown)} shade={shade} />
      <Puddle moisture={shown} shade={shade} />
    </>
  );
}

function Hotspot({ zone, position, label, onPick }: { zone: MicroZone; position: Point; label?: string; onPick: MicroPick }) {
  return (
    <Html position={position} center zIndexRange={[20, 10]}>
      <button
        type="button"
        className="micro-hotspot"
        aria-label={label ?? `${ZONE_LABEL[zone]} la microscop`}
        onClick={() => onPick(zone, new Vector3(...position))}
      >
        <span aria-hidden />
      </button>
    </Html>
  );
}

/** Planta se umbrește mai puțin decât ghiveciul: în dulap trebuie să se vadă că e palidă, nu maronie. */
const PLANT_SHADING = 0.4;

export default function PotPlant({ plant, growth, shade = 1, microZone, microLabel, onMicroPick }: {
  plant: PlantState;
  growth: PotGrowth;
  /** 1 = lumina scenei; mai puțin = ghiveci la întuneric (ex. în dulap) */
  shade?: number;
  /** Zona al cărei punct de microscop apare pe plantă (câte una, ca punctele să nu se suprapună) */
  microZone?: MicroZone;
  /** Ce spune punctul cititoarelor de ecran; implicit „… la microscop” */
  microLabel?: string;
  onMicroPick?: MicroPick;
}) {
  return (
    <group>
      <Soil moisture={plant.soilMoisture} shade={shade} />
      <ProceduralPlant plant={plant} growth={growth} shade={1 - (1 - shade) * PLANT_SHADING}>
        {(micro) => {
          const point = microZone && micro[microZone];
          return point && onMicroPick ? <Hotspot zone={microZone} label={microLabel} position={point.toArray()} onPick={onMicroPick} /> : null;
        }}
      </ProceduralPlant>
    </group>
  );
}
