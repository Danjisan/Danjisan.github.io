import { useEffect, useMemo, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { ShaderMaterial } from "three";
import { NOISE_GLSL } from "./noise";
import { puddleAt, type Setup } from "./sodiumModel";

/** Balta care se întinde pe masă după ce se sparge paharul */

const HALF = 20;

export default function Puddle3D({ setup, time }: { setup: Setup; time: RefObject<number> }) {
  const material = useMemo(() => new ShaderMaterial({
    uniforms: { uRadius: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vAt;
      void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        vAt = at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uRadius;
      varying vec3 vAt;
      ${NOISE_GLSL}
      // Cât de departe e marginea bălții, spre interior
      float inside(vec2 p) {
        float r = length(p);
        vec2 way = p / max(r, 0.001);
        float edge = uRadius * (0.72 + 0.5 * noise(vec3(way * 1.7, 2.0)) + 0.16 * noise(vec3(way * 5.0, 7.0)));
        return edge - r;
      }
      void main() {
        float d = inside(vAt.xz);
        if (d <= 0.0) discard;
        float e = 0.05;
        vec2 slope = vec2(inside(vAt.xz + vec2(e, 0.0)) - d, inside(vAt.xz + vec2(0.0, e)) - d) / e;
        // Marginea apei e rotunjită și prinde lumina.
        float lip = 1.0 - smoothstep(0.0, 0.45, d);
        vec3 n = normalize(vec3(-slope.x * lip * 0.9, 1.0, -slope.y * lip * 0.9));
        vec3 v = normalize(cameraPosition - vAt);
        float glint = pow(max(dot(reflect(-v, n), normalize(vec3(-0.45, 0.62, -0.64))), 0.0), 24.0);
        vec3 color = mix(vec3(0.66, 0.05, 0.36), vec3(0.78, 0.13, 0.48), noise(vAt * 0.25)) * (1.0 - 0.3 * lip) + glint * 0.6;
        gl_FragColor = vec4(color, 0.66 + 0.2 * lip + glint * 0.3);
        #include <colorspace_fragment>
      }`,
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(() => {
    material.uniforms.uRadius.value = puddleAt(setup, time.current);
  });
  return (
    <mesh material={material} rotation-x={-Math.PI / 2} position-y={0.03} renderOrder={2}>
      <planeGeometry args={[HALF * 2, HALF * 2]} />
    </mesh>
  );
}
