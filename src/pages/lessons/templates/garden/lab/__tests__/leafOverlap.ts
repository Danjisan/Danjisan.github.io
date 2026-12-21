// @ts-expect-error proiectul nu are @types/node; vitest rulează în Node, deci modulul există
import { readFileSync } from "node:fs";
import { Box3, Matrix4, Ray, Triangle, Vector3 } from "three";
import type { PartName, PlantPart } from "../plantShape";

/** Ajutor de test: care frunze trec una prin alta, pe piesele reale din `fasole_parts.glb`. */

interface PartMesh {
  base: Float32Array;
  morphs: Float32Array[];
  index: Uint16Array;
}

function loadParts(path: string): Record<PartName, PartMesh> {
  const file = readFileSync(path);
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.toString("utf8", 20, 20 + jsonLength));
  const bin = 20 + jsonLength + 8;
  const bytesAt = (source: { bufferView: number; byteOffset?: number }, bytes: number): ArrayBuffer => {
    const start = bin + (gltf.bufferViews[source.bufferView].byteOffset ?? 0) + (source.byteOffset ?? 0);
    return new Uint8Array(file.subarray(start, start + bytes)).buffer;
  };
  const vec3 = (id: number): Float32Array => {
    const { count, sparse, ...accessor } = gltf.accessors[id];
    const out = accessor.bufferView === undefined ? new Float32Array(count * 3) : new Float32Array(bytesAt(accessor, count * 12));
    if (sparse) {
      // Blender scrie doar vârfurile care se mișcă, când sunt puține.
      const Index = ({ 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array } as const)[
        sparse.indices.componentType as 5121 | 5123 | 5125
      ];
      const at = new Index(bytesAt(sparse.indices, sparse.count * Index.BYTES_PER_ELEMENT));
      const values = new Float32Array(bytesAt(sparse.values, sparse.count * 12));
      at.forEach((v, i) => out.set(values.subarray(i * 3, i * 3 + 3), v * 3));
    }
    return out;
  };
  return Object.fromEntries(
    gltf.nodes.map((node: { name: string; mesh: number }) => {
      const primitive = gltf.meshes[node.mesh].primitives[0];
      return [
        node.name,
        {
          base: vec3(primitive.attributes.POSITION),
          morphs: primitive.targets.map((t: { POSITION: number }) => vec3(t.POSITION)),
          index: new Uint16Array(bytesAt(gltf.accessors[primitive.indices], gltf.accessors[primitive.indices].count * 2)),
        },
      ];
    }),
  ) as Record<PartName, PartMesh>;
}

let parts: Record<PartName, PartMesh> | undefined;

function triangles(part: PlantPart): Triangle[] {
  parts ??= loadParts("public/garden/fasole/draft/fasole_parts.glb");
  const mesh = parts[part.part];
  const matrix = new Matrix4().compose(part.position, part.quaternion, new Vector3().setScalar(part.scale));
  const points = Array.from({ length: mesh.base.length / 3 }, (_, i) => {
    const p = new Vector3().fromArray(mesh.base, i * 3);
    mesh.morphs.forEach((m, k) => p.addScaledVector(new Vector3().fromArray(m, i * 3), part.morphs[k]));
    return p.applyMatrix4(matrix);
  });
  return Array.from({ length: mesh.index.length / 3 }, (_, i) =>
    new Triangle(points[mesh.index[i * 3]], points[mesh.index[i * 3 + 1]], points[mesh.index[i * 3 + 2]]),
  );
}

const ray = new Ray();
const hit = new Vector3();

function edgeCrosses(a: Triangle, b: Triangle): boolean {
  for (const [p, q] of [[a.a, a.b], [a.b, a.c], [a.c, a.a]]) {
    const length = p.distanceTo(q);
    if (length < 1e-7) continue;
    ray.origin.copy(p);
    ray.direction.subVectors(q, p).divideScalar(length);
    if (ray.intersectTriangle(b.a, b.b, b.c, false, hit) && hit.distanceTo(p) < length) return true;
  }
  return false;
}

/** Perechile de piese care se taie, ca „nod:foliolă × nod:foliolă”. */
export function crossingParts(list: PlantPart[]): string[] {
  const solids = list.map((part) => {
    const tris = triangles(part);
    const boxes = tris.map((t) => new Box3().setFromPoints([t.a, t.b, t.c]));
    const box = boxes.reduce((all, b) => all.union(b), new Box3());
    return { key: part.key, tris, boxes, box };
  });
  const out: string[] = [];
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      const [a, b] = [solids[i], solids[j]];
      if (!a.box.intersectsBox(b.box)) continue;
      const crosses = a.tris.some(
        (t, m) =>
          a.boxes[m].intersectsBox(b.box) &&
          b.tris.some((u, n) => a.boxes[m].intersectsBox(b.boxes[n]) && (edgeCrosses(t, u) || edgeCrosses(u, t))),
      );
      if (crosses) out.push(`${a.key} × ${b.key}`);
    }
  }
  return out;
}
