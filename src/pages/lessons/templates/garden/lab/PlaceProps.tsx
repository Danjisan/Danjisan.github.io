import { DoubleSide, MathUtils } from "three";
import type { PlaceId } from "../engine/environment";

/**
 * Recuzita din jurul unui ghiveci, ca locul să se vadă fără să citești eticheta.
 * Forme simple, fără GLB: dulap cu ușa deschisă, fereastră, lampă de creștere și raza de lumină.
 * Coordonatele sunt în sistemul ghiveciului: solul la y = 0, sticla spre privitor (z pozitiv).
 */

/** Tăblia mesei; ghiveciul și recuzita stau pe ea. */
export const TABLE_TOP = -0.16;

const CABINET_HALF_W = 0.115;
const CABINET_BACK = -0.08;
const CABINET_FRONT = 0.07;
const WALL = 0.012;
const DOOR_OPEN = MathUtils.degToRad(115);

export function cabinetTop(plantTopM: number): number {
  return Math.max(0.16, plantTopM + 0.05);
}

export function lampHeight(plantTopM: number): number {
  return Math.max(0.24, plantTopM + 0.08);
}

/** Cât ocupă recuzita în lateral și în sus, ca încadrarea camerei să o cuprindă. */
export function propExtent(place: PlaceId, plantTopM: number): { halfWidth: number; top: number } {
  switch (place) {
    case "dulap":
      return { halfWidth: 0.2, top: cabinetTop(plantTopM) + 0.02 };
    case "lampa":
      return { halfWidth: 0.15, top: lampHeight(plantTopM) + 0.03 };
    default:
      return { halfWidth: 0, top: 0 };
  }
}

function Panel({ size, position, color }: { size: [number, number, number]; position: [number, number, number]; color: string }) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  );
}

