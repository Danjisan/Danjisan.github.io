import { BufferAttribute, BufferGeometry, Vector3, type Curve } from "three";

/** Forme care se mișcă: un profil dus de-a lungul unui drum, recalculat în aceeași geometrie. */

export type Section = [number, number][];

export function sweepGeometry(steps: number, sides: number): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array((steps + 1) * sides * 3), 3));
  const index: number[] = [];
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k;
      const b = i * sides + ((k + 1) % sides);
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  geometry.setIndex(index);
  return geometry;
}

/** `side` dă, pentru fiecare punct, direcția lățimii; e îndreptată singură ca să fie perpendiculară pe drum. */
export function sweep(geometry: BufferGeometry, points: Vector3[], section: Section, side: (i: number) => Vector3): void {
  const position = geometry.getAttribute("position") as BufferAttribute;
  const last = points.length - 1;
  const tangent = new Vector3();
  const across = new Vector3();
  points.forEach((p, i) => {
    tangent.subVectors(points[Math.min(last, i + 1)], points[Math.max(0, i - 1)]).normalize();
    const wide = side(i).clone().addScaledVector(tangent, -side(i).dot(tangent)).normalize();
    across.crossVectors(tangent, wide);
    section.forEach(([a, b], k) => {
      position.setXYZ(i * section.length + k, p.x + wide.x * a + across.x * b, p.y + wide.y * a + across.y * b, p.z + wide.z * a + across.z * b);
    });
  });
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}

export const circle = (radius: number, sides: number): Section =>
  Array.from({ length: sides }, (_, i) => [Math.cos((i / sides) * Math.PI * 2) * radius, Math.sin((i / sides) * Math.PI * 2) * radius]);

export const strip = (width: number, thickness: number): Section =>
  [[-width / 2, -thickness / 2], [width / 2, -thickness / 2], [width / 2, thickness / 2], [-width / 2, thickness / 2]];

const UP = new Vector3(0, 1, 0);

/** Un arc în jurul unui drum; la capete se strânge, ca să se prindă de contacte. */
export function coil(curve: Curve<Vector3>, radius: number, turns: number, steps: number): { points: Vector3[]; out: Vector3[] } {
  const out: Vector3[] = [];
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const tangent = curve.getTangent(t);
    const right = new Vector3().crossVectors(UP, tangent).normalize();
    const up = new Vector3().crossVectors(tangent, right);
    const angle = t * turns * Math.PI * 2;
    const direction = right.multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
    out.push(direction);
    const r = radius * Math.min(1, 0.45 + Math.min(t, 1 - t) * 6);
    return curve.getPoint(t).addScaledVector(direction, r);
  });
  return { points, out };
}
