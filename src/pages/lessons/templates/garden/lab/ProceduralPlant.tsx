import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Center, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Quaternion,
  Vector3,
  type Mesh,
  type MeshStandardMaterial,
} from "three";
import type { PlantState } from "../engine/types";
import type { MicroZone } from "../microscope/slides";
import { PARTS_URL, SEED_URL, plantColors } from "./labModels";
import type { PotGrowth } from "./potTimeline";
import { mainAxis, plantShape, rootShape, type SeedCoat, type LeafLight, type PartName, type PlantPart, type TubePath } from "./plantShape";

useGLTF.preload(PARTS_URL);
useGLTF.preload(SEED_URL);

/** Toate tuburile (tulpină, codițe sau rădăcini) într-o singură geometrie, colorată pe vârfuri. */
function tubeGeometry(tubes: TubePath[], sides: number): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const tangent = new Vector3();
  const previous = new Vector3();
  const normal = new Vector3();
  const binormal = new Vector3();
  const turn = new Quaternion();
  const out = new Vector3();
  for (const { points, radii, colors: tint } of tubes) {
    const start = positions.length / 3;
    points.forEach((p, i) => {
      tangent.subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).normalize();
      if (i === 0) normal.set(0, 0, 1).addScaledVector(tangent, -tangent.z).normalize();
      else normal.applyQuaternion(turn.setFromUnitVectors(previous, tangent));
      previous.copy(tangent);
      binormal.crossVectors(tangent, normal);
      for (let k = 0; k < sides; k++) {
        const a = (2 * Math.PI * k) / sides;
        out.copy(normal).multiplyScalar(Math.cos(a)).addScaledVector(binormal, Math.sin(a));
        positions.push(p.x + out.x * radii[i], p.y + out.y * radii[i], p.z + out.z * radii[i]);
        normals.push(out.x, out.y, out.z);
        colors.push(tint[i].r, tint[i].g, tint[i].b);
        if (i > 0) {
          const a0 = start + (i - 1) * sides + k;
          const a1 = start + (i - 1) * sides + ((k + 1) % sides);
          index.push(a0, a1, a1 + sides, a0, a1 + sides, a0 + sides);
        }
      }
    });
    const last = start + (points.length - 1) * sides;
    for (let k = 1; k < sides - 1; k++) index.push(last, last + k, last + k + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  return geometry;
}

function Tubes({ tubes, sides, shade }: { tubes: TubePath[]; sides: number; shade: number }) {
  const geometry = useMemo(() => tubeGeometry(tubes, sides), [tubes, sides]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial vertexColors color={new Color(shade, shade, shade)} roughness={0.7} />
    </mesh>
  );
}

/** Prin frunză trece lumină verde-gălbuie: pe dos, cu soarele în spate, frunza strălucește în loc să fie neagră. */
const THROUGH_LEAF = new Color(1.15, 1, 0.5);
/** Piesele groase (cotiledoane, păstăi) nu lasă lumina să treacă. */
const THROUGH = new Set<PartName>(["part_leaf", "part_leaflet", "part_leaflet_left", "part_leaflet_right"]);

/** Petalele sunt subțiri: lumina trece prin ele spre ambele fețe, în culoarea lor, ca floarea să nu pară gri în umbră. */
const THROUGH_PETAL = 0.42;

function leafMaterial(source: Mesh, petal: boolean): MeshStandardMaterial {
  const material = (source.material as MeshStandardMaterial).clone();
  material.emissiveMap = material.map;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      petal
        ? "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb;"
        : "#include <emissivemap_fragment>\n  if (gl_FrontFacing) totalEmissiveRadiance = vec3(0.0);",
    );
  };
  // Programele cu alt cod în shader nu au voie să împartă același loc în cache.
  material.customProgramCacheKey = () => (petal ? "petal" : "leaf");
  return material;
}

/** Cât de repede ajunge din urmă o frunză care cade (s). */
const FALL_EASE_S = 0.25;

