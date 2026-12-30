import { BufferGeometry, CanvasTexture, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, ShapeGeometry } from "three";
import { COUNTIES, type County } from "../../../content/romania/counties";
import { curtainGeometry } from "./Curtain";

/** Dreptunghiul de hartă pe care îl acoperă textura cu lumina marginilor */
const [WIDE, TALL] = [10.4, 7.6];
const TEXTURE_WIDTH = 1536;
const GLOW = 0.42;
const GLOW_STEPS = 14;

const points = (flat: number[]) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]] as const);

function trace<T extends Path>(path: T, flat: number[]): T {
  points(flat).forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  return path;
}

/** Formele unui județ, cu fața de sus la z = 0, iar grosimea plăcii o dă scalarea. */
export function buildCounty({ outline, holes }: County) {
  const shape = trace(new Shape(), outline);
  shape.holes = holes.map((hole) => trace(new Path(), hole));
  const border = new BufferGeometry();
  border.setAttribute("position", new Float32BufferAttribute(points(outline).flatMap(([x, y]) => [x, y, 0]), 3));
  const top = new ShapeGeometry(shape);
  const at = top.attributes.position;
  top.setAttribute("uv", new Float32BufferAttribute(
    Array.from({ length: at.count }, (_, i) => [at.getX(i) / WIDE + 0.5, at.getY(i) / TALL + 0.5]).flat(), 2));
  return {
    slab: new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).translate(0, 0, -1),
    top,
    border,
    curtain: curtainGeometry(outline),
  };
}

/** Lumina dinspre margini spre mijloc, pentru toate județele: albă pe graniță, neagră în interior. */
export function glowTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = TEXTURE_WIDTH;
  canvas.height = Math.round((TEXTURE_WIDTH * TALL) / WIDE);
  const ctx = canvas.getContext("2d")!;
  const scale = TEXTURE_WIDTH / WIDE;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.lineJoin = "round";
  for (const { outline, holes } of COUNTIES) {
    const path = new Path2D();
    for (const ring of [outline, ...holes]) {
      points(ring).forEach(([x, y], i) => path[i ? "lineTo" : "moveTo"]((x + WIDE / 2) * scale, (TALL / 2 - y) * scale));
      path.closePath();
    }
    ctx.save();
    // Lumina unui județ nu trece la vecin.
    ctx.clip(path, "evenodd");
    for (let i = 0; i < GLOW_STEPS; i++) {
      const t = (i + 1) / GLOW_STEPS;
      const light = Math.round(255 * t ** 2.2);
      ctx.strokeStyle = `rgb(${light}, ${light}, ${light})`;
      ctx.lineWidth = 2 * GLOW * scale * (1 - t) + 2;
      ctx.stroke(path);
    }
    ctx.restore();
  }
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}
