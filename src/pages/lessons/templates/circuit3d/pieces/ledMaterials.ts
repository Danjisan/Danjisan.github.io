import {
  AddEquation,
  CanvasTexture,
  Color,
  CustomBlending,
  DoubleSide,
  DstColorFactor,
  OneFactor,
  ShaderMaterial,
  ZeroFactor,
} from "three";
import type { LedShape, LedVariant } from "./ledSpec";

/**
 * Materialele LED-ului aprins. Culorile sunt scrise direct (fără „tone mapping”), fiindcă acesta albește
 * roșul puternic: exact pata albă care făcea LED-ul din proba 1 să pară bec.
 */

interface ShellLook {
  tint: string;
  /** Opacitatea stinsă, privită drept */
  alpha: number;
  /** Cât de mult se umple toată capsula de lumină */
  fill: number;
  /** Cât de tare și cât de lat se vede cipul prin capsulă */
  core: number;
  spot: number;
  litAlpha: number;
  gloss: number;
  shine: number;
  /** Umbre și lumini în trepte, ca într-un desen */
  steps: boolean;
}

/** Culorile în care se vede LED-ul; numele sunt cele din catalog. */
export type LedColor = "red" | "yellow" | "green" | "blue" | "white";

/** Lumina unei lanterne: pata de pe perete și sticla aprinsă */
export interface Beam {
  light: string;
  glass: string;
}

type Rgb = [number, number, number];

export const LED_COLORS: Record<LedColor, {
  /** Capsula stinsă; lipsește = roșul variantei */
  tint?: string;
  deep: Rgb;
  lit: Rgb;
  hot: Rgb;
  pool: Rgb;
  halo: string;
  die: string;
  metal: string;
  lamp: string;
  /** Printr-o lanternă */
  beam: Beam;
}> = {
  red: { deep: [0.5, 0.004, 0.006], lit: [1, 0.05, 0.03], hot: [1, 0.24, 0.14], pool: [1.25, 0.2, 0.14], halo: "#ff1c10", die: "#ff4a30", metal: "#ff1808", lamp: "#ff2a1a", beam: { light: "#ff2a18", glass: "#ff5a45" } },
  yellow: { tint: "#d99a10", deep: [0.55, 0.22, 0.006], lit: [1, 0.55, 0.04], hot: [1, 0.84, 0.36], pool: [1.35, 1, 0.4], halo: "#ffb22a", die: "#ffe08a", metal: "#ffa51f", lamp: "#ffb43a", beam: { light: "#ffb43a", glass: "#ffd37a" } },
  green: { tint: "#17a34a", deep: [0.004, 0.32, 0.05], lit: [0.06, 0.95, 0.22], hot: [0.62, 1, 0.66], pool: [0.45, 1.3, 0.5], halo: "#2dff6a", die: "#a6ffbc", metal: "#18ff50", lamp: "#38ff6e", beam: { light: "#38ff66", glass: "#8dffab" } },
  blue: { tint: "#2a5fd8", deep: [0.006, 0.06, 0.5], lit: [0.08, 0.36, 1], hot: [0.6, 0.8, 1], pool: [0.45, 0.75, 1.5], halo: "#3a80ff", die: "#b4d2ff", metal: "#2468ff", lamp: "#3f80ff", beam: { light: "#3a78ff", glass: "#8ab6ff" } },
  white: { tint: "#b4c0c9", deep: [0.8, 0.86, 0.95], lit: [1, 1, 1], hot: [1, 1, 1], pool: [3, 3.1, 3.4], halo: "#eaf4ff", die: "#ffffff", metal: "#e8f2ff", lamp: "#f2f7ff", beam: { light: "#f4f8ff", glass: "#ffffff" } },
};

const LOOKS: Record<LedVariant, ShellLook> = {
  A: { tint: "#c8141a", alpha: 0.74, fill: 0.95, core: 0.35, spot: 0.2, litAlpha: 0.97, gloss: 0.35, shine: 28, steps: false },
  B: { tint: "#d8141c", alpha: 0.52, fill: 0.78, core: 1.1, spot: 0.16, litAlpha: 0.62, gloss: 0.95, shine: 160, steps: false },
  C: { tint: "#e3262b", alpha: 0.5, fill: 0.8, core: 0.6, spot: 0.2, litAlpha: 0.9, gloss: 0.9, shine: 60, steps: true },
};

