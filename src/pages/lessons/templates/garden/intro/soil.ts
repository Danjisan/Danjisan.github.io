import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

/** Relieful grădinii: brazde cu coama rotunjită și pământ neregulat, fără React. */

export const COLUMN_GAP = 0.2;
export const ROW_GAP = 0.27;

export interface FieldLayout {
  columns: number;
  rows: number;
}

/** Marginile unui petic de pământ săpat (m) */
export interface Bed {
  left: number;
  right: number;
  front: number;
  back: number;
}

export function bedOf({ columns, rows }: FieldLayout): Bed {
  const half = (columns * COLUMN_GAP) / 2 + 0.2;
  return { left: -half, right: half, front: 0.24, back: -(rows - 1) * ROW_GAP - 0.24 };
}

/** Număr „la întâmplare” 0..1, mereu același pentru aceleași intrări. */
export function hash(x: number, y: number, k = 0): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Zgomot neted, 0..1 */
export function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi));
  const v = (y - yi) ** 2 * (3 - 2 * (y - yi));
  const a = hash(xi, yi) + (hash(xi + 1, yi) - hash(xi, yi)) * u;
  const b = hash(xi, yi + 1) + (hash(xi + 1, yi + 1) - hash(xi, yi + 1)) * u;
  return a + (b - a) * v;
}

/** 1 pe coama brazdei, 0 în șanț; coama șerpuiește puțin */
export function ridgeAt(x: number, z: number): number {
  const wander = 0.03 * (noise(x * 2.3 + 9, z * 1.5) - 0.5);
  return 0.5 + 0.5 * Math.cos(((z + wander) / ROW_GAP) * 2 * Math.PI);
}

/** Înălțimea pământului; coama brazdei e pe la y = 0, unde pornesc plantele. */
export function soilHeight(x: number, z: number): number {
  const ridge = ridgeAt(x, z) ** 0.75;
  const lumps = 0.02 * (noise(x * 14, z * 14) - 0.5) + 0.011 * (noise(x * 41, z * 41) - 0.5);
  return -0.055 * (1 - ridge) + lumps;
}

/** Textură mică, care se repetă fără cusături: pete și fire, în tonuri de gri, colorate de material. */
export function grainTexture(kind: "soil" | "grass"): CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#c4c4c4";
  g.fillRect(0, 0, size, size);
  const count = kind === "soil" ? 2600 : 3400;
  for (let i = 0; i < count; i++) {
    const x = hash(i, 1) * size;
    const y = hash(i, 2) * size;
    const tone = Math.round((kind === "soil" ? 150 : 120) + 105 * hash(i, 3));
    const r = kind === "soil" ? 0.6 + 3.4 * hash(i, 4) ** 3 : 1;
    g.fillStyle = g.strokeStyle = `rgba(${tone},${tone},${tone},0.55)`;
    // Ce iese pe o margine intră pe cealaltă
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        if (x + dx < -14 || x + dx > size + 14 || y + dy < -14 || y + dy > size + 14) continue;
        g.beginPath();
        if (kind === "soil") {
          g.ellipse(x + dx, y + dy, r * 1.3, r, hash(i, 5) * 3, 0, 7);
          g.fill();
        } else {
          g.moveTo(x + dx, y + dy);
          g.lineTo(x + dx + 6 * (hash(i, 5) - 0.5), y + dy - 4 - 7 * hash(i, 6));
          g.stroke();
        }
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
