import { useCallback, useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, CustomBlending, DoubleSide, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type Mesh, type PointLight } from "three";
import { prefersReducedMotion } from "../circuit3d/calm";
import { NOISE_GLSL, pick } from "./noise";
import Particles, { type Speck } from "./Particles";
import PopFx from "./PopFx";
import { BEAKER, G, flameAt, levelOf, pieceAt, smooth, timelineOf, vigorAt, type Setup } from "./sodiumModel";

/** Ce iese din reacție: abur, bule, flacără și, la bucata mare, explozia. */

function dab(draw: (ctx: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  draw(canvas.getContext("2d")!);
  return new CanvasTexture(canvas);
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
  const soft = ctx.createRadialGradient(x, y, 0, x, y, r);
  soft.addColorStop(0, `rgba(255,255,255,${alpha})`);
  soft.addColorStop(0.5, `rgba(255,255,255,${alpha * 0.45})`);
  soft.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = soft;
  ctx.fillRect(0, 0, 128, 128);
}

const puffTexture = () =>
  dab((ctx) => {
    for (let i = 0; i < 16; i++) {
      const away = 30 * Math.sqrt(pick(i, 1));
      const angle = pick(i, 2) * Math.PI * 2;
      blob(ctx, 64 + Math.cos(angle) * away, 64 + Math.sin(angle) * away, 16 + pick(i, 3) * 17, 0.34);
    }
  });
const softTexture = () => dab((ctx) => blob(ctx, 64, 64, 64, 1));
const dropTexture = () =>
  dab((ctx) => {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(64, 64, 46, 0, Math.PI * 2);
    ctx.fill();
  });

const PUFFS = 46;
const PUFF_LIFE = 3.4;
const BUBBLES = 46;
const BUBBLE_LIFE = 0.42;
const DROPS = 110;
/** Fiecare strop e desenat de câteva ori, puțin în urmă: coada lui luminoasă */
const TAIL = 4;
const TAIL_S = 0.022;

/** Al câtelea ciclu al particulei `i` se vede la `t`: întoarce momentul în care a apărut. */
const bornAt = (i: number, count: number, life: number, from: number, t: number) => {
  const first = from + (i / count) * life;
  return first + Math.floor((t - first) / life) * life;
};

export default function ReactionFx({ setup, time }: { setup: Setup; time: RefObject<number> }) {
  const textures = useMemo(() => ({ puff: puffTexture(), soft: softTexture(), drop: dropTexture() }), []);
  useEffect(() => () => Object.values(textures).forEach((texture) => texture.dispose()), [textures]);
  const plan = useMemo(() => timelineOf(setup), [setup]);
  const level = levelOf(setup.waterMl);

  const steam = useCallback((i: number, t: number, out: Speck) => {
    const born = bornAt(i, PUFFS, PUFF_LIFE, plan.contact + 0.25, t);
    if (born < plan.contact || born > plan.gone) return;
    const power = vigorAt(setup, born);
    if (power <= 0.02) return;
    const age = (t - born) / PUFF_LIFE;
    const from = pieceAt(setup, born);
    const lean = pick(i, 5) - 0.5;
    const rise = (5 + 9 * power) * (age * 0.55 + age * age * 0.65);
    out.x = from.x * (1 - 0.6 * age) + lean * 3.2 * age + Math.sin(born * 3 + age * 5) * 0.35 * age;
    out.y = from.y + 0.35 + rise;
    out.z = from.z * (1 - 0.6 * age) + (pick(i, 6) - 0.5) * 2.4 * age;
    // În pahar aburul nu trece prin sticlă.
    if (out.y < BEAKER.height) {
      const room = BEAKER.inner - 0.5;
      const away = Math.hypot(out.x, out.z);
      if (away > room) {
        out.x *= room / away;
        out.z *= room / away;
      }
    }
    out.size = 0.8 + (3 + 3.4 * power) * Math.sqrt(age);
    out.turn = pick(i, 7) * 6.3 + lean * 1.6 * age;
    out.alpha = (0.16 + 0.42 * power) * Math.min(1, age * 7) * (1 - age) ** 1.3;
    // Aproape de flacără, aburul prinde lumina ei.
    const warm = Math.min(1, flameAt(setup, t) / 4) * Math.max(0, 1 - (out.y - level) / 7);
    out.r = 0.93;
    out.g = 0.95 - 0.33 * warm;
    out.b = 0.97 - 0.66 * warm;
  }, [setup, plan, level]);

  const bubbles = useCallback((i: number, t: number, out: Speck) => {
    const born = bornAt(i, BUBBLES, BUBBLE_LIFE, plan.contact, t);
    if (born < plan.contact || born > plan.gone) return;
    const power = vigorAt(setup, born);
    const from = pieceAt(setup, born);
    if (from.size < 0.02 || pick(i, Math.floor(born * 50)) > power + 0.25) return;
    const age = (t - born) / BUBBLE_LIFE;
    const angle = pick(i, 8) * Math.PI * 2 + born;
    const out1 = from.size * 0.55 + (0.08 + 0.5 * pick(i, 9) * power) * age;
    out.x = from.x + Math.cos(angle) * out1;
    out.z = from.z + Math.sin(angle) * out1;
    out.y = level + 0.05 + (pick(i, 10) > 0.55 ? Math.sin(age * Math.PI) * 0.75 * power : 0);
    out.size = 0.07 + 0.11 * pick(i, 11);
    out.turn = 0;
    out.alpha = 0.85 * (1 - age);
    out.r = out.g = out.b = 1;
  }, [setup, plan, level]);

  // Explozia: picături de sodiu topit și apă aruncate din pahar, apoi fumul.
  const drops = useCallback((slot: number, now: number, out: Speck) => {
    const i = Math.floor(slot / TAIL);
    const behind = slot % TAIL;
    const t = now - behind * TAIL_S;
    if (plan.burst === null || t < plan.burst) return;
    const age = t - plan.burst;
    const from = pieceAt(setup, plan.burst - 0.01);
    const metal = i % 2 === 0;
    const angle = pick(i, 12) * Math.PI * 2;
    // Când paharul se sparge, nimic nu mai ține stropii: pleacă în toate părțile.
    const wild = plan.shatters ? 1.7 : 1;
    const side = (metal ? 4 + 13 * pick(i, 13) : 2 + 8 * pick(i, 13)) * wild;
    // Unii stropi trec peste margine, ceilalți cad înapoi în apă.
    const escapes = pick(i, 22) < plan.spill;
    const up = escapes ? (metal ? 28 : 25) + 9 * pick(i, 14) : 9 + 12 * pick(i, 14);
    const y = from.y + 0.3 + up * age - (G / 2) * age * age;
    const table = 0.08;
    const lands = (up + Math.sqrt(up * up + 2 * G * (from.y + 0.3 - table))) / G;
    const at = Math.min(age, lands);
    // Cât e în pahar urcă drept; abia peste buză se împrăștie.
    const clear = plan.shatters ? 0 : (up - Math.sqrt(Math.max(0, up * up - 2 * G * (BEAKER.height - from.y)))) / G;
    const spread = Math.max(0, at - clear);
    const start = 0.9 * pick(i, 20) + 1.1 * Math.min(1, age * 4) * pick(i, 21);
    out.x = from.x * 0.6 + Math.cos(angle) * (start + side * spread);
    out.z = from.z * 0.6 + Math.sin(angle) * (start + side * spread);
    out.y = Math.max(table, age >= lands ? table : y);
    // Ce cade la loc în pahar se pierde în apă.
    if (behind && age >= lands) return;
    const inside = Math.hypot(out.x, out.z) < BEAKER.radius + 0.3;
    if (!plan.shatters && inside && age > clear + 0.1 && out.y < BEAKER.height) return;
    out.size = (metal ? 0.1 + 0.22 * pick(i, 15) ** 2 : 0.08 + 0.2 * pick(i, 15) ** 2) * (1 - behind * 0.17) * (plan.shatters ? 1.35 : 1);
    out.turn = 0;
    const cool = smooth(0.5, 2.6, age);
    out.alpha = metal ? 1 - smooth(2.4, 4, age) * 0.9 : 0.6;
    out.alpha *= 1 - behind * 0.24;
    if (metal) {
      out.r = 1 - 0.5 * cool;
      out.g = 0.6 - 0.12 * cool;
      out.b = 0.14 + 0.31 * cool;
    } else {
      out.r = 1;
      out.g = 0.62;
      out.b = 0.82;
    }
  }, [setup, plan]);

  const smoke = useCallback((i: number, t: number, out: Speck) => {
    if (plan.burst === null || t < plan.burst) return;
    const age = (t - plan.burst) / (2.6 + 1.4 * pick(i, 16));
    if (age >= 1) return;
    const angle = pick(i, 17) * Math.PI * 2;
    const push = 1 - (1 - age) ** 3;
    out.y = level + 1 + push * (4 + 13 * pick(i, 18));
    const wide = plan.shatters ? 11 : out.y > BEAKER.height ? 5 : 2;
    out.x = Math.cos(angle) * wide * push * pick(i, 19);
    out.z = Math.sin(angle) * wide * push * pick(i, 19);
    out.size = (2 + 6.5 * push) * (plan.shatters ? 1.4 : 1);
    out.turn = angle + age;
    out.alpha = 0.6 * Math.min(1, age * 14) * (1 - age) ** 1.2;
    const hot = Math.max(0, 1 - age * 4.5);
    out.r = 0.93;
    out.g = 0.93 - 0.42 * hot;
    out.b = 0.94 - 0.78 * hot;
  }, [plan, level]);

  // O singură sclipire, care se stinge lin; cu animațiile reduse abia se vede.
  const calm = useMemo(prefersReducedMotion, []);
  const flash = useCallback((_: number, t: number, out: Speck) => {
    if (plan.burst === null || t < plan.burst) return;
    const age = t - plan.burst;
    out.x = 0;
    out.y = level + 2 + age * 6;
    out.z = 0;
    out.size = (6 + 9 * smooth(0, 0.25, age)) * Math.min(1.5, 0.35 + setup.edgeMm / 15);
    out.turn = 0;
    out.alpha = (calm ? 0.2 : 0.8) * smooth(0, 0.05, age) * (1 - smooth(0.06, 0.42, age));
    out.r = 1;
    out.g = 0.5;
    out.b = 0.1;
  }, [setup, plan, level, calm]);

  return (
    <>
      <Particles count={BUBBLES} map={textures.drop} order={7} time={time} place={bubbles} />
      {plan.pops.length > 0 && <PopFx setup={setup} time={time} drop={textures.drop} soft={textures.soft} puff={textures.puff} />}
      <Flame setup={setup} time={time} />
      <Particles count={PUFFS} map={textures.puff} order={10} time={time} place={steam} />
      {plan.burst !== null && (
        <>
          <Particles count={34} map={textures.puff} order={22} time={time} place={smoke} />
          <Particles count={DROPS * TAIL} map={textures.drop} order={23} time={time} place={drops} />
          <Particles count={1} map={textures.soft} glow={0.35} order={24} time={time} place={flash} />
        </>
      )}
    </>
  );
}

function Flame({ setup, time }: { setup: Setup; time: RefObject<number> }) {
  const mesh = useRef<Mesh>(null);
  const lamp = useRef<PointLight>(null);
  const plan = useMemo(() => timelineOf(setup), [setup]);
  const material = useMemo(() => new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSize: { value: [1, 1] } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    // Flacăra stă mereu în picioare și se întoarce doar în jurul ei.
    vertexShader: /* glsl */ `
      uniform vec2 uSize;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 base = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
        base.xyz += right * position.x * uSize.x + vec3(0.0, (position.y + 0.5) * uSize.y, 0.0);
        gl_Position = projectionMatrix * viewMatrix * base;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        float y = vUv.y;
        float x = vUv.x * 2.0 - 1.0;
        float big = fbm(vec3(x * 1.3, y * 2.2 - uTime * 2.7, uTime * 0.7));
        float fine = fbm(vec3(x * 3.4, y * 5.0 - uTime * 5.2, uTime * 1.1 + 5.0));
        x += (big - 0.5) * 1.5 * y + (fine - 0.5) * 0.35 * y;
        float wide = 0.62 * pow(1.0 - y, 0.75) * (0.45 + 0.55 * smoothstep(0.0, 0.2, y));
        float body = smoothstep(0.0, 0.85, 1.0 - abs(x) / max(wide, 0.001));
        body *= 1.0 - smoothstep(0.45, 1.0, y + (fine - 0.5) * 0.7);
        float core = pow(body, 2.2) * (1.0 - y * 0.75);
        vec3 color = mix(vec3(1.0, 0.13, 0.0), vec3(1.0, 0.36, 0.015), body);
        color = mix(color, vec3(1.0, 0.72, 0.2), core);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
        float a = smoothstep(0.02, 0.5, body);
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.82);
      }`,
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(() => {
    const t = time.current;
    const tall = flameAt(setup, t);
    const { x, y, z, size } = pieceAt(setup, t);
    if (mesh.current) {
      mesh.current.visible = tall > 0.02;
      mesh.current.position.set(x, y - size * 0.2, z);
      material.uniforms.uTime.value = t;
      material.uniforms.uSize.value = [0.7 + tall * 0.62, tall * 1.25];
    }
    if (lamp.current) {
      const boom = plan.burst !== null && t >= plan.burst ? 70 * (1 - smooth(0.05, 0.8, t - plan.burst)) : 0;
      lamp.current.position.set(x, y + 1 + tall * 0.4, z);
      lamp.current.intensity = tall * 13 * (0.9 + 0.1 * Math.sin(t * 9)) + boom;
    }
  });
  return (
    <>
      <mesh ref={mesh} material={material} renderOrder={9} visible={false} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <pointLight ref={lamp} color="#ff9a3c" intensity={0} distance={40} decay={1.8} />
    </>
  );
}
