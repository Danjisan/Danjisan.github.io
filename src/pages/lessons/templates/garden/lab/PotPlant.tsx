import { useLayoutEffect, useMemo } from "react";
import { Html, useGLTF } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import {
  Color as ThreeColor,
  DoubleSide,
  Plane,
  Vector3,
  type Color,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { FASOLE_CURVES } from "../engine/fasoleCurves";
import type { PlantState } from "../engine/types";
import { ZONE_LABEL, type MicroZone } from "../microscope/slides";
import { HEAP, HOLE_DEPTH, HOLE_RADIUS, HOLE_X } from "./soilGround";
import { useCalmMoisture } from "./calmLight";
import { POT_BOTTOM, POT_URL, mix, soilColor } from "./labModels";
import ProceduralPlant from "./ProceduralPlant";
import type { PotGrowth } from "./potTimeline";

/** Punctul atins e în coordonatele ghiveciului. */
export type MicroPick = (zone: MicroZone, point: Vector3) => void;

type Point = [number, number, number];

/** Ghiveciul cât îl pregătești de plantat; lipsă = plin, cu planta în el. */
export interface PotPrep {
  /** Cât pământ are, 0..1 */
  fill: number;
  /** Cât de adâncă e gropița, 0..1 */
  hole: number;
  /** Cât pământ scos stă lângă gropiță, 0..1 */
  heaps: number;
  /** Fără buza din față, ca să se vadă ce faci la suprafața pământului */
  open?: boolean;
  /** Bobul e în gropiță */
  seed: boolean;
}

/** Raza pământului la suprafață în `garden_pot_glass.glb` (`POT_R_TOP` din `tools/blender`) și cât e turtit în față (`POT_FRONT`). */
const POT_RADIUS = 0.073;
const POT_FRONT = 0.5;
/** Cât contează culoarea pământului față de cât e de ud */
const SOIL_TINT = 0.45;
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

/** Ghiveciul e mai strâmt jos: pământul puțin încape doar dacă se strânge și el. */
const NARROW = 0.86;

/** Se taie doar ce e și în față, și peste pământ (`clipIntersection`). */
const FRONT_LIP = [new Plane(new Vector3(0, 0, -1), 0.003), new Plane(new Vector3(0, -1, 0), -0.004)];

function Pot({ soilColor: color, shade, fill, open }: { soilColor: string; shade: number; fill: number; open: boolean }) {
  const gl = useThree((s) => s.gl);
  useLayoutEffect(() => {
    if (open) gl.localClippingEnabled = true;
  }, [gl, open]);
  const root = useOwnCopy(POT_URL);
  useLayoutEffect(() => {
    forEachMesh(root, (mesh, material) => {
      if (material.name.startsWith("soil")) {
        const wide = NARROW + (1 - NARROW) * fill;
        mesh.visible = fill > 0;
        mesh.scale.set(wide, Math.max(fill, 1e-3), wide);
        mesh.position.y = POT_BOTTOM * (1 - fill);
      }
      material.clippingPlanes = open ? FRONT_LIP : null;
      material.clipIntersection = open;
      material.needsUpdate = true;
      paint(material, shade, material.name === "soil" ? color : undefined);
      if (material.name === "pot_glass") {
        material.transparent = true;
        material.opacity = 0.16;
        material.depthWrite = false;
      }
    });
  }, [root, color, shade, fill, open]);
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

/** Gropița: tăiată în secțiunea din față și văzută de sus. Se umple de jos în sus. */
function Hole({ depth, color }: { depth: number; color: string }) {
  if (depth <= 0) return null;
  const radius = HOLE_RADIUS * Math.min(1, 0.4 + depth);
  return (
    <>
      <mesh position={[HOLE_X, 0.0005, 0.0007]} scale={[radius, HOLE_DEPTH * depth, 1]}>
        <circleGeometry args={[1, 28, Math.PI, Math.PI]} />
        <meshStandardMaterial color={color} roughness={1} />
      </mesh>
      <mesh position={[HOLE_X, 0.0034, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={radius}>
        <circleGeometry args={[1, 28]} />
        <meshStandardMaterial color={color} roughness={1} />
      </mesh>
    </>
  );
}

/** Grămăjoarele de pământ scos; pe măsură ce le împingi, se micșorează și vin spre gropiță. */
function Heaps({ size, color }: { size: number; color: string }) {
  if (size <= 0) return null;
  return [-1, 1].map((side) => (
    <group key={side} position={[HOLE_X + side * (HOLE_RADIUS + HEAP.radius * size), 0.002, 0]}>
      <mesh scale={[HEAP.radius * Math.sqrt(size), HEAP.height * size, HEAP.radius * Math.sqrt(size)]}>
        <icosahedronGeometry args={[1, 2]} />
        <meshStandardMaterial color={color} roughness={1} flatShading />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => {
        const a = 2.4 * i + side;
        const r = HEAP.radius * (0.35 + 0.12 * i) * Math.sqrt(size);
        return (
          <mesh key={i} position={[r * Math.cos(a), HEAP.height * size * Math.max(0.15, 0.95 - 0.13 * i), r * Math.sin(a)]} scale={0.0016 + 0.0007 * (i % 3)}>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={color} roughness={1} flatShading />
          </mesh>
        );
      })}
    </group>
  ));
}

function Soil({ moisture, shade, tint, prep }: { moisture: number; shade: number; tint?: string; prep?: PotPrep }) {
  const shown = useCalmMoisture(moisture);
  const color = tint ? mix(soilColor(shown), tint, SOIL_TINT) : soilColor(shown);
  return (
    <>
      <Pot soilColor={color} shade={shade} fill={prep?.fill ?? 1} open={prep?.open ?? false} />
      <Hole depth={prep?.hole ?? 0} color={mix(color, "#000000", 0.5)} />
      <Heaps size={prep?.heaps ?? 0} color={mix(color, "#000000", 0.12)} />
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

export default function PotPlant({ plant, growth, shade = 1, microZone, microLabel, onMicroPick, soilTint, prep }: {
  plant: PlantState;
  growth: PotGrowth;
  /** 1 = lumina scenei; mai puțin = ghiveci la întuneric (ex. în dulap) */
  shade?: number;
  /** Zona al cărei punct de microscop apare pe plantă (câte una, ca punctele să nu se suprapună) */
  microZone?: MicroZone;
  /** Ce spune punctul cititoarelor de ecran; implicit „… la microscop” */
  microLabel?: string;
  onMicroPick?: MicroPick;
  /** Culoarea felului de pământ; lipsă = pământ obișnuit */
  soilTint?: string;
  prep?: PotPrep;
}) {
  const drawn = (
    <ProceduralPlant plant={plant} growth={growth} shade={1 - (1 - shade) * PLANT_SHADING}>
      {(micro) => {
        const point = microZone && micro[microZone];
        return point && onMicroPick ? <Hotspot zone={microZone} label={microLabel} position={point.toArray()} onPick={onMicroPick} /> : null;
      }}
    </ProceduralPlant>
  );
  return (
    <group>
      <Soil moisture={plant.soilMoisture} shade={shade} tint={soilTint} prep={prep} />
      {(!prep || prep.seed) && drawn}
    </group>
  );
}