function Cabinet({ plantTopM }: { plantTopM: number }) {
  const top = cabinetTop(plantTopM);
  const height = top - TABLE_TOP;
  const midY = (top + TABLE_TOP) / 2;
  const depth = CABINET_FRONT - CABINET_BACK;
  const midZ = (CABINET_FRONT + CABINET_BACK) / 2;
  const outside = "#6b4a32";
  const inside = "#2b1e15";
  const doorWidth = CABINET_HALF_W * 2 + WALL;
  return (
    <group>
      <Panel size={[WALL, height, depth]} position={[-CABINET_HALF_W - WALL / 2, midY, midZ]} color={outside} />
      <Panel size={[WALL, height, depth]} position={[CABINET_HALF_W + WALL / 2, midY, midZ]} color={outside} />
      <Panel size={[CABINET_HALF_W * 2, height, WALL]} position={[0, midY, CABINET_BACK - WALL / 2]} color={inside} />
      <Panel size={[CABINET_HALF_W * 2 + WALL * 2, WALL, depth + WALL]} position={[0, top + WALL / 2, midZ - WALL / 2]} color={outside} />
      {/* Ușa, prinsă în balamaua din stânga-față, deschisă spre privitor */}
      <group position={[-CABINET_HALF_W - WALL, 0, CABINET_FRONT]} rotation={[0, -DOOR_OPEN, 0]}>
        <Panel size={[doorWidth, height, WALL]} position={[doorWidth / 2, midY, WALL / 2]} color={outside} />
        <mesh position={[doorWidth - 0.02, midY, WALL + 0.006]}>
          <sphereGeometry args={[0.007, 12, 8]} />
          <meshStandardMaterial color="#d8c08a" metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}

function Window({ daylight }: { daylight: number }) {
  const frame = "#f1ede4";
  const w = 0.3;
  const h = 0.32;
  const z = -0.13;
  const cy = 0.12;
  const bar = 0.012;
  const pane = `#${[0x1d, 0x24, 0x40]
    .map((night, i) => Math.round(night + ([0xd6, 0xec, 0xff][i] - night) * daylight).toString(16).padStart(2, "0"))
    .join("")}`;
  return (
    <group position={[0, cy, z]}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color={pane} />
      </mesh>
      <Panel size={[w + bar * 2, bar, bar]} position={[0, h / 2 + bar / 2, 0.004]} color={frame} />
      <Panel size={[w + bar * 2, bar, bar]} position={[0, -h / 2 - bar / 2, 0.004]} color={frame} />
      <Panel size={[bar, h, bar]} position={[-w / 2 - bar / 2, 0, 0.004]} color={frame} />
      <Panel size={[bar, h, bar]} position={[w / 2 + bar / 2, 0, 0.004]} color={frame} />
      <Panel size={[bar * 0.7, h, bar * 0.7]} position={[0, 0, 0.004]} color={frame} />
      <Panel size={[w, bar * 0.7, bar * 0.7]} position={[0, 0, 0.004]} color={frame} />
    </group>
  );
}

function GrowLamp({ plantTopM, on }: { plantTopM: number; on: boolean }) {
  const y = lampHeight(plantTopM);
  const poleX = 0.13;
  const poleZ = -0.06;
  const metal = "#9aa3ad";
  return (
    <group>
      <Panel size={[0.06, 0.01, 0.06]} position={[poleX, TABLE_TOP + 0.005, poleZ]} color={metal} />
      <Panel size={[0.008, y - TABLE_TOP, 0.008]} position={[poleX, (y + TABLE_TOP) / 2, poleZ]} color={metal} />
      <Panel size={[poleX, 0.008, 0.008]} position={[poleX / 2, y, poleZ]} color={metal} />
      <Panel size={[0.008, 0.008, -poleZ]} position={[0, y, poleZ / 2]} color={metal} />
      <mesh position={[0, y - 0.01, 0]}>
        <boxGeometry args={[0.12, 0.014, 0.05]} />
        <meshStandardMaterial
          color="#3a3f47"
          emissive={on ? "#ffd2ef" : "#000000"}
          emissiveIntensity={on ? 1.4 : 0}
        />
      </mesh>
    </group>
  );
}

/** Raza de lumină: un con transparent care se vede doar cât planta chiar primește lumină. */
function LightBeam({ strength, place, plantTopM }: { strength: number; place: PlaceId; plantTopM: number }) {
  if (strength <= 0.02) return null;
  const fromLamp = place === "lampa";
  const top = fromLamp ? lampHeight(plantTopM) - 0.02 : Math.max(0.35, plantTopM + 0.2);
  const bottom = -0.01;
  const length = top - bottom;
  // Lampa luminează drept în jos; soarele vine de sus, din spate (fereastră) sau din stânga.
  const tilt: [number, number, number] =
    fromLamp ? [0, 0, 0] : place === "pervaz" ? [MathUtils.degToRad(-22), 0, 0] : [0, 0, MathUtils.degToRad(18)];
  return (
    <group position={[0, bottom, 0]} rotation={tilt}>
      <mesh position={[0, length / 2, 0]} renderOrder={2}>
        <cylinderGeometry args={[fromLamp ? 0.05 : 0.03, 0.11, length, 24, 1, true]} />
        <meshBasicMaterial
          color={fromLamp ? "#ffb3e6" : "#ffd75e"}
          transparent
          opacity={0.32 * Math.min(1, strength)}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
    </group>
  );
}

export default function PlaceProps({ place, light, daylight, plantTopM }: {
  place: PlaceId;
  /** Lumina care ajunge acum la plantă, 0..1 */
  light: number;
  daylight: number;
  plantTopM: number;
}) {
  return (
    <group>
      {place === "dulap" && <Cabinet plantTopM={plantTopM} />}
      {place === "pervaz" && <Window daylight={daylight} />}
      {place === "lampa" && <GrowLamp plantTopM={plantTopM} on={light > 0} />}
      <LightBeam strength={light} place={place} plantTopM={plantTopM} />
    </group>
  );
}
