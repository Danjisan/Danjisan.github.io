import { useEffect, useMemo } from "react";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DodecahedronGeometry,
  DoubleSide,
  InstancedMesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  Path,
  Shape,
  ShapeGeometry,
  type Material,
  type Texture,
  type Vector3,
} from "three";
import { grainTexture, hash, soilHeight, type Bed } from "./soil";
import { soilGeometry } from "./soilGeometry";

const CLODS = 900;
const TUFTS = 1500;
/** Cât de des se repetă textura (m) */
const GRASS_TILE = 0.7;
const GRASS_Y = -0.035;

/** Iarba, cu loc decupat pentru pământul săpat, ca să nu iasă prin șanțuri. */
function lawnGeometry(beds: Bed[]): BufferGeometry {
  const under = 0.05;
  const far = 30;
  const lawn = new Shape().moveTo(-far, -far).lineTo(far, -far).lineTo(far, far).lineTo(-far, far);
  // Forma e în plan vertical: y devine -z după rotire
  for (const { left, right, front, back } of beds) {
    const [x0, x1, y0, y1] = [left + under, right - under, -front + under, -back - under];
    lawn.holes.push(new Path().moveTo(x0, y0).lineTo(x0, y1).lineTo(x1, y1).lineTo(x1, y0));
  }
  return new ShapeGeometry(lawn).rotateX(-Math.PI / 2);
}

/** Bulgări și pietricele, mai mulți în șanțuri, unde se rostogolesc. */
function clods(bed: Bed): InstancedMesh {
  const mesh = new InstancedMesh(new DodecahedronGeometry(1, 0), new MeshLambertMaterial({ flatShading: true }), CLODS);
  const o = new Object3D();
  const c = new Color();
  for (let i = 0; i < CLODS; i++) {
    const x = bed.left + 0.05 + hash(i, 1, 1) * (bed.right - bed.left - 0.1);
    // Aproape de privitor se văd mai bine, deci acolo punem mai mulți
    const z = bed.front - 0.05 - hash(i, 2, 1) ** 1.5 * (bed.front - bed.back - 0.1);
    const size = 0.0035 + 0.013 * hash(i, 3, 1) ** 3;
    o.position.set(x, soilHeight(x, z) + size * 0.25, z);
    o.rotation.set(6 * hash(i, 4, 1), 6 * hash(i, 5, 1), 0);
    o.scale.set(size * (1 + 0.5 * hash(i, 6, 1)), size * 0.75, size);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, c.set(hash(i, 7, 1) > 0.93 ? "#a99f92" : "#7c573a").multiplyScalar(0.75 + 0.5 * hash(i, 8, 1)));
  }
  return mesh;
}

/** Smocuri de iarbă în jurul pământului săpat, dese aproape de el. */
function tufts({ area: bed, hole }: DugBed, others: Bed[]): InstancedMesh {
  const blades = new BufferGeometry();
  const points: number[] = [];
  for (let b = 0; b < 5; b++) {
    const a = b * 1.26;
    const [x, z] = [Math.cos(a) * 0.25, Math.sin(a) * 0.25];
    points.push(x - 0.09 * Math.sin(a), 0, z + 0.09 * Math.cos(a), x + 0.09 * Math.sin(a), 0, z - 0.09 * Math.cos(a), x * 2.6, 0.75 + 0.3 * hash(b, 1), z * 2.6);
  }
  blades.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  const mesh = new InstancedMesh(blades, new MeshBasicMaterial({ side: DoubleSide }), TUFTS);
  const o = new Object3D();
  const c = new Color();
  const [w, d] = [bed.right - bed.left, bed.front - bed.back];
  for (let i = 0; i < TUFTS; i++) {
    // Un punct pe conturul dreptunghiului, dat în afară; în față mai puțin, că acolo trece camera
    const along = hash(i, 2, 2) * 2 * (w + d);
    const away = (along < w ? 0.16 : 0.8) * hash(i, 1, 2) ** 2 - 0.01;
    const [x, z] =
      along < w ? [bed.left + along, bed.front + away]
      : along < w + d ? [bed.right + away, bed.front - (along - w)]
      : along < 2 * w + d ? [bed.right - (along - w - d), bed.back - away]
      : [bed.left - away, bed.back + (along - 2 * w - d)];
    // În fața gropiței iarba e călcată, ca să se vadă bobul
    const trodden = hole && z > hole.z && Math.abs(x - hole.x - 0.03) < 0.15;
    const dug = others.some((b) => x > b.left && x < b.right && z < b.front && z > b.back);
    const size = dug ? 0 : trodden ? 0.012 : 0.035 + 0.05 * hash(i, 3, 2);
    o.position.set(x + 0.03 * (hash(i, 6, 2) - 0.5), GRASS_Y, z + 0.03 * (hash(i, 7, 2) - 0.5));
    o.rotation.set(0, 6 * hash(i, 4, 2), 0);
    o.scale.set(size * 0.6, size, size * 0.6);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, c.set("#8fbf60").lerp(new Color("#5d9440"), hash(i, 5, 2)));
  }
  return mesh;
}

export interface DugBed {
  area: Bed;
  /** Unde sunt plantele: acolo pământul e udat */
  plants: Vector3[];
  /** Loc lăsat pentru `PlantingSpot` */
  hole?: Vector3;
}

export default function GardenGround({ beds, grain }: { beds: DugBed[]; grain: Texture }) {
  const parts = useMemo(() => {
    const grass = grainTexture("grass");
    grass.repeat.setScalar(1 / GRASS_TILE);
    return {
      grass,
      lawn: lawnGeometry(beds.map((b) => b.area)),
      soils: beds.map((b) => soilGeometry(b.area, b.plants, b.hole)),
      extras: beds.flatMap((b) => [clods(b.area), tufts(b, beds.filter((o) => o !== b).map((o) => o.area))]),
    };
  }, [beds]);
  useEffect(
    () => () => {
      parts.soils.forEach((s) => s.dispose());
      parts.lawn.dispose();
      parts.grass.dispose();
      for (const mesh of parts.extras) {
        mesh.geometry.dispose();
        (mesh.material as Material).dispose();
        mesh.dispose();
      }
    },
    [parts],
  );
  return (
    <>
      {beds.map(({ area }, i) => (
        <group key={i}>
          {/* Fundul săpăturii: fără el, pe margine s-ar vedea cerul prin crăpătura dintre pământ și iarbă */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(area.left + area.right) / 2, -0.13, (area.front + area.back) / 2]}>
            <planeGeometry args={[area.right - area.left + 1, area.front - area.back + 1]} />
            <meshLambertMaterial color="#4a3020" />
          </mesh>
          <mesh geometry={parts.soils[i]} receiveShadow>
            <meshLambertMaterial vertexColors map={grain} bumpMap={grain} bumpScale={3} />
          </mesh>
        </group>
      ))}
      <mesh geometry={parts.lawn} position={[0, GRASS_Y - 0.004, 0]} receiveShadow>
        <meshLambertMaterial color="#9cc974" map={parts.grass} />
      </mesh>
      {parts.extras.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} receiveShadow />
      ))}
    </>
  );
}
