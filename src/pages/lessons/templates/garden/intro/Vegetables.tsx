import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  DoubleSide,
  InstancedMesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Object3D,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import { ease } from "./introTimeline";
import { ROW_GAP, hash, soilHeight, type Bed } from "./soil";
import { TOMATOES, carrot, lettuce, stake, tomatoCalyx, tomatoFruit, tomatoPlant } from "./vegetableShapes";

/** Stratul din fața fasolei, unde la final cresc roșii, morcovi și salată. */
export const VEGETABLE_BED: Bed = { left: -1, right: 1, front: 2.16, back: 0.58 };

type Kind = "tomato" | "carrot" | "green" | "red";
interface Row {
  /** Al câtelea rând, numărat din fața fasolei */
  row: number;
  gap: number;
  /** Când pornește (s) */
  start: number;
  kinds: Kind[];
}
const ROWS: Row[] = [
  { row: 3, gap: 0.27, start: 0, kinds: ["tomato"] },
  { row: 4.5, gap: 0.095, start: 0.6, kinds: ["carrot"] },
  { row: 5.5, gap: 0.095, start: 0.8, kinds: ["carrot"] },
  { row: 6.5, gap: 0.21, start: 1.3, kinds: ["green", "red"] },
  { row: 7.3, gap: 0.21, start: 1.5, kinds: ["red", "green"] },
];

interface Spot {
  kind: Kind;
  position: Vector3;
  turn: number;
  size: number;
  start: number;
}
const SPOTS: Spot[] = ROWS.flatMap(({ row, gap, start, kinds }, r) => {
  const count = Math.floor(1.76 / gap);
  return Array.from({ length: count }, (_, i) => {
    const x = (i - (count - 1) / 2) * gap + 0.02 * (hash(i, r, 3) - 0.5);
    const z = row * ROW_GAP + 0.02 * (hash(i, r, 4) - 0.5);
    return {
      kind: kinds[i % kinds.length],
      position: new Vector3(x, soilHeight(x, z), z),
      turn: 6.28 * hash(i, r, 5),
      size: 0.9 + 0.22 * hash(i, r, 6),
      start: start + 0.45 * hash(i, r, 7),
    };
  });
});
export const VEGETABLE_PLANTS = SPOTS.map((s) => s.position);

const GREEN = new Color("#8fb84a");
const RED = new Color("#d5301f");

function build() {
  const leafy = () => new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, emissive: "#24380f", emissiveIntensity: 0.55 });
  const of = (kind: Kind) => SPOTS.filter((s) => s.kind === kind);
  const instances = (geometry: BufferGeometry, material: Material, count: number) => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  };
  const tomatoes = of("tomato");
  const fruits = tomatoes.length * TOMATOES.length;
  const plants = [
    { spots: tomatoes, mesh: instances(tomatoPlant(), leafy(), tomatoes.length) },
    { spots: of("carrot"), mesh: instances(carrot(), leafy(), of("carrot").length) },
    { spots: of("green"), mesh: instances(lettuce(false), leafy(), of("green").length) },
    { spots: of("red"), mesh: instances(lettuce(true), leafy(), of("red").length) },
  ];
  const stakes = instances(stake(), new MeshLambertMaterial({ vertexColors: true }), tomatoes.length);
  const fruit = instances(tomatoFruit(), new MeshStandardMaterial({ roughness: 0.32 }), fruits);
  const calyx = instances(tomatoCalyx(), leafy(), fruits);
  for (const { spots, mesh } of plants) {
    spots.forEach((_, i) => mesh.setColorAt(i, new Color().setScalar(0.88 + 0.26 * hash(i, 1, 11))));
  }
  return { tomatoes, plants, stakes, fruit, calyx, meshes: [...plants.map((p) => p.mesh), stakes, fruit, calyx] };
}

const o = new Object3D();
const place = new Vector3();
const UP = new Vector3(0, 1, 0);
const ripeColor = new Color();

/** `time()` = secunde de când începe să crească stratul; înainte de 0 nu se vede nimic. */
export default function Vegetables({ time }: { time: () => number }) {
  const parts = useMemo(build, []);
  useEffect(
    () => () => {
      for (const mesh of parts.meshes) {
        mesh.geometry.dispose();
        (mesh.material as Material).dispose();
        mesh.dispose();
      }
    },
    [parts],
  );

  useFrame(({ clock }) => {
    const now = time();
    const visible = now > 0;
    for (const mesh of parts.meshes) mesh.visible = visible;
    if (!visible) return;
    const wind = clock.elapsedTime;
    const sway = (s: Spot) => 0.02 * Math.sin(wind * 1.1 + s.turn * 3);
    for (const { spots, mesh } of parts.plants) {
      spots.forEach((s, i) => {
        const up = ease(now, s.start, s.start + 1.5);
        const wide = ease(now, s.start + 0.1, s.start + 1.9);
        o.position.copy(s.position);
        o.rotation.set(sway(s), s.turn, sway(s) * 0.7);
        o.scale.set(s.size * wide, s.size * up, s.size * wide);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    parts.tomatoes.forEach((s, i) => {
      o.position.copy(s.position);
      o.rotation.set(0, s.turn, 0);
      // Aracii sunt acolo înaintea plantelor
      o.scale.setScalar(ease(now, -0.01, 0.6));
      o.updateMatrix();
      parts.stakes.setMatrixAt(i, o.matrix);
      TOMATOES.forEach((t, k) => {
        const n = i * TOMATOES.length + k;
        const born = s.start + 1.1 + 0.09 * k;
        o.position.copy(place.copy(t.position).multiplyScalar(s.size).applyAxisAngle(UP, s.turn)).add(s.position);
        o.rotation.set(0, k, 0);
        o.scale.setScalar(Math.max(1e-5, t.radius * s.size * ease(now, born, born + 0.8)));
        o.updateMatrix();
        parts.fruit.setMatrixAt(n, o.matrix);
        parts.calyx.setMatrixAt(n, o.matrix);
        parts.fruit.setColorAt(n, ripeColor.lerpColors(GREEN, RED, t.ripe * ease(now, born + 0.3, born + 1.5)));
      });
    });
    for (const mesh of [parts.stakes, parts.fruit, parts.calyx]) mesh.instanceMatrix.needsUpdate = true;
    if (parts.fruit.instanceColor) parts.fruit.instanceColor.needsUpdate = true;
  });

  return (
    <>
      {parts.meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}
