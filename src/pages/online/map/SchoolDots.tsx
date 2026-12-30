import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { BufferGeometry, type Camera, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, MathUtils, type Object3D, type PointsMaterial, ShaderMaterial, SRGBColorSpace, Vector3 } from "three";
import { cityOf, type School } from "../../../content/romania/schools";
import type { View } from "../../lessons/templates/circuit3d/view";

/** Punctele, mai mici în județele pline */
const dotSize = (count: number) => (count > 150 ? 7 : 9);
/** Cât de mari ajung când te apropii de un oraș */
const DOT_NEAR = 16;
const [NEAR_ZOOM, FAR_ZOOM] = [0.006, 0.12];
const NEW = new Color("#a99fd6");
/** Sectoarele vecine din București au nuanțe diferite */
const EVEN_SECTOR = new Color("#7fb4e6");
const tintOf = (city: string) => (/Sectorul [246]/.test(city) ? EVEN_SECTOR : NEW);
const MET = new Color("#ffffff");
/** Dâra de lumină a școlilor cu care ai jucat, la zoom 1 */
const TRAIL = { height: 1.5, width: 0.07, alpha: 0.5 };

/** Un cerculeț cu margine închisă, ca punctele vecine să nu se topească unul în altul */
function dotTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  for (const [radius, color] of [[31, "#1a1233"], [24, "#fff"]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(32, 32, radius, 0, 2 * Math.PI);
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Două triunghiuri subțiri în cruce pe fiecare școală, stinse spre vârf. Mărimea o dă apropierea, din shader. */
function trails(schools: School[]): BufferGeometry {
  const half = TRAIL.width / 2;
  const position: number[] = [];
  const offset: number[] = [];
  for (const { x, y } of schools) {
    for (const [dx, dy] of [[half, 0], [0, half]]) {
      position.push(x, y, 0, x, y, 0, x, y, 0);
      offset.push(-dx, -dy, 0, dx, dy, 0, 0, 0, TRAIL.height);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("offset", new Float32BufferAttribute(offset, 3));
  return geometry;
}

const trailMaterial = () => new ShaderMaterial({
  vertexShader: /* glsl */ `
    attribute vec3 offset;
    uniform float uZoom;
    varying float vLight;
    void main() {
      vLight = 1.0 - offset.z / float(${TRAIL.height});
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position + offset * uZoom, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vLight;
    void main() {
      gl_FragColor = vec4(0.79, 0.72, 1.0, vLight * float(${TRAIL.alpha}));
    }
  `,
  uniforms: { uZoom: { value: 1 } },
  transparent: true,
  depthTest: false,
  depthWrite: false,
  side: DoubleSide,
});

const EDGE = 8;
/** Numele stă deasupra punctului; lângă marginea de sus trece dedesubt, iar în lateral nu iese din hartă. */
function placeName(element: Object3D, camera: Camera, size: { width: number; height: number }, label: HTMLElement | null): number[] {
  const p = new Vector3().setFromMatrixPosition(element.matrixWorld).project(camera);
  const [x, y] = [((p.x + 1) / 2) * size.width, ((1 - p.y) / 2) * size.height];
  const { offsetWidth = 0, offsetHeight = 0 } = label ?? {};
  const half = offsetWidth / 2 + EDGE;
  const above = y - offsetHeight - 12 > 56;
  return [Math.min(size.width - half, Math.max(half, x)), above ? y : y + offsetHeight + 24];
}

/** Școlile județului deschis: câte un punct, cu numele la atingere sau când treci cu mouse-ul. */
export default function SchoolDots({ schools, met, named, view }: {
  schools: School[];
  met: ReadonlySet<string>;
  named: string | null;
  view: RefObject<View>;
}) {
  const dpr = useThree((s) => s.viewport.dpr);
  const dot = useMemo(dotTexture, []);
  const [dots, light] = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(schools.flatMap(({ x, y }) => [x, y, 0]), 3));
    geometry.setAttribute("color", new Float32BufferAttribute(schools.flatMap(({ id, city }) => (met.has(id) ? MET : tintOf(city)).toArray()), 3));
    return [geometry, trails(schools.filter((s) => met.has(s.id)))];
  }, [schools, met]);
  const material = useMemo(trailMaterial, []);
  const label = useRef<HTMLSpanElement>(null);
  const points = useRef<PointsMaterial>(null);
  useFrame(() => {
    const { zoom } = view.current;
    material.uniforms.uZoom.value = zoom;
    const far = MathUtils.clamp(Math.log(zoom / NEAR_ZOOM) / Math.log(FAR_ZOOM / NEAR_ZOOM), 0, 1);
    if (points.current) points.current.size = MathUtils.lerp(DOT_NEAR, dotSize(schools.length), far) * dpr;
  });
  useEffect(() => () => {
    dot.dispose();
    material.dispose();
  }, [dot, material]);
  useEffect(() => () => {
    dots.dispose();
    light.dispose();
  }, [dots, light]);

  const school = schools.find((s) => s.id === named);
  return (
    <group>
      <mesh geometry={light} material={material} renderOrder={4} frustumCulled={false} />
      <points geometry={dots} renderOrder={5} frustumCulled={false}>
        <pointsMaterial ref={points} sizeAttenuation={false} map={dot} vertexColors transparent depthTest={false} depthWrite={false} />
      </points>
      {school && (
        <Html
          key={school.id}
          position={[school.x, school.y, 0]}
          calculatePosition={(element, camera, size) => placeName(element, camera, size, label.current)}
          zIndexRange={[5, 0]} className="ro-map-school">
          <span ref={label}>
            {school.name}
            {cityOf(school) && <small>{school.city}</small>}
          </span>
        </Html>
      )}
    </group>
  );
}
