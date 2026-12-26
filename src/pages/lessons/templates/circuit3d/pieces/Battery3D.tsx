import { memo, useEffect, useMemo } from "react";
import {
  BackSide,
  CanvasTexture,
  DoubleSide,
  ExtrudeGeometry,
  SRGBColorSpace,
  Shape,
  type BufferGeometry,
} from "three";
import { Cable } from "../Wire3D";
import type { VariantId } from "./PieceCompare";
import { BATTERY_BOX, BATTERY_MM, BODY_X, CAP, FACE_X, MINUS_LEAD, MM, PLUS_LEAD, SNAP_Z } from "./batterySpec";

/** Bateria de 9 V a probei 2, culcată pe masă, cu bornele spre stânga. Originea e în `BATTERY_AT`. */

const { x: LENGTH, y: HEIGHT, z: WIDTH } = BATTERY_BOX;
const MID_Y = HEIGHT / 2;
const NICKEL = { color: "#dcdfe3", metalness: 0.25, roughness: 0.3 };
const SILVER = { color: "#b9bfc7", metalness: 0.3, roughness: 0.32 };
const INK = "#1c1f26";

/** Dreptunghi rotunjit (z, y), întins pe x de la `from` la `to` (fracții din lungime). */
function slab(from: number, to: number, grow = 0, part: "all" | "back" | "front" = "all", longer = grow): BufferGeometry {
  const w = WIDTH / 2 + grow;
  const h = HEIGHT / 2 + grow;
  const r = 0.11 + grow;
  const s = new Shape();
  // Forma e în (-z, y): „spate” (+) e la x pozitiv.
  if (part === "front") s.moveTo(0, -h);
  else {
    s.moveTo(part === "all" ? -w + r : 0, -h);
    s.lineTo(w - r, -h);
    s.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
    s.lineTo(w, h - r);
    s.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
  }
  if (part === "back") s.lineTo(0, h);
  else {
    if (part === "front") s.lineTo(0, h);
    s.lineTo(-w + r, h);
    s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(-w, -h + r);
    s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
  }
  s.closePath();
  const geometry = new ExtrudeGeometry(s, { depth: LENGTH * (to - from) + longer * 2, bevelEnabled: false, curveSegments: 8 });
  geometry.rotateY(Math.PI / 2);
  geometry.translate(FACE_X + LENGTH * from - longer, MID_Y, 0);
  return geometry;
}

