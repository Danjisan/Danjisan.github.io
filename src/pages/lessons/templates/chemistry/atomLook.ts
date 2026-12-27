import { CanvasTexture, Color, InstancedMesh, Matrix4, SRGBColorSpace, ShaderMaterial, Vector3 } from "three";

/** Culorile, numele și lumina atomilor, la fel în toate scenele 3D */

export const SODIUM_COLOR = new Color("#a9a6bd");
export const ION_COLOR = new Color("#8f5cf2");
export const HYDROGEN_COLOR = new Color("#eef4f8");
export const OXYGEN_COLOR = new Color("#e5483d");
export const HYDROXIDE_COLOR = new Color("#ff8a3c");
/** Spre ce se estompează ce nu contează acum */
export const DIM_COLOR = new Color("#1d4456");

export const glowTexture = (soft = false) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  if (!soft) fade.addColorStop(0.3, "rgba(255,255,255,1)");
  if (!soft) fade.addColorStop(0.38, "rgba(255,255,255,.42)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
};

export function nameTexture(text: string, color: string, size = 62) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.font = `800 ${size}px system-ui, 'Segoe UI', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, 64, 66);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Norul din jurul sodiului: se vede mai tare pe margine */
export const cloudMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uColor: { value: new Color("#ffe08a") } },
    vertexShader: /* glsl */ `
      varying vec3 vNormalV;
      varying vec3 vEye;
      varying float vLight;
      void main() {
        vLight = instanceColor.r;
        vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vNormalV = normalize(mat3(modelViewMatrix * instanceMatrix) * normal);
        vEye = normalize(-at.xyz);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vNormalV;
      varying vec3 vEye;
      varying float vLight;
      void main() {
        float rim = 1.0 - abs(dot(normalize(vNormalV), normalize(vEye)));
        gl_FragColor = vec4(uColor, (0.05 + 0.42 * pow(rim, 2.4)) * vLight);
        #include <colorspace_fragment>
      }`,
  });

const matrix = new Matrix4();
export const place = (mesh: InstancedMesh, i: number, at: Vector3, size: number) => mesh.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(at));
