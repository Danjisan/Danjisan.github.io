import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, TubeGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Frunze și tulpini modelate din cod, cu culoarea pe vârfuri, pentru legumele din jurul fasolei. */

export interface Blade {
  length: number;
  width: number;
  /** Cât se arcuiește în jos până la vârf (radiani); negativ = se ridică */
  curl?: number;
  /** Cât de ridicate sunt marginile față de nervură */
  fold?: number;
  /** Încrețirea marginilor */
  ruffle?: number;
  /** Zimții marginii, 0..1 */
  teeth?: number;
  /** Unde e frunza cea mai lată: sub 1 = spre codiță, peste 1 = spre vârf */
  belly?: number;
  /** Fir subțire, văzut doar de departe: jumătate din triunghiuri */
  thin?: boolean;
  base: string;
  tip: string;
  steps?: number;
  phase?: number;
}

/** O frunză pornită din origine, de-a lungul lui X, cu fața în sus. */
export function blade({
  length, width, curl = 0.6, fold = 0.25, ruffle = 0, teeth = 0, belly = 0.8, base, tip, steps = 8, phase = 0, thin = false,
}: Blade): BufferGeometry {
  const lanes = thin ? [-1, 0, 1] : ruffle ? [-1, -0.7, -0.35, 0, 0.35, 0.7, 1] : [-1, -0.5, 0, 0.5, 1];
  const position: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const [from, to, c] = [new Color(base), new Color(tip), new Color()];
  let x = 0;
  let y = 0;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const angle = -curl * u;
    if (i > 0) {
      x += (Math.cos(angle) * length) / steps;
      y += (Math.sin(angle) * length) / steps;
    }
    const half = (width / 2) * Math.sin(Math.PI * Math.min(1, 0.03 + 0.97 * u ** belly)) * (1 - teeth * 0.35 * (i % 2));
    for (const v of lanes) {
      const wave = ruffle * v * v * Math.sin(u * 17 + phase + (v > 0 ? 1.3 : 0));
      const lift = Math.abs(v) * half * fold + wave;
      position.push(x - Math.sin(angle) * lift, y + Math.cos(angle) * lift, v * half);
      // Nervura din mijloc e mai deschisă
      c.lerpColors(from, to, u * 0.8 + 0.2 * Math.abs(v)).multiplyScalar(v === 0 ? 1.25 : 1);
      color.push(c.r, c.g, c.b);
    }
  }
  const n = lanes.length;
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < n - 1; k++) {
      const a = i * n + k;
      index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Vopsește o formă gata făcută, ca să se poată uni cu frunzele. */
export function painted(geometry: BufferGeometry, color: string): BufferGeometry {
  const c = new Color(color);
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.deleteAttribute("uv");
  return geometry;
}

export function stalk(points: Vector3[], radius: number, color: string, segments = 8, sides = 5): BufferGeometry {
  return painted(new TubeGeometry(new CatmullRomCurve3(points), segments, radius, sides), color);
}

export function joined(parts: BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return whole;
}
