import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import SceneCanvas from "../../../../components/media/SceneCanvas";
import { Environment, Lightformer } from "@react-three/drei";
import { BackSide, CanvasTexture, MathUtils, SRGBColorSpace, Vector3, type MeshBasicMaterial, type PerspectiveCamera, type Quaternion } from "three";
import { prefersReducedMotion } from "../circuit3d/calm";
import { FpsMeter } from "../circuit3d/TableStage";
import Beaker3D from "./Beaker3D";
import type { View } from "./labLayout";
import Puddle3D from "./Puddle3D";
import ReactionFx from "./ReactionFx";
import { Sodium3D, Tongs3D } from "./Sodium3D";
import { BEAKER, levelOf, mixedAt, smooth, timelineOf, type Setup } from "./sodiumModel";
import Water3D from "./Water3D";
import { gripOf } from "./Workbench";

/** Masa de laborator cu paharul; tot ce ține de reacție citește același timp, din `time`. */

const FOV = 30;
/** Cât se apropie camera de o bilă mică */
const CLOSE_UP = 1.3;
const MOVE_S = 0.95;

export interface Insets {
  top: number;
  bottom: number;
}

/** Cu cât a rotit omul camera, față de unghiul pasului */
export interface Orbit {
  azimuth: number;
  elevation: number;
}

interface Shot {
  look: Vector3;
  perCm: number;
  elevation: number;
  azimuth: number;
  shift: number;
}

function Rig({ view, orbit, insets, setup, time, playing, reacting, onTick }: {
  view: View;
  orbit: RefObject<Orbit>;
  insets: Insets;
  setup: Setup;
  time: RefObject<number>;
  playing: boolean;
  /** Camera urmărește reacția: se apropie, tremură la explozie */
  reacting: boolean;
  onTick: (dt: number) => void;
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const { burst, shatters, gone, end } = useMemo(() => timelineOf(setup), [setup]);
  const calm = useMemo(prefersReducedMotion, []);
  const from = useRef<Shot | null>(null);
  const now = useRef<Shot | null>(null);
  const moved = useRef(1);

  const goal = useMemo((): Shot => {
    const free = Math.max(160, size.height - insets.top - insets.bottom);
    return { look: view.look, perCm: Math.min(free / view.height, size.width / view.width), elevation: view.elevation, azimuth: view.azimuth, shift: (insets.top - insets.bottom) / 2 };
  }, [view, insets, size]);
  useLayoutEffect(() => {
    from.current = now.current && { ...now.current, look: now.current.look.clone() };
    moved.current = from.current && !calm ? 0 : 1;
    invalidate();
  }, [goal, calm, invalidate]);
  useEffect(() => invalidate(), [playing, setup, invalidate]);

  useFrame((_, dt) => {
    const frame = Math.min(dt, 0.05);
    if (moved.current < 1) {
      moved.current = Math.min(1, moved.current + frame / MOVE_S);
      invalidate();
    }
    const k = smooth(0, 1, moved.current);
    const start = from.current ?? goal;
    const mix = (a: number, b: number) => MathUtils.lerp(a, b, k);
    const shot: Shot = {
      look: start.look.clone().lerp(goal.look, k),
      perCm: mix(start.perCm, goal.perCm),
      elevation: mix(start.elevation, goal.elevation),
      azimuth: mix(start.azimuth, goal.azimuth),
      shift: mix(start.shift, goal.shift),
    };
    now.current = shot;
    if (playing) {
      onTick(frame);
      invalidate();
    }

    const elevation = MathUtils.clamp(shot.elevation + orbit.current.elevation, 0.08, 1.4);
    const azimuth = shot.azimuth + orbit.current.azimuth;
    const distance = size.height / 2 / Math.tan(MathUtils.degToRad(FOV / 2)) / shot.perCm;
    camera.position.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)).multiplyScalar(distance).add(shot.look);
    camera.lookAt(shot.look);

    const t = time.current;
    const age = burst === null || !reacting ? -1 : t - burst;
    const shake = age >= 0 && age < 0.9 && !calm ? 9 * Math.exp(-5 * age) : 0;
    const close = reacting ? smooth(0.2, 1.8, t) * (1 - smooth(gone, end - 1, t)) : 0;
    // Se apropie doar de bucățile mici, oricum s-ar termina: camera nu dă de gol explozia.
    const zoom = 1 + (CLOSE_UP - 1) * close * (1 - smooth(7, 13, setup.edgeMm));
    // La explozie se trage înapoi pe loc, ca să încapă stropii și cioburile.
    const back = burst === null || !reacting ? 0 : smooth(burst, burst + (shatters ? 0.45 : 0.2), t);
    camera.zoom = zoom + ((shatters ? 0.64 : 1) - zoom) * back;
    // Când apa e sus, imaginea coboară, ca flacăra să nu intre sub text.
    const lower = Math.max(0, levelOf(setup.waterMl) + 1.4 - shot.look.y) * shot.perCm * close * (shatters ? 1 - back : 1);
    camera.setViewOffset(size.width, size.height, Math.sin(age * 61) * shake, -shot.shift - lower + Math.cos(age * 47) * shake, size.width, size.height);
  }, -1);
  return null;
}