const VERTEX = /* glsl */ `
  uniform float uDieY;
  varying vec3 vNormalV;
  varying vec3 vPoint;
  varying vec3 vDie;
  varying float vY;
  void main() {
    vNormalV = normalMatrix * normal;
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    vPoint = p.xyz;
    vDie = (modelViewMatrix * vec4(0.0, uDieY, 0.0, 1.0)).xyz;
    vY = position.y;
    gl_Position = projectionMatrix * p;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uTint, uDeep, uLit, uHot;
  uniform float uDieY, uLevel, uOver, uBurn;
  uniform float uAlpha, uFill, uCore, uSpot, uLitAlpha, uGloss, uShine;
  uniform bool uSteps;
  varying vec3 vNormalV;
  varying vec3 vPoint;
  varying vec3 vDie;
  varying float vY;

  float stepped(float x) { return floor(clamp(x, 0.0, 1.0) * 3.0 + 0.5) / 3.0; }

  void main() {
    vec3 n = normalize(vNormalV) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 v = normalize(-vPoint);
    vec3 l = normalize((viewMatrix * vec4(-3.5, 8.0, 3.0, 0.0)).xyz);
    float rim = 1.0 - abs(dot(n, v));
    float lit = max(dot(n, l), 0.0);
    if (uSteps) lit = lit > 0.5 ? 0.85 : 0.3;

    // Cât de aproape de cip trece privirea: lumina se vede înăuntru, din orice parte te uiți.
    float d = length(cross(-v, vDie));
    float spot = exp(-d * d / (uSpot * uSpot));
    // Cipul luminează în sus: sub el capsula rămâne mai închisă, iar baza prinde o dungă de lumină.
    float above = smoothstep(uDieY - 0.05, uDieY + 0.09, vY);
    float base = 0.35 * (1.0 - smoothstep(0.0, 0.12, vY));
    float glow = uFill * (0.34 + 0.66 * above + base) * (1.0 - 0.3 * rim) + uCore * spot;
    if (uSteps) glow = stepped(glow * 0.8) * 1.25;
    float light = uLevel * glow;
    float amount = 1.0 - exp(-5.0 * light);

    vec3 off = uTint * (0.24 + 0.42 * lit);
    vec3 soot = mix(vec3(0.035, 0.02, 0.018), uTint * 0.12, smoothstep(0.1, 0.34, d));
    off = mix(off, soot, uBurn);

    vec3 hot = mix(uHot, vec3(1.0, 0.5, 0.08), uOver);
    vec3 on = mix(uDeep, uLit, clamp((light - 0.12) * 1.1, 0.0, 1.0));
    on = mix(on, hot, clamp(spot * uLevel * uLevel * uLevel * (0.8 + 0.2 * uOver) + uOver * 0.12 * above, 0.0, 1.0));

    vec3 color = mix(off, on, amount);
    float alpha = mix(uAlpha, 0.96, pow(rim, 2.2) * 0.8);
    alpha = mix(alpha, 0.93, uBurn * (1.0 - smoothstep(0.12, 0.4, d)));
    alpha = mix(alpha, max(alpha, uLitAlpha), amount);

    float s = pow(max(dot(n, normalize(l + v)), 0.0), uShine);
    if (uSteps) s = step(0.5, s);
    s *= uGloss * (gl_FrontFacing ? 1.0 : 0.25) * (1.0 - 0.6 * uBurn);
    color = mix(color, vec3(1.0, 0.86, 0.84), s);
    gl_FragColor = vec4(color, max(alpha, s));
    #include <colorspace_fragment>
  }
`;

export function shellMaterial(variant: LedVariant, shape: LedShape, color: LedColor): ShaderMaterial {
  const look = LOOKS[variant];
  const { tint = look.tint, deep, lit, hot } = LED_COLORS[color];
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    side: DoubleSide,
    toneMapped: false,
    uniforms: {
      uTint: { value: new Color(tint) },
      uDeep: { value: deep },
      uLit: { value: lit },
      uHot: { value: hot },
      uDieY: { value: shape.dieY },
      uLevel: { value: 0 },
      uOver: { value: 0 },
      uBurn: { value: 0 },
      uAlpha: { value: look.alpha },
      uFill: { value: look.fill },
      uCore: { value: look.core },
      uSpot: { value: look.spot },
      uLitAlpha: { value: look.litAlpha },
      uGloss: { value: look.gloss },
      uShine: { value: look.shine },
      uSteps: { value: look.steps },
    },
  });
  // Întâi peretele din spate, apoi cel din față: altfel capsula transparentă pare plată.
  material.forceSinglePass = false;
  return material;
}

/** Pata de lumină de pe masă: înmulțește culoarea lemnului, deci fibra se vede și culoarea rămâne curată. */
export function poolMaterial(steps: boolean, color: LedColor): ShaderMaterial {
  // Înmulțirea se oprește la 1, deci doar colorează. Lumina albă trebuie să deschidă lemnul: se adaugă peste el.
  const brightens = color === "white";
  return new ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      uniform float uStrength, uOver;
      varying vec2 vUv;
      void main() {
        float r = clamp(1.0 - length(vUv - 0.5) * 2.0, 0.0, 1.0);
        float a = ${steps ? "(step(0.02, r) + step(0.35, r) + step(0.62, r)) / 3.0" : "r * r * (3.0 - 2.0 * r)"};
        vec3 light = mix(uLight, vec3(1.45, 0.3, 0.12), uOver);
        gl_FragColor = vec4(mix(vec3(1.0), light, a * uStrength)${brightens ? " - 1.0" : ""}, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: DstColorFactor,
    blendDst: brightens ? OneFactor : ZeroFactor,
    uniforms: { uLight: { value: LED_COLORS[color].pool }, uStrength: { value: 0 }, uOver: { value: 0 } },
  });
}

/** Haloul: moale la A și B, în inele la C. Alb în textură; culoarea vine din material. */
export function haloTexture(steps: boolean): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  if (steps) {
    for (const [radius, alpha] of [[63, 0.28], [47, 0.34], [32, 0.45]]) {
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.beginPath();
      ctx.arc(64, 64, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.3, "rgba(255,255,255,.62)");
    gradient.addColorStop(0.62, "rgba(255,255,255,.18)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new CanvasTexture(canvas);
}
