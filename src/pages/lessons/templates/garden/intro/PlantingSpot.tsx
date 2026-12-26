import { useEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DodecahedronGeometry,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  Vector3,
  type Mesh,
  type Texture,
} from "three";
import { clamp01 } from "../engine/curves";
import { SEED_URL } from "../lab/labModels";
import { hash, noise, soilHeight } from "./soil";
import { SOIL_TILE, soilTint } from "./soilGeometry";

/**
 * Gropița în care cade un bob și peste care se închide pământul. Cine o folosește dă cât a căzut bobul și cât
 * e acoperit: în intro vin din timp, iar în Grădina mea pot veni din mâna elevului.
 */
export interface Planting {
  /** 0 = bobul e sus, 1 = e pe fundul gropiței */
  drop: number;
  /** 0 = gropiță deschisă, 1 = pământul e la loc */
  cover: number;
}

const RADIUS = 0.105;
const RINGS = 34;
const SECTORS = 60;
const DEPTH = 0.034;
const CRUMBS = 320;
/** Primii bulgări sunt pe buza gropiței; restul, risipiți în jur, unde altfel pământul s-ar vedea neted de aproape */
const LOOSE = 90;
const FALL_FROM = 0.24;
/** Bobul e puțin mai mare decât în realitate, ca să se vadă pe telefon */
export const BEAN_SCALE = 1.35;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Cât se abate pământul față de nivelul grădinii, la distanța `r` de mijloc. */
function digHeight(r: number, angle: number, cover: number): number {
  const wobble = 1 + 0.22 * (noise(4 + 2 * Math.cos(angle), 4 + 2 * Math.sin(angle)) - 0.5);
  const q = r / wobble;
  const hole = -DEPTH * (1 - smooth(clamp01((q - 0.009) / 0.024)));
  const rim = 0.013 * Math.exp(-(((q - 0.044) / 0.013) ** 2));
  const mound = 0.007 * Math.exp(-((q / 0.034) ** 2));
  // Pământul vine dinspre margine spre mijloc
  const closed = smooth(clamp01(cover * 1.7 - 0.7 * clamp01(1 - q / 0.045)));
  return (hole + rim) * (1 - closed) + mound * closed;
}

const fine = (x: number, z: number) => 0.005 * (noise(x * 120, z * 120) - 0.5) + 0.0025 * (noise(x * 300, z * 300) - 0.5);

