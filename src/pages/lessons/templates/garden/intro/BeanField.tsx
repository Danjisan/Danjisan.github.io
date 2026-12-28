import { useEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Mesh,
  type MeshStandardMaterial,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { vary } from "../engine/variation";
import { PARTS_URL } from "../lab/labModels";
import type { PartName } from "../lab/plantShape";
import { COLUMN_GAP, ROW_GAP, soilHeight, type FieldLayout } from "./soil";
import { TUBE_POINTS, TUBE_STRIDE, growPlant, pieceAt, sizeAt, type PlantTrack } from "./fieldGrowth";

/**
 * O grădină de fasole care crește. Câteva plante sunt calculate, iar restul sunt copii ale lor, rotite
 * și puțin mai mari sau mai mici. Toate frunzele de un fel se desenează deodată (`InstancedMesh`).
 */

const SEEDS = [1, 7, 21, 34, 55, 89];
/** Nu răsar toate deodată: cu cât (din toată creșterea) întârzie fiecare fel de plantă */
const LATE = [0, 0.05, 0.02, 0.09, 0.04, 0.07];

export interface PlantSpot {
  variant: number;
  position: Vector3;
  turn: number;
  size: number;
  phase: number;
  /** Nuanța proprie, ca plantele vecine să se deosebească */
  tint: Color;
}

export function layOut({ columns, rows }: FieldLayout): PlantSpot[] {
  return Array.from({ length: columns * rows }, (_, i) => {
    const row = Math.floor(i / columns);
    const column = i % columns;
    // Rândurile sunt decalate, ca plantele să nu se acopere una pe alta
    const x = (column - (columns - 1) / 2 + (row % 2 ? 0.25 : -0.25)) * COLUMN_GAP + 0.04 * vary(i + 1, "x");
    const z = -row * ROW_GAP + 0.025 * vary(i + 1, "z");
    const light = 1 + 0.2 * vary(i + 1, "light");
    const warm = 0.13 * vary(i + 1, "warm");
    return {
      variant: (column * 5 + row * 2) % SEEDS.length,
      position: new Vector3(x, soilHeight(x, z) + 0.004, z),
      turn: Math.PI * vary(i + 1, "turn"),
      size: 1 + 0.16 * vary(i + 1, "size"),
      phase: 3 * vary(i + 1, "sway"),
      tint: new Color(light * (1 + warm), light, light * (1 - warm)),
    };
  });
}

const SIDES = 4;

/** Tulpina și codițele unei plante, într-o geometrie care se rescrie pe măsură ce crește. */
function tubeGeometry(track: PlantTrack): BufferGeometry {
  const rings = track.tubes.length * TUBE_POINTS;
  const geometry = new BufferGeometry();
  const colors = new Float32Array(rings * SIDES * 3);
  const index: number[] = [];
  track.tubes.forEach(({ color }, n) => {
    for (let i = 0; i < TUBE_POINTS; i++) {
      const ring = (n * TUBE_POINTS + i) * SIDES;
      for (let k = 0; k < SIDES; k++) {
        colors.set([color.r, color.g, color.b], (ring + k) * 3);
        if (i === 0) continue;
        const a = ring - SIDES + k;
        const b = ring - SIDES + ((k + 1) % SIDES);
        index.push(a, b, b + SIDES, a, b + SIDES, a + SIDES);
      }
    }
  });
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(rings * SIDES * 3), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(rings * SIDES * 3), 3));
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.setIndex(index);
  return geometry;
}

const tangent = new Vector3();
const across = new Vector3();
const around = new Vector3();
const SIDE = new Vector3(0.31, 0.02, 0.95).normalize();
const ring = new Float32Array(TUBE_STRIDE);

function growTubes(geometry: BufferGeometry, track: PlantTrack, t: number) {
  const position = geometry.attributes.position as BufferAttribute;
  const normal = geometry.attributes.normal as BufferAttribute;
  const at = t * (track.frames - 1);
  const f = Math.min(track.frames - 2, Math.floor(at));
  const mix = at - f;
  let v = 0;
  for (const { values } of track.tubes) {
    const a = f * TUBE_STRIDE;
    for (let i = 0; i < TUBE_STRIDE; i++) ring[i] = values[a + i] + (values[a + TUBE_STRIDE + i] - values[a + i]) * mix;
    for (let i = 0; i < TUBE_POINTS; i++) {
      const p = i * 4;
      const next = Math.min(TUBE_POINTS - 1, i + 1) * 4;
      const before = Math.max(0, i - 1) * 4;
      tangent.set(ring[next] - ring[before], ring[next + 1] - ring[before + 1], ring[next + 2] - ring[before + 2]);
      across.crossVectors(tangent, SIDE).normalize();
      around.crossVectors(tangent, across).normalize();
      for (let k = 0; k < SIDES; k++, v++) {
        const cos = Math.cos((k * 2 * Math.PI) / SIDES);
        const sin = Math.sin((k * 2 * Math.PI) / SIDES);
        const x = across.x * cos + around.x * sin;
        const y = across.y * cos + around.y * sin;
        const z = across.z * cos + around.z * sin;
        const r = ring[p + 3];
        position.setXYZ(v, ring[p] + x * r, ring[p + 1] + y * r, ring[p + 2] + z * r);
        normal.setXYZ(v, x, y, z);
      }
    }
  }
  position.needsUpdate = true;
  normal.needsUpdate = true;
}