/** Plăcuța capacului: capete rotunde, întinsă de la o bornă la alta. */
function capGeometry(grow = 0): BufferGeometry {
  const r = CAP.width / 2 + grow;
  const half = CAP.length / 2 - CAP.width / 2;
  const s = new Shape();
  s.absarc(half, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.absarc(-half, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  s.closePath();
  const geometry = new ExtrudeGeometry(s, { depth: CAP.thickness + grow * 2, bevelEnabled: false, curveSegments: 14 });
  geometry.rotateY(Math.PI / 2);
  geometry.translate(CAP.from - CAP.thickness - grow, MID_Y, 0);
  return geometry;
}

interface Mark {
  text: string;
  /** Locul pe fața de sus: fracție din lungime, z, și înălțimea literei (unități) */
  at: number;
  z: number;
  size: number;
  color: string;
}

const PX = 220;
/** Tot ce e tipărit pe fața de sus, citit cu bateria culcată. */
function printTexture(marks: Mark[]): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(LENGTH * PX);
  canvas.height = Math.round(WIDTH * PX);
  const ctx = canvas.getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const { text, at, z, size, color } of marks) {
    const x = at * canvas.width;
    const y = canvas.height / 2 + z * PX;
    ctx.fillStyle = color;
    if (text === "+" || text === "−") {
      // Desenate, nu scrise: la fel de groase, oricare ar fi fontul telefonului.
      const long = size * PX;
      const thick = long * 0.24;
      ctx.fillRect(x - long / 2, y - thick / 2, long, thick);
      if (text === "+") ctx.fillRect(x - thick / 2, y - long / 2, thick, long);
    } else {
      ctx.font = `800 ${size * PX}px system-ui, sans-serif`;
      ctx.fillText(text, x, y);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const PRINT: Record<VariantId, Mark[]> = {
  A: [
    { text: "+", at: 0.1, z: SNAP_Z.plus, size: 0.17, color: INK },
    { text: "−", at: 0.1, z: SNAP_Z.minus, size: 0.17, color: INK },
    { text: "9 V", at: 0.4, z: 0, size: 0.44, color: "#ffffff" },
    { text: "6LR61", at: 0.8, z: 0, size: 0.15, color: INK },
  ],
  B: [
    { text: "+", at: 0.09, z: SNAP_Z.plus, size: 0.17, color: INK },
    { text: "−", at: 0.09, z: SNAP_Z.minus, size: 0.17, color: INK },
    { text: "9 V", at: 0.85, z: -0.14, size: 0.27, color: "#ffffff" },
    { text: "6LR61", at: 0.85, z: 0.22, size: 0.14, color: "#ffffff" },
    // Pe celule scrie ce sunt: 6LR61 = 6 celule LR61.
    ...[-1, 0, 1].map((col) => ({ text: "LR61 · 1,5 V", at: 0.49, z: col * BATTERY_MM.cell * MM, size: 0.1, color: "#ffffff" })),
  ],
  C: [
    { text: "+", at: 0.2, z: -0.19, size: 0.28, color: "#ffffff" },
    { text: "−", at: 0.2, z: 0.24, size: 0.28, color: "#ffffff" },
    { text: "9 V", at: 0.66, z: 0.03, size: 0.46, color: "#ffffff" },
  ],
};

/** Bucățile învelișului, de la borne spre fund. */
const SLEEVE: Record<VariantId, { from: number; to: number; color: string; part?: "back" | "front"; clear?: boolean }[]> = {
  A: [
    { from: 0, to: 0.19, ...SILVER },
    { from: 0.19, to: 0.61, color: "#c2202a" },
    { from: 0.61, to: 1, ...SILVER },
  ],
  B: [
    { from: 0, to: 0.18, ...SILVER },
    { from: 0.18, to: 0.7, color: "#dfeaf2", clear: true },
    { from: 0.7, to: 1, color: "#c2202a" },
  ],
  C: [
    { from: 0, to: 1, color: "#e23a3f", part: "back" },
    { from: 0, to: 1, color: "#343b49", part: "front" },
  ],
};

/** Borna +: mică, rotundă. Borna −: mai mare, crestată, larg deschisă. Privesc spre stânga. */
function Snap({ kind, scale, outline }: { kind: "plus" | "minus"; scale: number; outline: boolean }) {
  const height = (BATTERY_MM.total - BATTERY_MM.length) * MM;
  const [base, top] = kind === "plus" ? [2.8, 2.7] : [2.9, 4.1];
  return (
    <group position={[FACE_X, MID_Y, SNAP_Z[kind]]} rotation={[0, 0, Math.PI / 2]} scale={scale}>
      <mesh position={[0, 0.008, 0]}>
        <cylinderGeometry args={[4 * MM, 4 * MM, 0.016, 24]} />
        <meshStandardMaterial {...NICKEL} />
      </mesh>
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[top * MM, base * MM, height, kind === "plus" ? 24 : 6, 1, true]} />
        <meshStandardMaterial {...NICKEL} side={DoubleSide} flatShading={kind === "minus"} />
      </mesh>
      <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, Math.PI / 6]}>
        <torusGeometry args={[(top - 0.3) * MM, 0.45 * MM, 8, kind === "plus" ? 24 : 6]} />
        <meshStandardMaterial {...NICKEL} />
      </mesh>
      {/* Fundul bornei, mai închis, ca să se vadă că e goală pe dinăuntru */}
      <mesh position={[0, height * 0.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.5 * MM, 24]} />
        <meshStandardMaterial color="#6d7077" metalness={0.3} roughness={0.5} />
      </mesh>
      {outline && (
        <mesh position={[0, height / 2, 0]}>
          <cylinderGeometry args={[(top + 0.9) * MM, (top + 0.9) * MM, height + 0.03, 20]} />
          <meshBasicMaterial color={INK} side={BackSide} />
        </mesh>
      )}
    </group>
  );
}

const R = BATTERY_MM.cell / 2;
/** Cele 6 celule, în ordinea în care sunt legate: de la borna − la borna +, șerpuit. */
const CELLS = [[-1, 1], [-1, 0], [-1, -1], [1, -1], [1, 0], [1, 1]].map(([row, col], i) => ({
  y: MID_Y + row * R * MM * 0.98,
  z: col * BATTERY_MM.cell * MM,
  /** + al celulei e spre borne la una da, la una nu; așa se leagă + cu − pe drumul cel mai scurt */
  plusNear: i % 2 === 1,
}));