function Part({ part, source, color, shade, brightness }: {
  part: PlantPart;
  source: Mesh;
  color: string;
  shade: number;
  brightness: number;
}) {
  const petal = part.part === "part_flower";
  const material = useMemo(() => leafMaterial(source, petal), [source, petal]);
  useEffect(() => () => material.dispose(), [material]);
  const tint = useMemo(() => new Color(color).multiplyScalar(shade), [color, shade]);
  const glow = useMemo(
    () => petal ? tint.clone().multiplyScalar(THROUGH_PETAL * Math.sqrt(brightness)) : tint.clone().multiply(THROUGH_LEAF).multiplyScalar(THROUGH.has(part.part) ? 0.6 * Math.sqrt(brightness) : 0),
    [tint, part.part, petal, brightness],
  );
  // Simularea merge pe ore; o frunză care cade alunecă între ele, ca să nu sară.
  const ref = useRef<Mesh>(null);
  const { fallen, position, quaternion } = part;
  useLayoutEffect(() => {
    if (fallen) return;
    ref.current?.position.copy(position);
    ref.current?.quaternion.copy(quaternion);
  }, [fallen, position, quaternion]);
  useFrame((_, dt) => {
    if (!fallen || !ref.current) return;
    const t = 1 - Math.exp(-Math.min(dt, 0.1) / FALL_EASE_S);
    ref.current.position.lerp(position, t);
    ref.current.quaternion.slerp(quaternion, t);
  });
  return (
    <mesh
      ref={ref}
      geometry={source.geometry}
      material={material}
      material-color={tint}
      material-emissive={glow}
      scale={part.scale}
      morphTargetInfluences={part.morphs}
    />
  );
}

/** Coaja seminței, cu modelul seminței adevărate. */
function Coat({ coat, shade }: { coat: SeedCoat; shade: number }) {
  const { scene } = useGLTF(SEED_URL);
  const seed = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) mesh.material = (mesh.material as MeshStandardMaterial).clone();
    });
    return copy;
  }, [scene]);
  useLayoutEffect(() => {
    seed.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) (mesh.material as MeshStandardMaterial).color.setScalar(shade);
    });
  }, [seed, shade]);
  return (
    <group position={coat.position} quaternion={coat.quaternion} scale={coat.scale}>
      <Center>
        <primitive object={seed} />
      </Center>
    </group>
  );
}

/** Cât durează (s) până când frunzele ajung din urmă lumina. */
const LEAF_EASE_S = 0.6;

/** Simularea merge pe ore întregi; lumina alunecă între ele, ca frunzele să se întoarcă lin. */
function useEasedLight(target: LeafLight): LeafLight {
  const [light, setLight] = useState(target);
  useFrame((_, dt) => {
    const gap = Math.max(
      ...target.dir.map((v, i) => Math.abs(v - light.dir[i])),
      ...target.noon.map((v, i) => Math.abs(v - light.noon[i])),
      Math.abs(target.night - light.night),
    );
    if (gap === 0) return;
    if (gap < 0.004) return setLight(target);
    const t = 1 - Math.exp(-Math.min(dt, 0.1) / LEAF_EASE_S);
    const turn = (from: LeafLight["dir"], to: LeafLight["dir"]): LeafLight["dir"] => {
      const { x, y, z } = new Vector3(...from).lerp(new Vector3(...to), t).normalize();
      return [x, y, z];
    };
    setLight({ dir: turn(light.dir, target.dir), noon: turn(light.noon, target.noon), night: light.night + (target.night - light.night) * t });
  });
  return light;
}

/** Planta desenată din structura ei: crește continuu, nod cu nod. */
export default function ProceduralPlant({ plant, growth, shade, children }: {
  plant: PlantState;
  growth: PotGrowth;
  shade: number;
  /** Punctele de microscop, puse peste plantă */
  children?: (micro: Partial<Record<MicroZone, Vector3>>) => React.ReactNode;
}) {
  const { nodes } = useGLTF(PARTS_URL) as unknown as { nodes: Record<PartName, Mesh> };
  const { structure } = growth;
  const light = useEasedLight(growth.light);
  const colors = useMemo(() => plantColors(plant, structure.dry), [plant, structure.dry]);
  const shape = useMemo(() => plantShape(structure, plant, light), [structure, plant, light]);
  const roots = useMemo(
    () => rootShape(structure, plant, new Color(colors.root)),
    [structure, plant, colors.root],
  );
  const tubes = useMemo(() => {
    const axis = mainAxis(roots.tap, shape.stem);
    return axis ? [axis, ...shape.petioles] : shape.petioles;
  }, [roots, shape]);
  return (
    <group>
      {shape.coat && <Coat coat={shape.coat} shade={shade} />}
      <Tubes tubes={tubes} sides={8} shade={shade} />
      <Tubes tubes={roots.laterals} sides={5} shade={shade} />
      {roots.nodules.map((n, i) => (
        <mesh key={i} position={n.position} scale={n.radius}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color={new Color(colors.nodule).multiplyScalar(shade)} roughness={0.7} />
        </mesh>
      ))}
      {shape.parts.map((part) => (
        <Part
          key={part.key}
          part={part}
          source={nodes[part.part]}
          color={part.color || colors.cotyledon}
          shade={shade}
          brightness={growth.brightness}
        />
      ))}
      {children?.({ ...shape.micro, ...roots.micro })}
    </group>
  );
}
