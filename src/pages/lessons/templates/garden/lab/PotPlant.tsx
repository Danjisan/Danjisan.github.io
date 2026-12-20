import { useLayoutEffect, useMemo, useState } from "react";
import { Center, Html, useGLTF } from "@react-three/drei";
import {
  Color as ThreeColor,
  Matrix4,
  Quaternion,
  Vector3,
  type Color,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { FASOLE_CURVES } from "../engine/fasoleCurves";
import type { PlantState } from "../engine/types";
import { ZONE_LABEL, type MicroZone } from "../microscope/slides";
import {
  ALL_MODEL_URLS,
  CROWN_DEPTH,
  POT_URL,
  SEED_DEPTH,
  SEED_URL,
  microZonesFor,
  plantLook,
  plantModelFor,
  type PlantLook,
} from "./labModels";

/** Punctul atins e în coordonatele ghiveciului. */
export type MicroPick = (zone: MicroZone, point: Vector3) => void;

type Point = [number, number, number];

/** Interiorul ghiveciului din `garden_pot_glass.glb`: lățimea și adâncimea pământului, cu centrul pe Z (vezi `tools/blender`). */
const POT_WIDTH = 0.129;
const POT_DEPTH = 0.0355;
const POT_SOIL_Z = -0.0182;
const PUDDLE_COLOR = "#3f9be8";

for (const url of ALL_MODEL_URLS) useGLTF.preload(url);

/** Semința din `fasole_seed.glb` stă cu axa lungă pe Z; aici o culcăm pe sticlă (lungă pe X, subțire spre privitor). */
const SEED_ROTATION = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, 1), new Vector3(1, 0, 0)),
);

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

/** Obiectele cu numele dat din GLB (loader-ul poate adăuga sufixe), fără copiii lor cu același nume. */
function forEachNamed(root: Object3D, name: string, fn: (o: Object3D) => void) {
  root.traverse((o) => {
    if (o.name.startsWith(name) && !o.parent?.name.startsWith(name)) fn(o);
  });
}

function Pot({ soilColor, shade }: { soilColor: string; shade: number }) {
  const root = useOwnCopy(POT_URL);
  useLayoutEffect(() => {
    forEachMesh(root, (_, material) => {
      paint(material, shade, material.name === "soil" ? soilColor : undefined);
      if (material.name === "pot_glass") {
        material.transparent = true;
        material.opacity = 0.16;
        material.depthWrite = false;
      }
    });
  }, [root, soilColor, shade]);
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
    <mesh position={[0, depth / 2, POT_SOIL_Z]}>
      <boxGeometry args={[POT_WIDTH, depth, POT_DEPTH]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={0.25}
        transparent
        opacity={0.55 + 0.25 * t}
        roughness={0.08}
        depthWrite={false}
      />
    </mesh>
  );
}

interface Anchor {
  mesh: Mesh;
  index: number;
}

/**
 * Nodurile `hotspot_*` sunt puse pe planta nedeformată; le legăm de cel mai apropiat vârf al plantei,
 * ca markerul să urmeze frunza când planta se ofilește, se alungește sau e scalată.
 */
function findAnchors(root: Object3D, zones: MicroZone[]): Partial<Record<MicroZone, Anchor>> {
  root.updateMatrixWorld(true);
  const meshes: Mesh[] = [];
  forEachNamed(root, "fasole_plant", (o) =>
    o.traverse((c) => {
      if ((c as Mesh).isMesh) meshes.push(c as Mesh);
    }),
  );
  const anchors: Partial<Record<MicroZone, Anchor>> = {};
  const v = new Vector3();
  for (const zone of zones) {
    const node = root.getObjectByName(`hotspot_${zone}`);
    if (!node) continue;
    const target = node.getWorldPosition(new Vector3());
    let best = Infinity;
    for (const mesh of meshes) {
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const d = v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).distanceToSquared(target);
        if (d < best) {
          best = d;
          anchors[zone] = { mesh, index: i };
        }
      }
    }
  }
  return anchors;
}