/** Înălțimea vârfului tulpinii la vârsta `t` */
function topAt(track: PlantTrack, t: number): number {
  const { values } = track.tubes[0];
  const at = t * (track.frames - 1);
  const f = Math.min(track.frames - 2, Math.floor(at));
  const tip = (frame: number) => values[(frame + 1) * TUBE_STRIDE - 3];
  return tip(f) + (tip(f + 1) - tip(f)) * (at - f);
}

/** Păstaie simplă, lungă de 1 pe X, curbată ca piesa din lecții. */
export function simplePod(): BufferGeometry {
  const pod = new SphereGeometry(0.5, 6, 6).rotateZ(Math.PI / 2).scale(1, 0.12, 0.08).translate(0.5, 0, 0);
  const p = pod.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - 0.2 * Math.max(0, p.getX(i)) ** 2.5);
  pod.computeVertexNormals();
  return pod;
}

/** Floare de fasole simplă, cu gura spre X: petala mare ridicată în spate, două aripi și luntrița în față. */
function simpleFlower(): BufferGeometry {
  const petal = (sx: number, sy: number, sz: number) => new SphereGeometry(1, 6, 4).scale(sx, sy, sz);
  return mergeGeometries([
    petal(0.08, 0.42, 0.42).rotateZ(0.35).translate(0.35, 0.3, 0),
    petal(0.3, 0.2, 0.07).rotateY(0.45).translate(0.6, 0.02, -0.14),
    petal(0.3, 0.2, 0.07).rotateY(-0.45).translate(0.6, 0.02, 0.14),
    petal(0.24, 0.11, 0.09).translate(0.45, -0.1, 0),
  ]);
}

/** Calculul unei plante ține mai mult, deci se face o singură dată. */
const tracks = new Map<number, PlantTrack>();
function trackOf(seed: number): PlantTrack {
  const track = tracks.get(seed) ?? growPlant(seed);
  tracks.set(seed, track);
  return track;
}

type FieldPart = Exclude<PartName, "part_cotyledon">;
const PARTS: FieldPart[] = ["part_leaf", "part_leaflet", "part_leaflet_left", "part_leaflet_right", "part_flower", "part_pod"];
const PETAL = new Color("#cf97dd");

function buildField(spots: PlantSpot[], nodes: Record<PartName, Mesh>) {
  const placed = Object.fromEntries(PARTS.map((p) => [p, 0])) as Record<FieldPart, number>;
  // Doar felurile de plante care chiar apar
  const variants = SEEDS.flatMap((seed, v) => {
    if (!spots.some((s) => s.variant === v)) return [];
    const track = trackOf(seed);
    const own = spots.flatMap((s, i) => (s.variant === v ? [i] : []));
    const pieces = track.pieces.map((p) => {
      const part = p.part as FieldPart;
      // Fiecare frunză are și ea nuanța ei, aceeași oricâte altele se văd
      const nuance = 0.9 + 0.2 * ((p.values.length + placed[part] * 0.37) % 1);
      placed[part] += own.length;
      return { track: p, part, nuance, shown: false };
    });
    return { track, pieces, late: LATE[v], drawn: -1, spots: own, tubes: tubeGeometry(track) };
  });
  const stemMaterial = new MeshLambertMaterial({ vertexColors: true });
  const stems = variants.map(({ tubes, spots: own }) => {
    const mesh = new InstancedMesh(tubes, stemMaterial, own.length);
    own.forEach((s, i) => mesh.setColorAt(i, spots[s].tint));
    return mesh;
  });
  const leafMap = (nodes.part_leaflet.material as MeshStandardMaterial).map;
  const pieces = Object.fromEntries(
    PARTS.map((part) => {
      const count = variants.reduce((n, v) => n + v.spots.length * v.track.pieces.filter((p) => p.part === part).length, 0);
      const leaf = part.startsWith("part_leaf");
      const geometry = leaf ? nodes[part].geometry.clone() : part === "part_pod" ? simplePod() : simpleFlower();
      // Piesele din GLB au forme de ofilire și mugure; aici frunzele sunt mereu deschise
      geometry.morphAttributes = {};
      const material = new MeshLambertMaterial(
        leaf
          ? { map: leafMap, side: DoubleSide, emissive: "#46702a", emissiveMap: leafMap, emissiveIntensity: 0.35 }
          : { emissive: part === "part_pod" ? "#2c4a18" : "#4a2a55", emissiveIntensity: 0.5 },
      );
      const mesh: InstancedMesh = new InstancedMesh(geometry, material, Math.max(1, count));
      // Culorile există de la început, ca materialul să se pregătească o singură dată
      mesh.setColorAt(0, PETAL);
      return [part, mesh];
    }),
  ) as Record<FieldPart, InstancedMesh>;
  const meshes = [...stems, ...Object.values(pieces)];
  // Se mișcă la fiecare cadru, iar grădina e mereu în fața camerei
  for (const mesh of meshes) {
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
  }
  return { variants, stems, pieces, meshes };
}