/** Pregătește toate materialele, și pe cele ascunse încă (flacăra), apoi anunță primul cadru desenat. */
function Ready({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera, invalidate } = useThree();
  const frames = useRef(0);
  useEffect(() => {
    gl.compile(scene, camera);
    invalidate();
  }, [gl, scene, camera, invalidate]);
  useFrame(() => {
    if (frames.current > 1) return;
    frames.current += 1;
    if (frames.current > 1) onReady();
    else invalidate();
  });
  return null;
}

/** Ce se oglindește în metal: fereastra din stânga, tavanul luminos și masa. Desenate din cod, fără fișiere. */
function Reflections() {
  return (
    <Environment resolution={128} environmentIntensity={0.9}>
      <color attach="background" args={["#6f8f98"]} />
      <Lightformer form="rect" intensity={5} position={[-6, 4, 3]} scale={[4, 7, 1]} />
      <Lightformer form="rect" intensity={3} position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[8, 5, 1]} />
      <Lightformer form="rect" intensity={1.6} position={[7, 3, 2]} scale={[2, 6, 1]} />
    </Environment>
  );
}

function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Peretele din spate, neclar, cu o fereastră în stânga: destul de închis ca aburul alb să se vadă */
const wallTexture = () =>
  paint(1024, 512, (ctx) => {
    const wall = ctx.createLinearGradient(0, 0, 0, 512);
    wall.addColorStop(0, "#2b4450");
    wall.addColorStop(0.5, "#3f626d");
    wall.addColorStop(1, "#2f5560");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, 1024, 512);
    ctx.filter = "blur(16px)";
    ctx.fillStyle = "rgba(196,226,232,.4)";
    // u = 0,25 e drept în spatele paharului (−z)
    for (const x of [96, 146]) ctx.fillRect(x, 120, 40, 104);
    ctx.fillStyle = "rgba(20,34,42,.5)";
    ctx.fillRect(306, 150, 90, 100);
  });

const shadowTexture = () =>
  paint(256, 256, (ctx) => {
    const dark = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
    dark.addColorStop(0, "rgba(8,32,40,.16)");
    dark.addColorStop(0.62, "rgba(8,32,40,.46)");
    dark.addColorStop(0.72, "rgba(8,32,40,.3)");
    dark.addColorStop(1, "rgba(8,32,40,0)");
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, 256, 256);
  });

const glowTexture = () =>
  paint(128, 128, (ctx) => {
    const soft = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    soft.addColorStop(0, "rgba(255,120,190,.8)");
    soft.addColorStop(1, "rgba(255,120,190,0)");
    ctx.fillStyle = soft;
    ctx.fillRect(0, 0, 128, 128);
  });

