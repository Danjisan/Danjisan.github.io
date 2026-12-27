import { useEffect, useMemo, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type Texture } from "three";

/** O particulă în cadrul curent. `alpha` 0 = nu se vede. */
export interface Speck {
  x: number;
  y: number;
  z: number;
  size: number;
  turn: number;
  alpha: number;
  r: number;
  g: number;
  b: number;
}

/**
 * Multe particule cu fața spre cameră, desenate dintr-o dată. `place` spune unde e fiecare la timpul `t`,
 * fără memorie de la un cadru la altul, deci merg și înapoi.
 */
export default function Particles({ count, map, glow = 0, order, time, place }: {
  count: number;
  map: Texture;
  /** 0 = acoperă ce e în spate (abur), 1 = adaugă lumină (scântei) */
  glow?: number;
  order: number;
  time: RefObject<number>;
  place: (i: number, t: number, out: Speck) => void;
}) {
  const { shape, at, tint, material } = useMemo(() => {
    const plane = new PlaneGeometry(1, 1);
    const shape = new InstancedBufferGeometry();
    shape.index = plane.index;
    shape.setAttribute("position", plane.attributes.position);
    shape.setAttribute("uv", plane.attributes.uv);
    const at = new InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage);
    const tint = new InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage);
    const turn = new InstancedBufferAttribute(new Float32Array(count), 1).setUsage(DynamicDrawUsage);
    shape.setAttribute("aAt", at);
    shape.setAttribute("aTint", tint);
    shape.setAttribute("aTurn", turn);
    const material = new ShaderMaterial({
      uniforms: { uMap: { value: map }, uGlow: { value: glow } },
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        attribute vec4 aAt;
        attribute vec4 aTint;
        attribute float aTurn;
        varying vec2 vUv;
        varying vec4 vTint;
        void main() {
          vUv = uv;
          vTint = aTint;
          float c = cos(aTurn);
          float s = sin(aTurn);
          vec4 at = viewMatrix * vec4(aAt.xyz, 1.0);
          at.xy += mat2(c, s, -s, c) * position.xy * aAt.w;
          gl_Position = projectionMatrix * at;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uGlow;
        varying vec2 vUv;
        varying vec4 vTint;
        void main() {
          float a = texture2D(uMap, vUv).a * vTint.a;
          gl_FragColor = vec4(vTint.rgb, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - uGlow));
        }`,
    });
    return { shape, at, tint, turn, material };
  }, [count, map, glow]);
  useEffect(() => () => {
    shape.dispose();
    material.dispose();
  }, [shape, material]);

  const speck = useMemo<Speck>(() => ({ x: 0, y: 0, z: 0, size: 0, turn: 0, alpha: 0, r: 1, g: 1, b: 1 }), []);
  useFrame(() => {
    const turn = shape.attributes.aTurn as InstancedBufferAttribute;
    for (let i = 0; i < count; i++) {
      speck.alpha = 0;
      place(i, time.current, speck);
      const seen = speck.alpha > 0.002;
      at.setXYZW(i, speck.x, speck.y, speck.z, seen ? speck.size : 0);
      tint.setXYZW(i, speck.r, speck.g, speck.b, speck.alpha);
      turn.setX(i, speck.turn);
    }
    at.needsUpdate = tint.needsUpdate = turn.needsUpdate = true;
  });
  return <mesh geometry={shape} material={material} frustumCulled={false} renderOrder={order} />;
}