function patchGeometry(at: Vector3): BufferGeometry {
  const count = (RINGS + 1) * SECTORS;
  const position = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const color = new Float32Array(count * 3);
  const index: number[] = [];
  const c = new Color();
  for (let i = 0; i <= RINGS; i++) {
    for (let k = 0; k < SECTORS; k++) {
      const v = i * SECTORS + k;
      const r = (i / RINGS) * RADIUS;
      const a = (k / SECTORS) * 2 * Math.PI;
      const x = at.x + r * Math.cos(a);
      const z = at.z + r * Math.sin(a);
      position.set([x, 0, z], v * 3);
      uv.set([x / SOIL_TILE, z / SOIL_TILE], v * 2);
      // Pământul răscolit e proaspăt: mai închis și mai pestriț
      soilTint(x, z, [at], c).multiplyScalar(0.72 + 0.28 * smooth(clamp01((r - 0.03) / 0.05)) + 0.3 * (noise(x * 260, z * 260) - 0.5));
      color.set([c.r, c.g, c.b], v * 3);
      if (i === 0) continue;
      const next = i * SECTORS + ((k + 1) % SECTORS);
      index.push(v - SECTORS, next, v, v - SECTORS, next - SECTORS, next);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("uv", new BufferAttribute(uv, 2));
  geometry.setAttribute("color", new BufferAttribute(color, 3));
  geometry.setIndex(index);
  return geometry;
}

function shapePatch(geometry: BufferGeometry, cover: number) {
  const p = geometry.attributes.position;
  for (let v = 0; v < p.count; v++) {
    const x = p.getX(v);
    const z = p.getZ(v);
    const r = (Math.floor(v / SECTORS) / RINGS) * RADIUS;
    // Marginea intră puțin sub pământul din jur, ca să nu se vadă îmbinarea
    const edge = smooth(clamp01((r - 0.075) / 0.03));
    const a = ((v % SECTORS) / SECTORS) * 2 * Math.PI;
    p.setY(v, soilHeight(x, z) + digHeight(r, a, cover) + fine(x, z) * (1 - edge) + 0.002 - 0.009 * edge);
  }
  p.needsUpdate = true;
  geometry.computeVertexNormals();
}

const o = new Object3D();

/** Bulgării de pe margine se rostogolesc peste bob. */
function rollCrumbs(mesh: InstancedMesh, at: Vector3, cover: number) {
  for (let i = 0; i < CRUMBS; i++) {
    const a = 2 * Math.PI * hash(i, 1, 5);
    const from = i < LOOSE ? 0.036 + 0.036 * hash(i, 2, 5) : 0.05 + 0.2 * hash(i, 2, 5);
    const stays = i >= LOOSE || i % 4 === 0;
    const t = stays ? 0 : smooth(clamp01(cover * 1.9 - 0.9 * hash(i, 3, 5)));
    const r = from + (0.034 * hash(i, 4, 5) - from) * t;
    const x = at.x + r * Math.cos(a);
    const z = at.z + r * Math.sin(a);
    const size = 0.0016 + 0.0042 * hash(i, 5, 5) ** 2;
    o.position.set(x, soilHeight(x, z) + digHeight(r, a, cover) + size * 0.6 + 0.012 * Math.sin(Math.PI * t), z);
    o.rotation.set(6 * hash(i, 6, 5) + 7 * t, 6 * hash(i, 7, 5), 5 * t);
    o.scale.set(size * 1.3, size, size);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

/** Bobul din lecții, ca geometrie centrată și material. */
export function useBean() {
  const { scene } = useGLTF(SEED_URL);
  const bean = useMemo(() => {
    let found: Mesh | null = null;
    scene.traverse((part) => {
      if ((part as Mesh).isMesh) found = part as Mesh;
    });
    const source = found as unknown as Mesh;
    // Culcat, cu lungimea pe X
    return { geometry: source.geometry.clone().center().rotateY(Math.PI / 2), material: source.material };
  }, [scene]);
  useEffect(() => () => bean.geometry.dispose(), [bean]);
  return bean;
}

export default function PlantingSpot({ at, grain, planting }: {
  at: Vector3;
  grain: Texture;
  planting: () => Planting;
}) {
  const bean = useBean();
  const falling = useRef<Mesh>(null);
  const shaped = useRef(-1);
  const parts = useMemo(() => {
    const crumbs = new InstancedMesh(new DodecahedronGeometry(1, 0), new MeshLambertMaterial({ flatShading: true }), CRUMBS);
    const c = new Color();
    for (let i = 0; i < CRUMBS; i++) crumbs.setColorAt(i, c.set("#7c573a").multiplyScalar(0.7 + 0.5 * hash(i, 8, 5)));
    crumbs.frustumCulled = false;
    crumbs.castShadow = crumbs.receiveShadow = true;
    return { patch: patchGeometry(at), crumbs };
  }, [at]);
  useEffect(() => {
    shaped.current = -1;
    return () => {
      parts.patch.dispose();
      parts.crumbs.geometry.dispose();
      (parts.crumbs.material as MeshLambertMaterial).dispose();
      parts.crumbs.dispose();
    };
  }, [parts]);

  useFrame(() => {
    const { drop, cover } = planting();
    if (shaped.current !== cover) {
      shaped.current = cover;
      shapePatch(parts.patch, cover);
      rollCrumbs(parts.crumbs, at, cover);
    }
    const mesh = falling.current;
    if (!mesh) return;
    // Cade tot mai repede, apoi mai saltă o dată, puțin
    const fall = clamp01(drop / 0.72);
    const hop = clamp01((drop - 0.72) / 0.28);
    const floor = at.y - DEPTH + 0.004;
    mesh.position.set(
      at.x + 0.004 * smooth(hop),
      floor + FALL_FROM * (1 - fall ** 2) + 0.007 * 4 * hop * (1 - hop),
      at.z,
    );
    mesh.rotation.set(0.5 * (1 - fall) + 0.25 * hop, 0.5 + 1.6 * fall, 3.4 * (1 - fall));
    mesh.visible = cover < 1;
  });

  return (
    <>
      <mesh geometry={parts.patch} receiveShadow frustumCulled={false}>
        <meshLambertMaterial vertexColors map={grain} bumpMap={grain} bumpScale={3} />
      </mesh>
      <primitive object={parts.crumbs} />
      <mesh ref={falling} geometry={bean.geometry} material={bean.material} scale={BEAN_SCALE} castShadow receiveShadow />
    </>
  );
}
