import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { SIDE_REACH, TERMINAL_Y } from "../layout";
import { Cells } from "../lantern/Lantern3D";
import Smoke from "../limit/Smoke";
import Led3D from "../pieces/Led3D";
import { haloTexture } from "../pieces/ledMaterials";
import Potentiometer3D from "../pieces/Potentiometer3D";
import Resistor3D from "../pieces/Resistor3D";
import Switch3D from "../pieces/Switch3D";
import { BOX, LED_REACH, PACK, POT, SLOTS, colorOf, footprint, type FreePart, type Pose } from "./freeTable";

/** Desenul meselor libere: piesele, cu capetele lor de metal, și cutia cu compartimente. */

const NICKEL = { color: "#dcdfe3", metalness: 0.25, roughness: 0.3 };
const CELLS_SCALE = 0.74;

function Loop({ x, z }: { x: number; z: number }) {
  return (
    <mesh position={[x, TERMINAL_Y, z]} castShadow>
      <sphereGeometry args={[0.09, 16, 12]} />
      <meshStandardMaterial color="#e9c46a" metalness={0.5} roughness={0.35} />
    </mesh>
  );
}

/** Semnul de lângă un capăt, culcat pe masă; se întoarce înapoi față de piesă, ca să se citească mereu drept. */
function Sign({ x, z, plus, turn }: { x: number; z: number; plus: boolean; turn: number }) {
  const color = plus ? "#c4161f" : "#1d1730";
  return (
    <group position={[x, 0.02, z]} rotation={[0, (turn * Math.PI) / 2, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}><circleGeometry args={[0.15, 28]} /><meshBasicMaterial color="#fff" /></mesh>
      <mesh position={[0, 0.012, 0]}><boxGeometry args={[0.17, 0.01, 0.045]} /><meshBasicMaterial color={color} /></mesh>
      {plus && <mesh position={[0, 0.012, 0]}><boxGeometry args={[0.045, 0.01, 0.17]} /><meshBasicMaterial color={color} /></mesh>}
    </group>
  );
}

function Pack({ turn, signs, empty }: { turn: number; signs: boolean; empty: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow><boxGeometry args={[PACK.half * 2, 0.12, PACK.depth * 2]} /><meshStandardMaterial color="#2c313a" roughness={0.6} /></mesh>
      {[1, -1].map((side) => (
        <group key={side}>
          <mesh position={[side * (PACK.half - 0.03), 0.17, 0]} castShadow><boxGeometry args={[0.06, 0.34, PACK.depth * 2]} /><meshStandardMaterial color="#2c313a" roughness={0.6} /></mesh>
          <mesh position={[side * (PACK.half + 0.1), TERMINAL_Y, 0]}><boxGeometry args={[0.24, 0.03, 0.1]} /><meshStandardMaterial {...NICKEL} /></mesh>
          <Loop x={side * PACK.reach} z={0} />
          {signs && <Sign x={side * PACK.reach} z={0.32} plus={side < 0} turn={turn} />}
        </group>
      ))}
      <group position={[0, 0.25, 0]} scale={CELLS_SCALE}><Cells empty={empty} /></group>
    </group>
  );
}

function Body({ part, current, maxA }: { part: FreePart; current: number; maxA: number }) {
  const color = colorOf(part.kind);
  const onTable = part.at !== null;
  if (color) {
    return (
      <>
        <Led3D variant="B" color={color} currentA={current} maxA={maxA} burned={part.burned} reach={LED_REACH} glow={false} />
        <Loop x={LED_REACH} z={0} />
        <Loop x={-LED_REACH} z={0} />
        {onTable && <Sign x={LED_REACH} z={0.32} plus turn={part.turn} />}
        {onTable && <Sign x={-LED_REACH} z={0.32} plus={false} turn={part.turn} />}
      </>
    );
  }
  if (part.kind === "battery") return <Pack turn={part.turn} signs={onTable} empty={part.burned} />;
  if (part.kind === "resistor") {
    return (
      <>
        <group position={[0, TERMINAL_Y, 0]}><Resistor3D variant="A" ohms={100} reach={SIDE_REACH} /></group>
        <Loop x={-SIDE_REACH} z={0} />
        <Loop x={SIDE_REACH} z={0} />
      </>
    );
  }
  if (part.kind === "pot") {
    return (
      <>
        <group scale={[POT.scale, 1, POT.scale]}><Potentiometer3D amount={part.amount} open={false} current={0} burned={part.burned} /></group>
        <Loop x={0} z={POT.reach} />
        <Loop x={0} z={-POT.reach} />
      </>
    );
  }
  return (
    <>
      <Switch3D variant="B" on={part.on} reach={SIDE_REACH} />
      <Loop x={0} z={SIDE_REACH} />
      <Loop x={0} z={-SIDE_REACH} />
    </>
  );
}

/** Locul luminat de sub piesa aleasă */
function Chosen({ part }: { part: FreePart }) {
  const { x, z } = footprint(part);
  return (
    <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[x * 2, z * 2]} />
      <meshBasicMaterial color="#fff3b0" transparent opacity={0.45} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** Pata roșie de sub o piesă care se încinge */
function Heat({ part }: { part: FreePart }) {
  const { x, z } = footprint(part);
  const glow = useMemo(() => haloTexture(false), []);
  useEffect(() => () => glow.dispose(), [glow]);
  return (
    <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[x * 2.6, z * 3.2]} />
      <meshBasicMaterial map={glow} color="#ff3b1f" transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** O piesă care merge lin la locul ei: din cutie pe masă, înapoi, sau când se întoarce. */
export function Piece({ part, pose, held, turning, chosen, current, maxA, fresh, hot }: {
  part: FreePart;
  pose: Pose;
  held: boolean;
  /** Rotită cu degetul: urmează unghiul pe loc */
  turning: boolean;
  chosen: boolean;
  current: number;
  maxA: number;
  /** Abia s-a stricat: scoate fum */
  fresh: boolean;
  /** Se încinge */
  hot: boolean;
}) {
  const group = useRef<Group>(null);
  const now = useRef<Pose | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [pose, held, invalidate]);
  useFrame((_, dt) => {
    if (!group.current) return;
    const to = { ...pose, y: held ? 0.3 : pose.y };
    const from = now.current ?? to;
    const k = 1 - Math.exp(-16 * Math.min(dt, 0.05));
    // Pe masă se rotește mereu înainte, oricât de repede apeși; spre cutie, pe drumul scurt.
    const left4 = to.turn - from.turn;
    const swing = part.at ? left4 : (((left4 % 4) + 6) % 4) - 2;
    const next = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k, turn: turning ? to.turn : from.turn + swing * k, scale: from.scale + (to.scale - from.scale) * k };
    const left = Math.abs(to.x - next.x) + Math.abs(to.y - next.y) + Math.abs(to.z - next.z) + Math.abs(turning ? 0 : swing * (1 - k)) + Math.abs(to.scale - next.scale);
    // În mână, piesa stă exact unde o duce degetul, ca firele să nu rămână în urmă.
    now.current = left < 0.004 ? to : held ? { ...next, x: to.x, z: to.z } : next;
    const p = now.current;
    group.current.position.set(p.x, p.y, p.z);
    group.current.rotation.y = (-p.turn * Math.PI) / 2;
    group.current.scale.setScalar(p.scale);
    if (left >= 0.004) invalidate();
  });
  return <group ref={group}>{chosen && <Chosen part={part} />}{hot && <Heat part={part} />}<Body part={part} current={current} maxA={maxA} />{fresh && <group position={[0, colorOf(part.kind) ? 0.95 : 0.5, 0]}><Smoke /></group>}</group>;
}

const WALL = 0.05;
/** Cutia: fund deschis la culoare, ca piesele să se vadă, și pereți subțiri între compartimente */
export function PartsBox() {
  const height = 0.26;
  const wall = (key: string, x: number, z: number, width: number, depth: number, h = height) => (
    <mesh key={key} position={[x, h / 2, z]} castShadow receiveShadow><boxGeometry args={[width, h, depth]} /><meshStandardMaterial color="#3f6f8c" roughness={0.6} /></mesh>
  );
  return (
    <group>
      <mesh position={[0, 0.015, (BOX.minZ + BOX.maxZ) / 2]} receiveShadow><boxGeometry args={[BOX.x * 2, 0.03, BOX.maxZ - BOX.minZ]} /><meshStandardMaterial color="#dfe8ec" roughness={0.9} /></mesh>
      {wall("back", 0, BOX.minZ, BOX.x * 2 + WALL, WALL)}
      {wall("front", 0, BOX.maxZ, BOX.x * 2 + WALL, WALL)}
      {wall("left", -BOX.x, (BOX.minZ + BOX.maxZ) / 2, WALL, BOX.maxZ - BOX.minZ)}
      {wall("right", BOX.x, (BOX.minZ + BOX.maxZ) / 2, WALL, BOX.maxZ - BOX.minZ)}
      {wall("middle", 0, BOX.middle, BOX.x * 2, WALL, 0.18)}
      {SLOTS.filter((s) => s.maxX < BOX.x - 0.01).map((s) => wall(s.kind, s.maxX, (s.minZ + s.maxZ) / 2, WALL, s.maxZ - s.minZ, 0.18))}
    </group>
  );
}
