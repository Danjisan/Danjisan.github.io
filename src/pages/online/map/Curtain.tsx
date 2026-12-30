import { useEffect, useMemo } from "react";
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, ShaderMaterial } from "three";
import { LEVELS } from "./influence";

/** Înălțimea unui nivel pe hartă */
const TIER = 0.11;
/** Pasul de netezire: mic, ca vălul să stea pe graniță și când te apropii */
const STEP = 0.02;

/** Conturul, luat din pași egali și puțin netezit: colțurile mărunte ar face dungi în lumină. */
function smoothRing(outline: number[]): [number, number][] {
  const ring: [number, number][] = [];
  const n = outline.length / 2;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = [outline[i * 2], outline[i * 2 + 1]];
    const [bx, by] = [outline[((i + 1) % n) * 2], outline[((i + 1) % n) * 2 + 1]];
    const parts = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / STEP));
    for (let k = 0; k < parts; k++) ring.push([ax + ((bx - ax) * k) / parts, ay + ((by - ay) * k) / parts]);
  }
  const at = (i: number) => ring[(i + ring.length) % ring.length];
  return ring.map((_, i) => {
    const near = [at(i - 2), at(i - 1), at(i), at(i), at(i + 1), at(i + 2)];
    return [near.reduce((s, p) => s + p[0], 0) / 6, near.reduce((s, p) => s + p[1], 0) / 6];
  });
}

/** Peretele de pe graniță; z merge de la 0 la 1. */
export function curtainGeometry(outline: number[]): BufferGeometry {
  const ring = smoothRing(outline);
  const position = ring.flatMap(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length];
    return [ax, ay, 0, bx, by, 0, bx, by, 1, ax, ay, 0, bx, by, 1, ax, ay, 1];
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  return geometry;
}

const VERTEX = /* glsl */ `
  uniform float uHeight;
  varying float vUp;
  void main() {
    vUp = position.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, position.z * uHeight, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStrength;
  varying float vUp;
  void main() {
    gl_FragColor = vec4(uColor, uStrength * pow(1.0 - vUp, 2.2));
    #include <colorspace_fragment>
  }
`;

export type CurtainMaterial = ShaderMaterial & { uniforms: { uHeight: { value: number }; uStrength: { value: number } } };

/**
 * Vălul de lumină de pe granița unui județ. Înălțimea și puterea lui le schimbă `CountySlabs`, după XP.
 * Culorile se amestecă, nu se adună: unde se suprapun mai multe văluri, lumina rămâne violet, nu se face albă.
 */
export default function Curtain({ geometry, color, refer }: {
  geometry: BufferGeometry;
  color: string;
  refer: (material: CurtainMaterial | null) => void;
}) {
  const material = useMemo(() => new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { uColor: { value: new Color() }, uHeight: { value: 0 }, uStrength: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  }) as CurtainMaterial, []);
  useEffect(() => {
    refer(material);
    return () => {
      refer(null);
      material.dispose();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  material.uniforms.uColor.value.set(color);
  return <mesh geometry={geometry} material={material} position-z={0.006} renderOrder={3} frustumCulled={false} />;
}

/** Cât de sus și cât de tare luminează vălul la influența dată (nivelul, cu tot cu partea din următorul) */
export function shine(material: CurtainMaterial, value: number, lit: number, tall: number) {
  material.uniforms.uHeight.value = value * TIER * tall;
  material.uniforms.uStrength.value = Math.min(1, value) * (0.16 + 0.34 * (value / LEVELS.length)) * lit;
}
