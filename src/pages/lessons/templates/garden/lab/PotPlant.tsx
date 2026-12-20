import { useLayoutEffect, useMemo } from "react";
import { Center, useGLTF } from "@react-three/drei";
import { Matrix4, Quaternion, Vector3, type Color, type Mesh, type MeshStandardMaterial, type Object3D } from "three";
import type { PlantState } from "../engine/types";
import {
  ALL_MODEL_URLS,
  CROWN_DEPTH,
  POT_URL,
  SEED_DEPTH,
  SEED_URL,
  plantLook,
  plantModelFor,
  type PlantLook,
} from "./labModels";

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

function Plant({ url, look, shade }: { url: string; look: PlantLook; shade: number }) {
  const root = useOwnCopy(url);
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
  }, [root, look, shade]);
  return <primitive object={root} />;
}

function Seed({ scale, shade }: { scale: number; shade: number }) {
  const root = useOwnCopy(SEED_URL);
  useLayoutEffect(() => {
    forEachMesh(root, (_, material) => paint(material, shade));
  }, [root, shade]);
  return (
    <group position={[0, -SEED_DEPTH, 0]} quaternion={SEED_ROTATION} scale={scale}>
      <Center>
        <primitive object={root} />
      </Center>
    </group>
  );
}

export default function PotPlant({ plant, shade = 1 }: {
  plant: PlantState;
  /** 1 = lumina scenei; mai puțin = ghiveci la întuneric (ex. în dulap) */
  shade?: number;
}) {
  const look = useMemo(() => plantLook(plant), [plant]);
  const model = plantModelFor(plant);
  return (
    <group>
      <Pot soilColor={look.colors.soil} shade={shade} />
      {model ? <Plant url={model.url} look={look} shade={shade} /> : <Seed scale={look.seedScale} shade={shade} />}
    </group>
  );
}
