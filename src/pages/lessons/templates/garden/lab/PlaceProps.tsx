import { DoubleSide, Euler, MathUtils, Quaternion, Vector3 } from "three";
import type { PlaceId } from "../engine/environment";

/**
 * Recuzita din jurul unui ghiveci, ca locul să se vadă fără să citești eticheta.
 * Forme simple, fără GLB: dulap cu ușa deschisă, fereastră, lampă de creștere și raza de lumină.
 * Coordonatele sunt în sistemul ghiveciului: solul la y = 0, sticla spre privitor (z pozitiv).
 */

/** Tăblia mesei; ghiveciul și recuzita stau pe ea. */
export const TABLE_TOP = -0.16;

const CABINET_HALF_W = 0.115;
const CABINET_HALF_W_MAX = 0.18;
const CABINET_DEPTH = 0.1;
const CABINET_FRONT = 0.07;
const WALL = 0.012;

/** Câtă masă îi revine unui ghiveci; două geamuri alăturate se ating. */
export const POT_SPACING = 0.36;
/** Unde stă geamul (z): destul de departe cât să încapă planta aplecată spre lumină. */
export const WINDOW_Z = -0.27;
const WINDOW_TOP = 0.6;
const DOOR_OPEN = MathUtils.degToRad(115);

/** Cât se întinde planta de la tulpina din ghiveci: în lateral și în spate (m). */
export interface PlantReach {
  side: number;
  back: number;
}

/** Dulapul e destul de larg cât să nu treacă frunzele prin pereți; crește în trepte, ca să nu se miște mereu. */
function cabinetSize(reach?: PlantReach): { halfWidth: number; back: number } {
  const step = (m: number) => Math.ceil((m + 0.01) / 0.02) * 0.02;
  return {
    halfWidth: Math.min(CABINET_HALF_W_MAX, Math.max(CABINET_HALF_W, step(reach?.side ?? 0))),
    back: -Math.max(CABINET_DEPTH, step(reach?.back ?? 0)),
  };
}

export function cabinetTop(plantTopM: number): number {
  return Math.max(0.16, plantTopM + 0.05);
}

export function lampHeight(plantTopM: number): number {
  return Math.max(0.24, plantTopM + 0.08);
}

/** Cât ocupă recuzita în lateral și în sus, ca încadrarea camerei să o cuprindă. */
export function propExtent(place: PlaceId, plantTopM: number, reach?: PlantReach): { halfWidth: number; top: number } {
  switch (place) {
    case "dulap":
      return { halfWidth: cabinetSize(reach).halfWidth + 0.085, top: cabinetTop(plantTopM) + 0.02 };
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

function Cabinet({ plantTopM, reach }: { plantTopM: number; reach?: PlantReach }) {
  const { halfWidth, back } = cabinetSize(reach);
  const top = cabinetTop(plantTopM);
  const height = top - TABLE_TOP;
  const midY = (top + TABLE_TOP) / 2;
  const depth = CABINET_FRONT - back;
  const midZ = (CABINET_FRONT + back) / 2;
  const outside = "#6b4a32";
  const inside = "#2b1e15";
  const doorWidth = halfWidth * 2 + WALL;
  return (
    <group>
      <Panel size={[WALL, height, depth]} position={[-halfWidth - WALL / 2, midY, midZ]} color={outside} />
      <Panel size={[WALL, height, depth]} position={[halfWidth + WALL / 2, midY, midZ]} color={outside} />
      <Panel size={[halfWidth * 2, height, WALL]} position={[0, midY, back - WALL / 2]} color={inside} />
      <Panel size={[halfWidth * 2 + WALL * 2, WALL, depth + WALL]} position={[0, top + WALL / 2, midZ - WALL / 2]} color={outside} />
      {/* Ușa, prinsă în balamaua din stânga-față, deschisă spre privitor */}
      <group position={[-halfWidth - WALL, 0, CABINET_FRONT]} rotation={[0, -DOOR_OPEN, 0]}>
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
  const bar = 0.016;
  const w = POT_SPACING - bar * 2;
  // Geam mare, care începe chiar de la pervaz.
  const h = WINDOW_TOP - TABLE_TOP - bar;
  const cy = (WINDOW_TOP + TABLE_TOP + bar) / 2;
  const transom = h * 0.18;
  const pane = `#${[0x1d, 0x24, 0x40]
    .map((night, i) => Math.round(night + ([0xd6, 0xec, 0xff][i] - night) * daylight).toString(16).padStart(2, "0"))
    .join("")}`;
  return (
    <group position={[0, cy, WINDOW_Z]}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color={pane} />
      </mesh>
      <Panel size={[w + bar * 2, bar, bar]} position={[0, h / 2 + bar / 2, 0.004]} color={frame} />
      <Panel size={[w + bar * 2, bar, bar]} position={[0, -h / 2 - bar / 2, 0.004]} color={frame} />
      <Panel size={[bar, h, bar]} position={[-w / 2 - bar / 2, 0, 0.004]} color={frame} />
      <Panel size={[bar, h, bar]} position={[w / 2 + bar / 2, 0, 0.004]} color={frame} />
      <Panel size={[bar * 0.7, h, bar * 0.7]} position={[0, 0, 0.004]} color={frame} />
      <Panel size={[w, bar * 0.7, bar * 0.7]} position={[0, transom, 0.004]} color={frame} />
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
function LightBeam({ strength, place, plantTopM, lightDir }: {
  strength: number;
  place: PlaceId;
  plantTopM: number;
  lightDir?: [number, number, number];
}) {
  if (strength <= 0.02) return null;
  const fromLamp = place === "lampa";
  const top = fromLamp ? lampHeight(plantTopM) - 0.02 : Math.max(0.35, plantTopM + 0.2);
  const bottom = -0.01;
  // Cu soare mobil, raza vine din direcția lui și se oprește la geam.
  const moving = lightDir && !fromLamp ? new Vector3(...lightDir) : null;
  const baseY = moving && place === "pervaz" ? plantTopM * 0.3 : bottom;
  const length = moving && place === "pervaz" ? (-WINDOW_Z - 0.01) / Math.max(0.5, -moving.z) : top - bottom;
  // Lampa luminează drept în jos; soarele vine de sus, din spate (fereastră) sau din stânga.
  const tilt: [number, number, number] =
    fromLamp ? [0, 0, 0] : place === "pervaz" ? [MathUtils.degToRad(-22), 0, 0] : [0, 0, MathUtils.degToRad(18)];
  const turn = moving
    ? new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), moving)
    : new Quaternion().setFromEuler(new Euler(...tilt));
  return (
    <group position={[0, baseY, 0]} quaternion={turn}>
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

export default function PlaceProps({ place, light, daylight, plantTopM, lightDir, reach }: {
  place: PlaceId;
  /** Lumina care ajunge acum la plantă, 0..1 */
  light: number;
  daylight: number;
  plantTopM: number;
  /** Direcția spre lumină, dacă soarele se mișcă peste zi (planta pe noduri) */
  lightDir?: [number, number, number];
  reach?: PlantReach;
}) {
  return (
    <group>
      {place === "dulap" && <Cabinet plantTopM={plantTopM} reach={reach} />}
      {place === "pervaz" && <Window daylight={daylight} />}
      {place === "lampa" && <GrowLamp plantTopM={plantTopM} on={light > 0} />}
      <LightBeam strength={light} place={place} plantTopM={plantTopM} lightDir={lightDir} />
    </group>
  );
}
