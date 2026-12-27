import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { FrontSide, ShaderMaterial, Vector4, type Mesh } from "three";
import { NOISE_GLSL } from "./noise";
import { BEAKER, DYE_COUNT, dyeAt, flameAt, levelAt, mixedAt, pieceAt, splashAt, vigorAt, type Setup } from "./sodiumModel";

/** Apa din pahar: se încrețește în jurul bilei și se face roz pe unde a trecut ea. */

const VERTEX = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vAt;
  void main() {
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 at = modelMatrix * vec4(position, 1.0);
    vAt = at.xyz;
    gl_Position = projectionMatrix * viewMatrix * at;
  }`;

const FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uLevel;
  uniform float uMixed;
  uniform vec4 uDye[${DYE_COUNT}]; // x, z, tărie, lățime
  uniform vec4 uPiece; // x, z, mărime, cât de tare fierbe
  uniform float uFlame;
  uniform float uTop;
  varying vec3 vNormalW;
  varying vec3 vAt;
  ${NOISE_GLSL}

  float pinkAt(vec3 at) {
    float depth = max(0.0, uLevel - at.y);
    vec3 swirl = vec3(at.x * 0.9, at.y * 0.55 + uTime * 0.16, at.z * 0.9);
    vec2 p = at.xz + (vec2(noise(swirl), noise(swirl + 17.3)) - 0.5) * 1.5;
    float pink = 0.0;
    for (int i = 0; i < ${DYE_COUNT}; i++) {
      vec2 d = p - uDye[i].xy;
      float w = uDye[i].w;
      pink += uDye[i].z * exp(-dot(d, d) / (w * w)) * exp(-depth / (0.35 + w * 0.9));
    }
    // Rozul coboară în fuioare, apoi umple tot paharul.
    float sink = smoothstep(0.0, 1.0, uMixed * 1.5 - depth / max(uLevel, 0.1) * 0.5 + (noise(swirl * 1.4) - 0.5) * 0.7 * (1.0 - uMixed));
    return clamp(1.0 - (1.0 - min(pink, 0.95)) * (1.0 - sink * uMixed), 0.0, 1.0);
  }

  float height(vec2 p) {
    vec2 d = p - uPiece.xy;
    float r = length(d);
    float rings = sin(r * 9.0 - uTime * 16.0) * exp(-r * 0.75) * smoothstep(0.0, 0.3, r) * uPiece.w;
    return rings * 0.06 + noise(vec3(p * 3.0, uTime * 2.2)) * 0.035 * uPiece.w;
  }

  void main() {
    vec3 v = normalize(cameraPosition - vAt);
    vec3 n = normalize(vNormalW);
    float pink = pinkAt(vAt);
    vec3 clear = vec3(0.62, 0.84, 0.9);
    vec3 rose = mix(vec3(0.98, 0.42, 0.74), vec3(0.8, 0.07, 0.46), pink);
    vec3 color = mix(clear, rose, smoothstep(0.0, 0.35, pink));
    float a;
    if (uTop > 0.5) {
      float e = 0.04;
      float h = height(vAt.xz);
      n = normalize(vec3(h - height(vAt.xz + vec2(e, 0.0)), e, h - height(vAt.xz + vec2(0.0, e))));
      float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      vec3 mirror = reflect(-v, n);
      float glint = pow(max(dot(mirror, normalize(vec3(-0.45, 0.62, -0.64))), 0.0), 36.0);
      float edge = smoothstep(${(BEAKER.inner - 0.22).toFixed(2)}, ${BEAKER.inner.toFixed(2)}, length(vAt.xz));
      color += glint * 0.55 + edge * 0.22 + rim * 0.12;
      a = mix(0.2, 0.66, pink) + rim * 0.35 + glint * 0.5 + edge * 0.3;
      // Flacăra se vede în apă
      float lit = uFlame * exp(-length(vAt.xz - uPiece.xy) * 0.9);
      color += vec3(1.0, 0.52, 0.12) * lit * 0.75;
      a += lit * 0.35;
    } else {
      float rim = pow(1.0 - abs(dot(n, v)), 2.0);
      color = mix(color, color * 0.72, rim);
      a = mix(0.17, 0.62, pink) + rim * 0.3;
    }
    gl_FragColor = vec4(color, clamp(a, 0.0, 0.94));
    #include <colorspace_fragment>
  }`;

export default function Water3D({ setup, time }: { setup: Setup; time: RefObject<number> }) {
  const wall = useRef<Mesh>(null);
  const surface = useRef<Mesh>(null);
  const { side, top, shared } = useMemo(() => {
    const shared = {
      uTime: { value: 0 },
      uLevel: { value: 1 },
      uMixed: { value: 0 },
      uDye: { value: Array.from({ length: DYE_COUNT }, () => new Vector4(0, 0, 0, 1)) },
      uPiece: { value: new Vector4() },
      uFlame: { value: 0 },
    };
    const make = (uTop: number) =>
      new ShaderMaterial({ uniforms: { ...shared, uTop: { value: uTop } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: FrontSide });
    return { side: make(0), top: make(1), shared };
  }, []);
  useEffect(() => () => {
    side.dispose();
    top.dispose();
  }, [side, top]);

  useFrame(() => {
    const t = time.current;
    const piece = pieceAt(setup, t);
    const level = levelAt(setup, t);
    const deep = level - BEAKER.floor;
    wall.current?.scale.setY(deep);
    wall.current?.position.setY(BEAKER.floor + deep / 2);
    surface.current?.position.setY(level);
    shared.uTime.value = t;
    shared.uLevel.value = level;
    shared.uMixed.value = mixedAt(setup, t);
    shared.uPiece.value.set(piece.x, piece.z, piece.size, Math.min(1.8, vigorAt(setup, t) + splashAt(setup, t)));
    shared.uFlame.value = Math.min(1, flameAt(setup, t) / 3);
    shared.uDye.value.forEach((slot, i) => {
      const { x, z, amount, width } = dyeAt(setup, t, i);
      slot.set(x, z, amount, width);
    });
  });

  return (
    <group>
      <mesh ref={wall} material={side} renderOrder={3}>
        <cylinderGeometry args={[BEAKER.inner, BEAKER.inner - 0.06, 1, 64, 1, true]} />
      </mesh>
      <mesh ref={surface} material={top} rotation-x={-Math.PI / 2} renderOrder={4}>
        <circleGeometry args={[BEAKER.inner, 64]} />
      </mesh>
    </group>
  );
}
