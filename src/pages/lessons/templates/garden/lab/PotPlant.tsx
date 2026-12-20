import { useLayoutEffect, useMemo } from "react";
import { Center, useGLTF } from "@react-three/drei";
import { Matrix4, Quaternion, Vector3, type Mesh, type MeshStandardMaterial, type Object3D } from "three";
import type { PlantState } from "../engine/types";
import { ALL_MODEL_URLS, POT_URL, SEED_DEPTH, SEED_URL, plantLook, plantModelFor, type PlantLook } from "./labModels";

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
    return root;
  }, [scene]);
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

function Pot({ soilColor }: { soilColor: string }) {
  const root = useOwnCopy(POT_URL);
  useLayoutEffect(() => {
    forEachMesh(root, (_, material) => {
      if (material.name === "soil") material.color.set(soilColor);
      if (material.name === "pot_glass") {
        material.transparent = true;
        material.opacity = 0.16;
        material.depthWrite = false;
      }
    });
  }, [root, soilColor]);
  return <primitive object={root} />;
}

function Plant({ url, look }: { url: string; look: PlantLook }) {
  const root = useOwnCopy(url);
  useLayoutEffect(() => {
    forEachNamed(root, "fasole_plant", (o) => o.scale.setScalar(look.plantScale));
    forEachNamed(root, "fasole_nodules", (o) => {
      o.visible = look.showNodules;
    });
    forEachMesh(root, (mesh, material) => {
      const color = look.colors[material.name];
      if (color) material.color.set(color);
      const dict = mesh.morphTargetDictionary;
      const influences = mesh.morphTargetInfluences;
      if (!dict || !influences) return;
      if (dict.wilt !== undefined) influences[dict.wilt] = look.wilt;
      if (dict.etiolated !== undefined) influences[dict.etiolated] = look.etiolated;
    });
  }, [root, look]);
  return <primitive object={root} />;
}

function Seed({ scale }: { scale: number }) {
  const root = useOwnCopy(SEED_URL);
  return (
    <group position={[0, -SEED_DEPTH, 0]} quaternion={SEED_ROTATION} scale={scale}>
      <Center>
        <primitive object={root} />
      </Center>
    </group>
  );
}

export default function PotPlant({ plant }: { plant: PlantState }) {
  const look = useMemo(() => plantLook(plant), [plant]);
  const model = plantModelFor(plant);
  return (
    <group>
      <Pot soilColor={look.colors.soil} />
      {model ? <Plant url={model.url} look={look} /> : <Seed scale={look.seedScale} />}
    </group>
  );
}
