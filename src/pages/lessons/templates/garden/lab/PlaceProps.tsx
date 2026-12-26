import { useMemo, useRef } from "react";
import { BufferGeometry, Color, DoubleSide, Euler, Float32BufferAttribute, MathUtils, Quaternion, Vector3, type MeshBasicMaterial } from "three";
import { useGlide, useGlideValue } from "./calmLight";
import type { PlaceId } from "../engine/environment";

/**
 * Recuzita din jurul unui ghiveci, ca locul să se vadă fără să citești eticheta.
 * Forme simple, fără GLB: dulap cu ușa deschisă, fereastră, lampă de creștere, raza de lumină și pata soarelui pe masă.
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
  const pane = useRef<MeshBasicMaterial>(null);
  useGlide(daylight, (d) => pane.current?.color.set("#1d2440").lerp(new Color("#d6ecff"), d));
  return (
    <group position={[0, cy, WINDOW_Z]}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial ref={pane} />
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

const BAR = 0.016;
type Direction = [number, number, number];
/**
 * Soarele la amiază, prin geam. Un ghiveci mutat pe pervaz cât timpul stă pe loc are încă lumina locului vechi
 * (din dulap: drept de sus), care nu trece prin geam.
 */
const NOON_THROUGH_WINDOW: Direction = [0, 0.45, -0.89];
const throughWindow = (dir: Direction): Direction => (dir[2] < -0.05 ? dir : NOON_THROUGH_WINDOW);
/** Masa se termină aici spre privitor; pata de lumină nu trece de ea. */
const TABLE_FRONT = 0.27;
const POT_SHADOW_HALF = 0.072;

