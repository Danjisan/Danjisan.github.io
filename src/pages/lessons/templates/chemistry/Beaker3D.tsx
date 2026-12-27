import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { BackSide, CanvasTexture, FrontSide, ShaderMaterial, SRGBColorSpace, type Group, type Side } from "three";
import { glassShape, shardShape } from "./glassShapes";
import { BEAKER, G, levelOf, timelineOf, type Setup } from "./sodiumModel";

/** Paharul Berzelius de 250 ml: pereți, buză cu cioc și gradații albe. La explozia mare se face cioburi. */

const glass = (side: Side, shards = false) =>
  new ShaderMaterial({
    side,
    defines: shards ? { SHARDS: "" } : {},
    uniforms: { uAge: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vAt;
      #ifdef SHARDS
        uniform float uAge;
        attribute vec3 aCenter;
        attribute vec4 aFly; // viteza, apoi clipa în care cade pe masă
        attribute vec4 aSpin; // axa și viteza de rotire
        vec3 turned(vec3 p, float angle) {
          return p * cos(angle) + cross(aSpin.xyz, p) * sin(angle) + aSpin.xyz * dot(aSpin.xyz, p) * (1.0 - cos(angle));
        }
      #endif
      void main() {
        vec3 p = position;
        vec3 n = normal;
        #ifdef SHARDS
          float age = min(uAge, aFly.w);
          float angle = aSpin.w * age;
          p = aCenter + turned(position - aCenter, angle) + aFly.xyz * age - vec3(0.0, ${(G / 2).toFixed(1)} * age * age * step(0.001, aFly.w), 0.0);
          n = turned(normal, angle);
        #endif
        vNormalW = normalize(mat3(modelMatrix) * n);
        vec4 at = modelMatrix * vec4(p, 1.0);
        vAt = at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vAt;
      float streak(vec2 n, float angle, float tight) {
        return pow(max(dot(n, vec2(sin(angle), cos(angle))), 0.0), tight);
      }
      void main() {
        vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 v = normalize(cameraPosition - vAt);
        float rim = pow(1.0 - abs(dot(n, v)), 2.6);
        // Dungile de lumină ale ferestrei, lipite de sticlă
        vec2 flatN = normalize(n.xz + 1e-4);
        float upright = 1.0 - abs(n.y);
        float shine = (0.55 * streak(flatN, -0.85, 260.0) + 0.3 * streak(flatN, -0.68, 700.0) + 0.22 * streak(flatN, 0.95, 320.0)) * upright;
        float lip = smoothstep(${(BEAKER.height - 0.22).toFixed(2)}, ${BEAKER.height.toFixed(2)}, vAt.y) * 0.4;
        float foot = (1.0 - smoothstep(0.0, 0.5, vAt.y)) * 0.12;
        float a = 0.035 + 0.62 * rim + shine + lip + foot;
        #ifdef SHARDS
          a = 0.2 + 0.55 * rim + 0.5 * shine;
          lip = 0.0;
        #endif
        gl_FragColor = vec4(mix(vec3(0.72, 0.87, 0.92), vec3(1.0), shine + lip), clamp(a, 0.0, 0.92));
        #include <colorspace_fragment>
      }`,
  });

function marksTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  const yOf = (ml: number) => canvas.height * (1 - levelOf(ml) / BEAKER.height);
  ctx.fillStyle = "#fff";
  ctx.font = "600 50px system-ui, sans-serif";
  ctx.textBaseline = "middle";
  for (let ml = 25; ml <= 225; ml += 25) {
    const long = ml % 50 === 0;
    ctx.fillRect(190, yOf(ml) - 3, long ? 120 : 64, 6);
    if (long) ctx.fillText(String(ml), 328, yOf(ml) + 2);
  }
  ctx.font = "600 44px system-ui, sans-serif";
  ctx.fillText("250 ml", 190, yOf(258));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export default function Beaker3D({ setup, time }: { setup: Setup; time: RefObject<number> }) {
  const whole = useRef<Group>(null);
  const broken = useRef<Group>(null);
  const { burst, shatters } = useMemo(() => timelineOf(setup), [setup]);
  const made = useMemo(() => ({ shape: glassShape(), back: glass(BackSide), front: glass(FrontSide), marks: marksTexture() }), []);
  useEffect(() => () => Object.values(made).forEach((thing) => thing.dispose()), [made]);
  // Cioburile se pregătesc doar când chiar o să fie nevoie de ele.
  const pieces = useMemo(() => (shatters ? { shape: shardShape(), back: glass(BackSide, true), front: glass(FrontSide, true) } : null), [shatters]);
  useEffect(() => () => {
    if (pieces) Object.values(pieces).forEach((thing) => thing.dispose());
  }, [pieces]);

  useFrame(() => {
    const age = shatters && burst !== null ? time.current - burst : -1;
    if (whole.current) whole.current.visible = age < 0;
    if (broken.current) broken.current.visible = age >= 0;
    if (pieces) pieces.back.uniforms.uAge.value = pieces.front.uniforms.uAge.value = Math.max(0, age);
  });
  return (
    <>
      <group ref={whole}>
        <mesh geometry={made.shape} material={made.back} renderOrder={1} />
        <mesh geometry={made.shape} material={made.front} renderOrder={20} />
        <mesh position-y={BEAKER.height / 2} renderOrder={21}>
          <cylinderGeometry args={[BEAKER.radius + 0.02, BEAKER.radius + 0.02, BEAKER.height, 24, 1, true, -0.1, 1.1]} />
          <meshBasicMaterial map={made.marks} transparent opacity={0.8} depthWrite={false} />
        </mesh>
      </group>
      {pieces && (
        <group ref={broken} visible={false}>
          <mesh geometry={pieces.shape} material={pieces.back} renderOrder={18} frustumCulled={false} />
          <mesh geometry={pieces.shape} material={pieces.front} renderOrder={20} frustumCulled={false} />
        </group>
      )}
    </>
  );
}
