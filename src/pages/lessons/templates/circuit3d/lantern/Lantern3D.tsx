import { memo, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  CanvasTexture,
  CircleGeometry,
  DoubleSide,
  LatheGeometry,
  MathUtils,
  SRGBColorSpace,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
  type Group,
  type Material,
  type Mesh,
} from "three";
import { prefersReducedMotion, useCalm, useSwitched } from "../calm";
import Led3D from "../pieces/Led3D";
import type { LedColor } from "../pieces/ledMaterials";
import Resistor3D from "../pieces/Resistor3D";
import { LED_REACH, SIDE_REACH, TERMINAL_Y } from "../layout";
import {
  CELL,
  CELLS_HALF,
  CELLS_MINUS,
  CELLS_PLUS,
  HEAD_FRONT,
  LANTERN_FRAME,
  NIPPLE,
  PIECES,
  SHELL,
  WALL,
  linkCurve,
  moveAt,
  poseAt,
  type LinkId,
  type PieceId,
} from "./lanternLayout";
import { circle, coil, strip, sweep, sweepGeometry } from "./sweep";

/** Lanterna: corpul, piesele din ea și drumul lor până pe masă. 0 = închisă, 1 = tăiată, 2 = pe masă. */
export type LanternStep = 0 | 1 | 2;

const NICKEL = { color: "#dcdfe3", metalness: 0.25, roughness: 0.3 };
const COPPER = { color: "#c67f4e", metalness: 0.3, roughness: 0.35 };
const PAINT = { color: "#2b6f8f", metalness: 0.15, roughness: 0.4 };

/* ── Corpul ────────────────────────────────────────────────────────── */

const INNER: [number, number][] = SHELL.filter(([, r]) => r !== 0.37).map(([z, r]) => [z, r - WALL]);
/** Unde încep, în jurul axei, jumătatea de jos și cea de sus */
const HALF_START = { low: Math.PI / 2, up: -Math.PI / 2 };