function Hotspot({ zone, position, onPick }: { zone: MicroZone; position: Point; onPick: MicroPick }) {
  return (
    <Html position={position} center zIndexRange={[20, 10]}>
      <button
        type="button"
        className="micro-hotspot"
        aria-label={`${ZONE_LABEL[zone]} la microscop`}
        onClick={() => onPick(zone, new Vector3(...position))}
      >
        <span aria-hidden />
      </button>
    </Html>
  );
}

function Plant({ url, look, shade, zones, onPick }: {
  url: string;
  look: PlantLook;
  shade: number;
  zones: MicroZone[];
  onPick?: MicroPick;
}) {
  const root = useOwnCopy(url);
  const anchors = useMemo(() => findAnchors(root, ["leaf", "seed"]), [root]);
  const [points, setPoints] = useState<Partial<Record<MicroZone, Point>>>({});
  const showMarkers = onPick !== undefined;

  useLayoutEffect(() => {
    // Scalăm în jurul coletului, nu al solului, ca baza tulpinii să rămână lipită de rădăcini.
    forEachNamed(root, "fasole_plant", (o) => {
      o.scale.setScalar(look.plantScale);
      o.position.y = -CROWN_DEPTH * (1 - look.plantScale);
    });
    forEachNamed(root, "fasole_nodules", (o) => {
      o.visible = look.showNodules;
    });
    forEachMesh(root, (mesh, material) => {
      paint(material, shade, look.colors[material.name]);
      const dict = mesh.morphTargetDictionary;
      const influences = mesh.morphTargetInfluences;
      if (!dict || !influences) return;
      if (dict.wilt !== undefined) influences[dict.wilt] = look.wilt;
      if (dict.etiolated !== undefined) influences[dict.etiolated] = look.etiolated;
    });

    if (!showMarkers) return;
    root.updateMatrixWorld(true);
    const toRoot = root.matrixWorld.clone().invert();
    const next: Partial<Record<MicroZone, Point>> = {};
    for (const zone of Object.keys(anchors) as MicroZone[]) {
      const { mesh, index } = anchors[zone]!;
      const p = mesh.getVertexPosition(index, new Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(toRoot);
      next[zone] = [p.x, p.y, p.z];
    }
    setPoints(next);
  }, [root, look, shade, anchors, showMarkers]);

  return (
    <>
      <primitive object={root} />
      {onPick &&
        zones.map((zone) => {
          const p = points[zone];
          return p ? <Hotspot key={zone} zone={zone} position={p} onPick={onPick} /> : null;
        })}
    </>
  );
}

function Seed({ scale, shade, onPick }: { scale: number; shade: number; onPick?: MicroPick }) {
  const root = useOwnCopy(SEED_URL);
  useLayoutEffect(() => {
    forEachMesh(root, (_, material) => paint(material, shade));
  }, [root, shade]);
  return (
    <>
      <group position={[0, -SEED_DEPTH, 0]} quaternion={SEED_ROTATION} scale={scale}>
        <Center>
          <primitive object={root} />
        </Center>
      </group>
      {onPick && <Hotspot zone="seed" position={[0, -SEED_DEPTH, 0.004]} onPick={onPick} />}
    </>
  );
}

export default function PotPlant({ plant, shade = 1, microZone, onMicroPick }: {
  plant: PlantState;
  /** 1 = lumina scenei; mai puțin = ghiveci la întuneric (ex. în dulap) */
  shade?: number;
  /** Zona al cărei punct de microscop apare pe plantă (câte una, ca punctele să nu se suprapună) */
  microZone?: MicroZone;
  onMicroPick?: MicroPick;
}) {
  const look = useMemo(() => plantLook(plant), [plant]);
  const model = plantModelFor(plant);
  const zones = microZonesFor(plant).filter((z) => z === microZone);
  const onPick = zones.length > 0 ? onMicroPick : undefined;
  return (
    <group>
      <Pot soilColor={look.colors.soil} shade={shade} />
      <Puddle moisture={plant.soilMoisture} shade={shade} />
      {model ? (
        <Plant url={model.url} look={look} shade={shade} zones={zones} onPick={onPick} />
      ) : (
        <Seed scale={look.seedScale} shade={shade} onPick={onPick} />
      )}
    </group>
  );
}