/** Celulele și plăcuțele de metal care le leagă în serie. */
function Cells() {
  const length = BATTERY_MM.cellLength * MM;
  const near = BODY_X - length / 2;
  const far = BODY_X + length / 2;
  return (
    <group>
      {CELLS.map(({ y, z, plusNear }, i) => (
        <group key={i} position={[BODY_X, y, z]} rotation={[0, 0, plusNear ? Math.PI / 2 : -Math.PI / 2]}>
          <mesh castShadow>
            <cylinderGeometry args={[(R - 0.12) * MM, (R - 0.12) * MM, length, 24]} />
            <meshStandardMaterial color="#2f7fd0" roughness={0.35} />
          </mesh>
          {/* Dunga de la capătul + al fiecărei celule */}
          <mesh position={[0, length * 0.27, 0]}>
            <cylinderGeometry args={[(R - 0.06) * MM, (R - 0.06) * MM, length * 0.1, 24, 1, true]} />
            <meshStandardMaterial color="#e8b63a" roughness={0.4} />
          </mesh>
        </group>
      ))}
      {CELLS.slice(1).map((cell, i) => {
        const before = CELLS[i];
        return (
          <mesh key={i} position={[i % 2 ? near - 0.012 : far + 0.012, (cell.y + before.y) / 2, (cell.z + before.z) / 2]}>
            <boxGeometry args={[0.014, Math.abs(cell.y - before.y) + 0.12, Math.abs(cell.z - before.z) + 0.12]} />
            <meshStandardMaterial {...NICKEL} />
          </mesh>
        );
      })}
    </group>
  );
}

export interface Battery3DProps {
  variant: VariantId;
  /** Capacul cu cele două fire; fără el se văd bornele */
  cap?: boolean;
  /** Curentul bateriei; prin firul roșu iese, prin cel negru se întoarce */
  current?: number;
  danger?: boolean;
}

export default memo(function Battery3D({ variant, cap = true, current = 0, danger = false }: Battery3DProps) {
  const drawn = variant === "C";
  const parts = useMemo(() => ({
    sleeve: SLEEVE[variant].map(({ from, to, part }) => slab(from, to, 0, part)),
    // Capetele de plastic negru, puțin înăuntrul învelișului
    end: slab(0, 1, -0.04, "all", 0.006),
    cap: capGeometry(),
    outline: slab(0, 1, 0.022),
    capOutline: capGeometry(0.02),
    print: printTexture(PRINT[variant]),
  }), [variant]);
  useEffect(() => () => {
    [...parts.sleeve, parts.end, parts.cap, parts.outline, parts.capOutline, parts.print].forEach((p) => p.dispose());
  }, [parts]);

  return (
    <group>
      {SLEEVE[variant].map(({ from, color, clear, part }, i) =>
        clear ? (
          <mesh key={i} geometry={parts.sleeve[i]} renderOrder={2}>
            <meshStandardMaterial color={color} roughness={0.12} transparent opacity={0.28} depthWrite={false} />
          </mesh>
        ) : (
          <mesh key={`${from}${part}`} geometry={parts.sleeve[i]} castShadow receiveShadow>
            <meshStandardMaterial {...SILVER} color={color} metalness={drawn ? 0 : SILVER.metalness} roughness={drawn ? 0.6 : SILVER.roughness} />
          </mesh>
        ),
      )}
      {variant === "B" && <Cells />}
      {variant === "A" && (
        <mesh geometry={parts.end}>
          <meshStandardMaterial color="#1b1d22" roughness={0.7} />
        </mesh>
      )}
      <mesh position={[BODY_X, HEIGHT + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <planeGeometry args={[LENGTH, WIDTH]} />
        <meshStandardMaterial map={parts.print} transparent depthWrite={false} roughness={0.5} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      {drawn && (
        <mesh geometry={parts.outline}>
          <meshBasicMaterial color={INK} side={BackSide} />
        </mesh>
      )}

      <Snap kind="plus" scale={drawn ? 1.2 : 1} outline={drawn} />
      <Snap kind="minus" scale={drawn ? 1.2 : 1} outline={drawn} />

      {cap && (
        <>
          <mesh geometry={parts.cap} castShadow>
            <meshStandardMaterial color="#1f2229" roughness={0.65} />
          </mesh>
          {drawn && (
            <mesh geometry={parts.capOutline}>
              <meshBasicMaterial color="#05060a" side={BackSide} />
            </mesh>
          )}
          <Cable curve={PLUS_LEAD} color="#e02a2a" current={current} danger={danger} />
          <Cable curve={MINUS_LEAD} color="#23252c" current={-current} danger={danger} />
        </>
      )}
    </group>
  );
});