function Bench({ setup, time }: { setup: Setup; time: RefObject<number> }) {
  const pink = useRef<MeshBasicMaterial>(null);
  const shadow = useRef<MeshBasicMaterial>(null);
  const { burst, shatters } = useMemo(() => timelineOf(setup), [setup]);
  const textures = useMemo(() => ({ wall: wallTexture(), shadow: shadowTexture(), glow: glowTexture() }), []);
  useEffect(() => () => Object.values(textures).forEach((texture) => texture.dispose()), [textures]);
  useFrame(() => {
    const whole = shatters && burst !== null ? 1 - smooth(burst, burst + 0.2, time.current) : 1;
    if (pink.current) pink.current.opacity = 0.42 * mixedAt(setup, time.current) * whole;
    if (shadow.current) shadow.current.opacity = 0.25 + 0.75 * whole;
  });
  return (
    <>
      <mesh>
        <sphereGeometry args={[90, 32, 24]} />
        <meshBasicMaterial map={textures.wall} side={BackSide} fog={false} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[46, 96]} />
        <meshStandardMaterial color="#3f8594" roughness={0.75} envMapIntensity={0.3} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0.5, 0.01, -0.3]}>
        <planeGeometry args={[BEAKER.radius * 2.75, BEAKER.radius * 2.75]} />
        <meshBasicMaterial ref={shadow} map={textures.shadow} transparent depthWrite={false} />
      </mesh>
      {/* Lumina trecută prin apa roz ajunge pe masă */}
      <mesh rotation-x={-Math.PI / 2} position={[1.6, 0.015, -0.9]}>
        <planeGeometry args={[11, 9]} />
        <meshBasicMaterial ref={pink} map={textures.glow} transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  );
}

export default function LabScene({ view, orbit, setup, cut, turn, time, playing, reacting, insets, fps, onReady, onTick, children }: {
  view: View;
  orbit: RefObject<Orbit>;
  setup: Setup;
  /** Unde a fost tăiată bucata care reacționează */
  cut: number;
  /** Cum a căzut bucata în apă; lipsește = o pune cleștele din scena de la început */
  turn?: RefObject<Quaternion>;
  time: RefObject<number>;
  playing: boolean;
  /** Sodiul e în pahar; altfel se vede doar paharul cu apă */
  reacting: boolean;
  insets: Insets;
  onReady: () => void;
  /** Unde se scriu cadrele pe secundă; lipsește = nu se măsoară */
  fps?: RefObject<HTMLElement | null>;
  onTick: (dt: number) => void;
  /** Uneltele de pe masă */
  children?: ReactNode;
}) {
  return (
    <SceneCanvas camera={{ fov: FOV, near: 0.5, far: 260 }} shadows="percentage" frameloop={fps ? "always" : "demand"}>
      <Rig view={view} orbit={orbit} insets={insets} setup={setup} time={time} playing={playing} reacting={reacting} onTick={onTick} />
      <Reflections />
      {fps && <FpsMeter output={fps} />}
      <hemisphereLight args={["#eaf6fa", "#3c5f68", 1.1]} />
      <directionalLight position={[-6, 18, 11]} intensity={1.8} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.03}>
        <orthographicCamera attach="shadow-camera" args={[-15, 15, 14, -14, 1, 50]} />
      </directionalLight>
      <Bench setup={setup} time={time} />
      <Beaker3D setup={setup} time={time} />
      {setup.waterMl > 0 && <Water3D setup={setup} time={time} />}
      {timelineOf(setup).shatters && <Puddle3D setup={setup} time={time} />}
      <group visible={reacting}>
        <Sodium3D setup={setup} cut={cut} time={time} turn={turn} />
        {!turn && <Tongs3D setup={setup} grip={gripOf(cut)} time={time} />}
        <ReactionFx setup={setup} time={time} />
      </group>
      {children}
      <Ready onReady={onReady} />
    </SceneCanvas>
  );
}