/** Dreptunghiuri culcate pe masă: `z` de la, până la, apoi marginile în x la `z` = geam; `slant` = cât fuge x pe metru. */
function onTable(rects: [z0: number, z1: number, x0: number, x1: number][], slant: number, originZ: number): BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  for (const [z0, z1, x0, x1] of rects) {
    const at = positions.length / 3;
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) positions.push(x + (z - originZ) * slant, 0, z);
    index.push(at, at + 2, at + 1, at, at + 3, at + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Soarele care intră pe geam: ochiurile ferestrei proiectate pe masă, cu umbra ghiveciului. Se mută odată cu soarele. */
function SunPatch({ strength, lightDir: [dx, dy, dz] }: { strength: number; lightDir: [number, number, number] }) {
  const { panes, shadow } = useMemo(() => {
    const slant = dx / dz;
    /** Unde ajunge pe masă lumina care trece prin geam la înălțimea `h` deasupra mesei */
    const reach = (h: number) => Math.min(TABLE_FRONT, WINDOW_Z + (h * -dz) / Math.max(0.05, dy));
    const half = POT_SPACING / 2 - BAR;
    const height = WINDOW_TOP - TABLE_TOP;
    const transom = height * 0.68;
    const rows = [[BAR, transom - BAR / 2], [transom + BAR / 2, height]].map(([a, b]) => [reach(a), reach(b)]);
    return {
      panes: onTable(
        rows.filter(([a, b]) => b > a).flatMap(([a, b]): [number, number, number, number][] => [[a, b, -half, -BAR / 2], [a, b, BAR / 2, half]]),
        slant,
        WINDOW_Z,
      ),
      shadow: onTable([[0, TABLE_FRONT, -POT_SHADOW_HALF, POT_SHADOW_HALF]], slant, 0),
    };
  }, [dx, dy, dz]);
  return (
    <group position={[0, TABLE_TOP + 0.0012, 0]}>
      <mesh geometry={panes} renderOrder={1}>
        <meshBasicMaterial color="#ffcf6b" transparent opacity={0.5 * Math.min(1, strength)} depthWrite={false} side={DoubleSide} />
      </mesh>
      <mesh geometry={shadow} position={[0, 0.0004, 0]} renderOrder={1}>
        <meshBasicMaterial color="#5f452c" transparent opacity={0.4 * Math.min(1, strength)} depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  );
}

/** Câte straturi de lumină pornesc de pe înălțimea geamului; suprapuse, par un volum. */
const RAY_SHEETS = 9;
const RAYS_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const RAYS_FRAGMENT = `
uniform vec3 color; uniform float opacity;
varying vec2 vUv;
void main() {
  float sides = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  gl_FragColor = vec4(color, opacity * sides * pow(1.0 - vUv.y, 1.3));
  #include <colorspace_fragment>
}`;

/** Lumina care umple aerul de la geam până la masă: cea mai puternică lângă geam, ca să se vadă de unde vine. */
function WindowRays({ strength, lightDir: [dx, dy, dz] }: { strength: number; lightDir: [number, number, number] }) {
  const geometry = useMemo(() => {
    const half = POT_SPACING / 2 - BAR;
    const positions: number[] = [];
    const uvs: number[] = [];
    const index: number[] = [];
    for (let i = 0; i < RAY_SHEETS; i++) {
      const h = ((i + 1) / RAY_SHEETS) * (WINDOW_TOP - TABLE_TOP);
      const y = TABLE_TOP + h;
      const depth = Math.min(TABLE_FRONT - WINDOW_Z, (h * -dz) / Math.max(0.05, dy));
      const at = positions.length / 3;
      for (const [x, v] of [[-half, 0], [half, 0], [half, 1], [-half, 1]]) {
        const z = v * depth;
        positions.push(x + (z * dx) / dz, y + (z * dy) / dz, WINDOW_Z + 0.01 + z);
        uvs.push((x + half) / (2 * half), v);
      }
      index.push(at, at + 1, at + 2, at, at + 2, at + 3);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
    g.setIndex(index);
    return g;
  }, [dx, dy, dz]);
  const uniforms = useMemo(() => ({ color: { value: new Color("#ffd75e") }, opacity: { value: 0 } }), []);
  return (
    <mesh geometry={geometry} renderOrder={2}>
      <shaderMaterial
        vertexShader={RAYS_VERTEX}
        fragmentShader={RAYS_FRAGMENT}
        uniforms={uniforms}
        uniforms-opacity-value={0.11 * Math.min(1, strength)}
        transparent
        depthWrite={false}
        side={DoubleSide}
      />
    </mesh>
  );
}

const SHAFT_VERTEX = `
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main() {
  vUv = uv; vN = normalMatrix * normal;
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  vV = -p.xyz; gl_Position = projectionMatrix * p;
}`;
/** Se stinge spre margini (unde suprafața e văzută din muchie) și spre capete, deci nu are contur. */
const SHAFT_FRAGMENT = `
uniform vec3 color; uniform float opacity;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main() {
  float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.0);
  float ends = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
  gl_FragColor = vec4(color, opacity * edge * ends);
  #include <colorspace_fragment>
}`;

const GLOW_RADIUS = 0.24;
const GLOW_FRAGMENT = `
uniform vec3 color; uniform float opacity;
varying vec2 vUv;
void main() {
  gl_FragColor = vec4(color, opacity * smoothstep(0.5, 0.2, distance(vUv, vec2(0.5))));
  #include <colorspace_fragment>
}`;

/** Afară nu e nicio fereastră: masa e luminată larg în jurul ghiveciului, care își lasă umbra în partea opusă soarelui. */
function OutdoorSun({ strength, lightDir: [dx, dy, dz] }: { strength: number; lightDir: [number, number, number] }) {
  const uniforms = useMemo(() => ({ color: { value: new Color("#ffcf6b") }, opacity: { value: 0 } }), []);
  const flat = Math.hypot(dx, dz);
  const length = Math.min(GLOW_RADIUS - 0.04, (-TABLE_TOP * flat) / Math.max(0.05, dy));
  return (
    <group position={[0, TABLE_TOP + 0.0012, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <circleGeometry args={[GLOW_RADIUS, 40]} />
        <shaderMaterial
          vertexShader={RAYS_VERTEX}
          fragmentShader={GLOW_FRAGMENT}
          uniforms={uniforms}
          uniforms-opacity-value={0.55 * Math.min(1, strength)}
          transparent
          depthWrite={false}
        />
      </mesh>
      <group rotation={[0, Math.atan2(-dx, -dz), 0]}>
        <mesh position={[0, 0.0004, length / 2]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
          <planeGeometry args={[POT_SHADOW_HALF * 2, length]} />
          <meshBasicMaterial color="#5f452c" transparent opacity={0.4 * Math.min(1, strength)} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.0004, length]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
          <circleGeometry args={[POT_SHADOW_HALF, 24, Math.PI, Math.PI]} />
          <meshBasicMaterial color="#5f452c" transparent opacity={0.4 * Math.min(1, strength)} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

/** Raza de lumină, difuză; se vede doar cât planta chiar primește lumină. */
function LightBeam({ strength, place, plantTopM, lightDir }: {
  strength: number;
  place: PlaceId;
  plantTopM: number;
  lightDir?: [number, number, number];
}) {
  const fromLamp = place === "lampa";
  const uniforms = useMemo(() => ({ color: { value: new Color(fromLamp ? "#ffb3e6" : "#ffd75e") }, opacity: { value: 0 } }), [fromLamp]);
  if (strength <= 0.02) return null;
  // Soarele de afară cuprinde toată planta.
  const outside = place === "afara";
  const wide = outside ? Math.max(0.2, plantTopM * 0.5) : 0.11;
  const top = fromLamp ? lampHeight(plantTopM) - 0.02 : outside ? Math.max(0.55, plantTopM + 0.35) : Math.max(0.35, plantTopM + 0.2);
  const bottom = -0.01;
  // Cu soare mobil, raza vine din direcția lui și se oprește la geam.
  const moving = lightDir && !fromLamp ? new Vector3(...lightDir) : null;
  // Afară raza e lată: o înclinăm mai puțin în lateral, ca să nu intre în dulapul de alături.
  if (moving && place === "afara") moving.setX(moving.x * 0.25).normalize();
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
        <cylinderGeometry args={[fromLamp ? 0.05 : outside ? wide : 0.08, wide, length, 24, 1, true]} />
        <shaderMaterial
          vertexShader={SHAFT_VERTEX}
          fragmentShader={SHAFT_FRAGMENT}
          uniforms={uniforms}
          uniforms-opacity-value={(outside ? 0.25 : 0.4) * Math.min(1, strength)}
          transparent
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
    </group>
  );
}

export default function PlaceProps({ place, light: lightNow, daylight, plantTopM, lightDir, reach }: {
  place: PlaceId;
  /** Lumina care ajunge acum la plantă, 0..1 */
  light: number;
  daylight: number;
  plantTopM: number;
  /** Direcția spre lumină, dacă soarele se mișcă peste zi (planta pe noduri) */
  lightDir?: [number, number, number];
  reach?: PlantReach;
}) {
  const light = useGlideValue(lightNow);
  return (
    <group>
      {place === "dulap" && <Cabinet plantTopM={plantTopM} reach={reach} />}
      {place === "pervaz" && <Window daylight={daylight} />}
      {place === "lampa" && <GrowLamp plantTopM={plantTopM} on={light > 0} />}
      {place === "pervaz" && lightDir ? (
        light > 0.02 && (
          <>
            <SunPatch strength={light} lightDir={throughWindow(lightDir)} />
            <WindowRays strength={light} lightDir={throughWindow(lightDir)} />
          </>
        )
      ) : (
        <>
          {place === "afara" && lightDir && light > 0.02 && <OutdoorSun strength={light} lightDir={lightDir} />}
          <LightBeam strength={light} place={place} plantTopM={plantTopM} lightDir={lightDir} />
        </>
      )}
    </group>
  );
}