const spotMatrix = new Matrix4();
const pieceMatrix = new Matrix4();
const matrix = new Matrix4();
const spotTurn = new Quaternion();
const lean = new Euler();
const scale = new Vector3();
const piece = { position: new Vector3(), quaternion: new Quaternion(), color: new Color() };
const shade = new Color();
/** Cât de întunecate sunt frunzele de jos, la care ajunge mai puțină lumină (ocluzie ieftină, din înălțime) */
const LOW_LIGHT = 0.42;
/** Culorile se schimbă încet: ajunge să le trimitem o dată la atâtea cadre */
const COLOR_EVERY = 8;

/** `growth()` dă vârsta grădinii la fiecare cadru: 0 = semințe, 1 = ultima zi. */
export default function BeanField({ spots, growth }: { spots: PlantSpot[]; growth: () => number }) {
  const { nodes } = useGLTF(PARTS_URL) as unknown as { nodes: Record<PartName, Mesh> };
  const field = useMemo(() => buildField(spots, nodes), [spots, nodes]);
  const tick = useRef(0);

  useEffect(
    () => () => {
      for (const mesh of field.meshes) {
        mesh.geometry.dispose();
        (mesh.material as MeshLambertMaterial).dispose();
        mesh.dispose();
      }
    },
    [field],
  );

  useFrame(({ clock }) => {
    const t = Math.min(1, Math.max(0, growth()));
    const time = clock.elapsedTime;
    let recolor = tick.current++ % COLOR_EVERY === 0;
    const ages = field.variants.map(({ late }) => Math.max(0, (t - late) / (1 - late)));
    // Se desenează doar ce a crescut deja. Când apare sau dispare o piesă, celelalte își schimbă locul în listă,
    // deci și culorile trebuie trimise din nou.
    field.variants.forEach(({ track, pieces }, v) => {
      for (const p of pieces) {
        const shown = sizeAt(p.track, track.frames, ages[v]) > 0;
        if (shown !== p.shown) recolor = true;
        p.shown = shown;
      }
    });
    const matrices = spots.map((s) => {
      // Un vânt ușor, ca plantele să nu pară lipite
      lean.set(0.02 * Math.sin(time * 1.1 + s.phase), s.turn, 0.025 * Math.sin(time * 0.9 + s.phase * 2));
      return spotMatrix.compose(s.position, spotTurn.setFromEuler(lean), scale.setScalar(s.size)).clone();
    });
    const next = Object.fromEntries(PARTS.map((p) => [p, 0])) as Record<FieldPart, number>;

    field.variants.forEach((variant, v) => {
      const { track, pieces, spots: own, tubes } = variant;
      const age = ages[v];
      // După ce a crescut, tulpina doar se leagănă
      if (variant.drawn !== age) growTubes(tubes, track, (variant.drawn = age));
      const top = Math.max(0.05, topAt(track, age));
      own.forEach((s, i) => field.stems[v].setMatrixAt(i, matrices[s]));
      field.stems[v].instanceMatrix.needsUpdate = true;
      for (const { track: p, part, nuance, shown } of pieces) {
        if (!shown) continue;
        const mesh = field.pieces[part];
        const size = pieceAt(p, track.frames, age, piece);
        const low = Math.min(1, Math.max(0, piece.position.y / top));
        const dim = (LOW_LIGHT + (1 - LOW_LIGHT) * low) * nuance;
        pieceMatrix.compose(piece.position, piece.quaternion, scale.setScalar(size));
        for (const s of own) {
          const i = next[part]++;
          mesh.setMatrixAt(i, matrix.multiplyMatrices(matrices[s], pieceMatrix));
          if (recolor) mesh.setColorAt(i, part === "part_flower" ? PETAL : shade.copy(piece.color).multiply(spots[s].tint).multiplyScalar(dim));
        }
      }
    });
    for (const part of PARTS) {
      const mesh = field.pieces[part];
      mesh.count = next[part];
      mesh.instanceMatrix.needsUpdate = true;
      if (recolor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <>
      {field.meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}