function halfLathe(outline: [number, number][], half: keyof typeof HALF_START): LatheGeometry {
  // LatheGeometry rotește în jurul lui y; întors, y ajunge pe -z, spre capul lanternei.
  const geometry = new LatheGeometry(outline.map(([z, r]) => new Vector2(r, -z)), 28, HALF_START[half], Math.PI);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** Fața tăieturii: grosimea peretelui, de o parte și de alta */
function cutGeometry(): ShapeGeometry {
  const sides = [1, -1].map((side) => {
    const shape = new Shape();
    [...SHELL, ...[...INNER].reverse()].forEach(([z, r], i) => (i ? shape.lineTo(side * r, -z) : shape.moveTo(side * r, -z)));
    return shape;
  });
  const geometry = new ShapeGeometry(sides);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

const REFLECTOR: [number, number][] = [[-1.94, 0.15], [-2.05, 0.3], [-2.25, 0.45], [-2.6, 0.59]];

function Half({ half, paint = PAINT.color }: { half: keyof typeof HALF_START; paint?: string }) {
  const parts = useMemo(() => {
    const glass = new CircleGeometry(0.61, 28, half === "low" ? Math.PI : 0, Math.PI);
    glass.translate(0, 0, HEAD_FRONT);
    return { outer: halfLathe(SHELL, half), inner: halfLathe(INNER, half), reflector: halfLathe(REFLECTOR, half), glass };
  }, [half]);
  useEffect(() => () => Object.values(parts).forEach((g) => g.dispose()), [parts]);
  const fades = half === "up";
  return (
    <>
      <mesh geometry={parts.outer} castShadow receiveShadow>
        <meshStandardMaterial {...PAINT} color={paint} side={DoubleSide} transparent={fades} />
      </mesh>
      <mesh geometry={parts.inner} receiveShadow>
        <meshStandardMaterial color="#8fa3ad" roughness={0.6} side={DoubleSide} transparent={fades} />
      </mesh>
      <mesh geometry={parts.reflector}>
        <meshStandardMaterial color="#eef1f4" metalness={0.35} roughness={0.2} side={DoubleSide} transparent={fades} />
      </mesh>
      <mesh geometry={parts.glass} renderOrder={5}>
        <meshStandardMaterial color="#dceaf2" roughness={0.1} side={DoubleSide} transparent opacity={0.3} depthWrite={false} userData={{ opacity: 0.3 }} />
      </mesh>
    </>
  );
}

/** Lanterna închisă, văzută de departe; axa e pe z, cu capul spre z negativ. */
export function LanternBody({ paint }: { paint?: string }) {
  return (
    <>
      <Half half="low" paint={paint} />
      <Half half="up" paint={paint} />
    </>
  );
}

/* ── Piesele care nu erau pe masa din proba 2 ──────────────────────── */

/** Învelișul unei celule, desfășurat: pe lat e înconjurul ei, sus e capătul +. */
function cellTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#2f7fd0";
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = "#e8b63a";
  ctx.fillRect(0, 0, 512, 120);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const x of [128, 384]) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = "#1c1f26";
    ctx.fillRect(38, -7, 44, 14);
    ctx.fillRect(53, -22, 14, 44);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 76px system-ui, sans-serif";
    ctx.fillText("1,5 V", 262, 0);
    ctx.font = "700 44px system-ui, sans-serif";
    ctx.fillText("LR14", 430, 0);
    ctx.restore();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Trei baterii în rând pe x, cu + spre stânga. */
export function Cells({ empty = false }: { /** Golite: cu eticheta ștearsă */ empty?: boolean }) {
  const print = useMemo(cellTexture, []);
  useEffect(() => () => print.dispose(), [print]);
  return [0, 1, 2].map((i) => {
    const x = -CELLS_HALF + (i + 0.5) * CELL.length;
    const body = CELL.length - NIPPLE;
    return (
      <group key={i} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <mesh castShadow>
          <cylinderGeometry args={[CELL.radius, CELL.radius, body, 28, 1, true]} />
          <meshStandardMaterial map={print} color={empty ? "#6f6a66" : "#fff"} roughness={empty ? 0.9 : 0.35} />
        </mesh>
        {[1, -1].map((side) => (
          <mesh key={side} position={[0, (side * body) / 2, 0]} rotation={[(-side * Math.PI) / 2, 0, 0]}>
            <circleGeometry args={[CELL.radius, 28]} />
            <meshStandardMaterial {...NICKEL} />
          </mesh>
        ))}
        <mesh position={[0, body / 2 + NIPPLE / 2, 0]}>
          <cylinderGeometry args={[0.075, 0.085, NIPPLE, 18]} />
          <meshStandardMaterial {...NICKEL} />
        </mesh>
      </group>
    );
  });
}

/** Butonul din coadă: o carcasă cu un capac de cauciuc, care se apasă pe y. */
export function Button({ pressed }: { pressed: boolean }) {
  const cap = useRef<Mesh>(null);
  useSwitched(pressed ? 1 : 0, (down) => cap.current?.scale.set(1, 0.75 - 0.4 * down, 1));
  return (
    <group>
      <mesh position={[0, 0.08, 0]} castShadow>
        <cylinderGeometry args={[0.27, 0.27, 0.16, 28]} />
        <meshStandardMaterial color="#3a3f48" roughness={0.5} />
      </mesh>
      <mesh ref={cap} position={[0, 0.16, 0]} scale={[1, 0.75, 1]} castShadow>
        <sphereGeometry args={[0.18, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#e2662c" roughness={0.75} />
      </mesh>
    </group>
  );
}

/** Capetele de metal cu bucle: cresc abia pe masă, unde e loc de ele. */
function Loops({ at, legs = false }: { at: [number, number, number][]; legs?: boolean }) {
  return at.map(([x, y, z]) => (
    <group key={`${x}${z}`}>
      <mesh position={[x, y, z]} castShadow>
        <sphereGeometry args={[0.085, 16, 12]} />
        <meshStandardMaterial color="#e9c46a" metalness={0.5} roughness={0.35} />
      </mesh>
      {legs && (
        <mesh position={[0, y, z * 0.62]}>
          <boxGeometry args={[0.055, 0.045, Math.abs(z) * 0.76]} />
          <meshStandardMaterial {...NICKEL} />
        </mesh>
      )}
    </group>
  ));
}

/* ── Arcul, banda și contactele ────────────────────────────────────── */

const LINK_IDS: LinkId[] = ["spring", "band", "lead", "contact", "plus", "minus"];
/** Benzile bateriilor rămân și când celelalte se schimbă în fire cu clești: de ele se prind cleștii. */
const STAYS = new Set<LinkId>(["plus", "minus"]);
const STEPS: Record<LinkId, number> = { spring: 170, band: 40, lead: 20, contact: 16, plus: 20, minus: 20 };
const SECTIONS = { spring: circle(0.02, 6), band: strip(0.15, 0.022), lead: circle(0.026, 8), contact: strip(0.13, 0.022), plus: strip(0.15, 0.024), minus: strip(0.15, 0.024) };
const MATERIALS = { spring: NICKEL, band: COPPER, lead: NICKEL, contact: COPPER, plus: COPPER, minus: COPPER };
const COIL_TURNS = 8;
const UP = new Vector3(0, 1, 0);
const ACROSS_CELLS = new Vector3(0, 0, 1);

function shapeLink(id: LinkId, geometry: ReturnType<typeof sweepGeometry>, out: number, repaired: boolean) {
  const curve = linkCurve(id, out, repaired);
  const move = moveAt(out);
  if (id === "spring") {
    const { points, out: outward } = coil(curve, MathUtils.lerp(0.19, 0.1, move), COIL_TURNS, STEPS.spring);
    sweep(geometry, points, SECTIONS.spring, (i) => outward[i]);
    return;
  }
  const flat = (t: number) => new Vector3().crossVectors(UP, curve.getTangent(t)).normalize();
  // Banda stă în picioare pe peretele lanternei și se culcă pe masă.
  if (STAYS.has(id)) {
    // Lățimea e de-a latul bateriilor lângă ele și se culcă spre capătul liber.
    const across = ACROSS_CELLS.clone().applyQuaternion(poseAt("cells", out).turn);
    const along = new Vector3(1, 0, 0);
    sweep(geometry, curve.getPoints(STEPS[id]), SECTIONS[id], (i) => across.clone().lerp(along, move * MathUtils.smoothstep(i / STEPS[id], 0.05, 0.6)));
    return;
  }
  const side = (i: number) => (id === "band" ? UP.clone().lerp(flat(i / STEPS[id]).negate(), move) : id === "lead" ? UP : flat(i / STEPS[id]));
  sweep(geometry, curve.getPoints(STEPS[id]), SECTIONS[id], side);
}

/* ── Mișcarea ──────────────────────────────────────────────────────── */

/** Cât durează fiecare parte, în secunde; întoarcerea e mai rapidă. */
const SECONDS = { lid: 0.9, out: 3, back: 1.8 };

function setOpacity(group: Group, opacity: number) {
  group.visible = opacity > 0;
  group.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const material = mesh.material as Material;
    material.opacity = opacity * ((material.userData.opacity as number | undefined) ?? 1);
    mesh.castShadow = opacity > 0.6 && material.userData.opacity === undefined;
  });
}

export default memo(function Lantern3D({ step, ledMax, ledColor = "red", reversed = false, paint, ohms, current, pressed, clips, repaired, onSettled, children }: {
  step: LanternStep;
  /** Curentul prin LED cât e pe masă */
  current: number;
  pressed: boolean;
  /** În locul arcului și al benzii sunt fire cu clești */
  clips: boolean;
  repaired: boolean;
  ledMax: number;
  ledColor?: LedColor;
  /** LED-ul e pus invers; se întoarce lin când se schimbă */
  reversed?: boolean;
  /** Culoarea corpului */
  paint?: string;
  ohms: number;
  /** Piesele au ajuns la locul lor */
  onSettled: (step: LanternStep) => void;
  /** Ce e prins de corp și pleacă odată cu el, în coordonatele lanternei */
  children?: ReactNode;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const shell = useRef<Group>(null);
  const lid = useRef<Group>(null);
  const face = useRef<Mesh>(null);
  const pieces = useRef(new Map<PieceId, Group>());
  const loops = useRef(new Map<PieceId, Group>());
  const now = useRef<number | null>(null);
  const linkMeshes = useRef(new Map<LinkId, Mesh>());
  const spin = useRef<Group>(null);
  useCalm(reversed ? 1 : 0, (half) => {
    if (!spin.current) return;
    // Se ridică puțin cât se întoarce, ca picioarele să treacă peste capete.
    spin.current.rotation.y = Math.PI * MathUtils.smoothstep(half, 0, 1);
    spin.current.position.y = 0.35 * Math.sin(Math.PI * half);
  });
  const links = useMemo(() => LINK_IDS.map((id) => ({ id, geometry: sweepGeometry(STEPS[id], SECTIONS[id].length) })), []);
  const cut = useMemo(cutGeometry, []);
  useEffect(() => () => {
    links.forEach(({ geometry }) => geometry.dispose());
    cut.dispose();
  }, [links, cut]);
  useEffect(() => invalidate(), [step, invalidate]);

  const pose = (u: number) => {
    const open = MathUtils.smoothstep(u, 0, 1);
    const out = Math.max(0, u - 1);
    if (lid.current) {
      lid.current.position.y = open * 1.1;
      setOpacity(lid.current, 1 - open);
    }
    if (face.current) face.current.visible = open > 0;
    if (shell.current) {
      // Corpul gol pleacă spre fundul mesei după ce piesele s-au ridicat din el.
      const away = MathUtils.smoothstep(out, 0.2, 0.8);
      shell.current.position.copy(LANTERN_FRAME.position).setZ(-13 * away);
      shell.current.visible = away < 1;
    }
    for (const id of PIECES) {
      const { position, turn, scale } = poseAt(id, out);
      const group = pieces.current.get(id);
      group?.position.copy(position);
      group?.quaternion.copy(turn);
      group?.scale.setScalar(scale);
      const ends = loops.current.get(id);
      const size = MathUtils.smoothstep(out, 0.6, 1);
      ends?.scale.setScalar(Math.max(0.001, size));
      if (ends) ends.visible = size > 0;
    }
    for (const { id, geometry } of links) shapeLink(id, geometry, out, repaired);
  };

  useEffect(() => {
    // Lamela reparată are altă formă, chiar dacă piesele stau pe loc.
    if (now.current !== null) for (const { id, geometry } of links) shapeLink(id, geometry, Math.max(0, now.current - 1), repaired);
    invalidate();
  }, [links, repaired, invalidate]);

  useCalm(clips ? 1 : 0, (gone) => {
    for (const [id, mesh] of linkMeshes.current) {
      if (STAYS.has(id)) continue;
      mesh.visible = gone < 1;
      mesh.castShadow = gone < 0.5;
      (mesh.material as Material).opacity = 1 - gone;
    }
  });

  useFrame((_, dt) => {
    const from = now.current;
    if (from === step) return;
    let next: number = step;
    if (from !== null && !prefersReducedMotion()) {
      const seconds = from > 1 || (from === 1 && step > 1) ? (step > from ? SECONDS.out : SECONDS.back) : SECONDS.lid;
      const move = Math.min(dt, 0.05) / seconds;
      next = Math.abs(step - from) <= move ? step : from + Math.sign(step - from) * move;
    }
    now.current = next;
    pose(next);
    if (next === step) onSettled(step);
    else invalidate();
  });

  const pieceRef = (id: PieceId) => (g: Group | null) => {
    if (g) pieces.current.set(id, g);
  };
  const loopRef = (id: PieceId) => (g: Group | null) => {
    if (g) loops.current.set(id, g);
  };

  return (
    <>
      <group ref={shell} quaternion={LANTERN_FRAME.turn}>
        <Half half="low" paint={paint} />
        <mesh ref={face} geometry={cut} position={[0, 0.001, 0]}>
          <meshStandardMaterial color="#f2c14e" roughness={0.7} side={DoubleSide} />
        </mesh>
        <group ref={lid}><Half half="up" paint={paint} />{children}</group>
      </group>

      <group ref={pieceRef("cells")}>
        <Cells />
        <group ref={loopRef("cells")}><Loops at={[CELLS_PLUS.table.toArray(), CELLS_MINUS.table.toArray()]} /></group>
      </group>
      <group ref={pieceRef("button")}>
        <Button pressed={pressed} />
        <group ref={loopRef("button")}><Loops legs at={[[0, TERMINAL_Y, SIDE_REACH], [0, TERMINAL_Y, -SIDE_REACH]]} /></group>
      </group>
      <group ref={pieceRef("res")}>
        <Resistor3D variant="A" ohms={ohms} reach={SIDE_REACH} />
        <group ref={loopRef("res")}><Loops at={[[-SIDE_REACH, 0, 0], [SIDE_REACH, 0, 0]]} /></group>
      </group>
      <group ref={pieceRef("led")}>
        <group ref={spin}><Led3D variant="B" color={ledColor} currentA={current} maxA={ledMax} reach={LED_REACH} /></group>
        <group ref={loopRef("led")}><Loops at={[[-LED_REACH, TERMINAL_Y, 0], [LED_REACH, TERMINAL_Y, 0]]} /></group>
      </group>

      {links.map(({ id, geometry }) => (
        <mesh
          key={id}
          ref={(mesh) => {
            if (mesh) linkMeshes.current.set(id, mesh);
          }}
          geometry={geometry}
          castShadow
        >
          <meshStandardMaterial {...MATERIALS[id]} side={DoubleSide} transparent={!STAYS.has(id)} flatShading={id !== "spring" && id !== "lead"} />
        </mesh>
      ))}
    </>
  );
});
