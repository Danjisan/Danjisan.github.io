import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Mesh, type Object3D } from "three";
import BeanField, { layOut } from "./BeanField";
import { FIELD_DAYS } from "./fieldGrowth";
import GardenBackdrop from "./GardenBackdrop";
import GardenGround, { type DugBed } from "./GardenGround";
import HarvestBench, { BENCH_AT, BENCH_LOOK } from "./HarvestBench";
import {
  INTRO_END,
  LEAVES_FIELD,
  along,
  beanCover,
  beanDrop,
  benchTime,
  ease,
  fieldGrowth,
  frameAt,
  podDry,
  podOpen,
  podSize,
  vegetableTime,
  type CameraKey,
} from "./introTimeline";
import LookAround from "./LookAround";
import OpeningPod, { POD_LENGTH } from "./OpeningPod";
import PlantingSpot from "./PlantingSpot";
import SunLight, { type Area } from "./SunLight";
import { bedOf, grainTexture, type FieldLayout } from "./soil";
import Vegetables, { VEGETABLE_BED, VEGETABLE_PLANTS } from "./Vegetables";

const LAYOUT: FieldLayout = { columns: 8, rows: 10 };
const FIELD = layOut(LAYOUT);
/** Planta urmărită: bobul cade aici, iar la final camera se apropie de ce a crescut din el */
const HERO = FIELD.slice(0, LAYOUT.columns).reduce((best, s) =>
  Math.abs(s.position.x + 0.3) < Math.abs(best.position.x + 0.3) ? s : best,
).position;

const BEDS: DugBed[] = [
  { area: bedOf(LAYOUT), plants: FIELD.map((s) => s.position), hole: HERO },
  { area: VEGETABLE_BED, plants: VEGETABLE_PLANTS },
];

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const byHero = (x: number, y: number, z: number) => HERO.clone().add(v(x, y, z));
const byBench = (x: number, y: number, z: number) => BENCH_LOOK.clone().add(v(x, y, z));

/** Păstaia urmărită atârnă în fața plantei, întoarsă spre cameră */
const POD = byHero(-0.075, 0.34, 0.085);
const POD_TURN = -0.65;
const byPod = (x: number, y: number, z: number) => POD.clone().add(v(x, y - POD_LENGTH / 2, z));

const CAMERA: CameraKey[] = [
  { time: 0, position: byHero(0.05, 0.27, 0.23), gaze: byHero(0, 0.03, 0) },
  { time: 3.7, position: byHero(0.02, 0.24, 0.2), gaze: byHero(0, 0.025, 0), rest: true },
  { time: 6.3, position: v(-0.02, 0.5, 1.05), gaze: v(0, 0.24, -1) },
  { time: 8.8, position: v(-0.6, 0.68, 1.05), gaze: v(-0.06, 0.31, -0.8) },
  { time: 11.6, position: byHero(-0.42, 0.44, 0.6), gaze: byHero(-0.03, 0.29, 0.03) },
  { time: 13.6, position: byPod(-0.18, 0.07, 0.25), gaze: byPod(0, 0.012, 0), rest: true },
  { time: 15.8, position: byPod(-0.155, 0.05, 0.225), gaze: byPod(0, 0.012, 0), rest: true },
  { time: 18, position: byBench(0.12, 0.33, 1.02), gaze: byBench(0, 0.03, 0), rest: true },
  { time: 21, position: byBench(0.03, 0.3, 0.94), gaze: byBench(0, 0.035, 0), rest: true },
  // Destul de departe ca și salata din față să se vadă deasupra butoanelor
  { time: INTRO_END, position: v(-0.25, 1.7, 4.7), gaze: v(-0.03, 0.2, 0.87) },
];
const END_GAZE = CAMERA[CAMERA.length - 1].gaze;

/** Umbre clare pe fasole cât camera e lângă ea; apoi pe toată curtea */
const FIELD_AREA: Area = { min: v(-1.1, -0.06, -2.7), max: v(1.1, 0.62, 0.35), shadowEvery: 2 };
const YARD_AREA: Area = { min: v(BENCH_AT.x - 0.5, -0.06, -2.7), max: v(1.1, 0.62, 2.2), shadowEvery: 4 };

export interface IntroClock {
  /** Secunde de la început; negativ cât se încălzește placa grafică */
  time: number;
}

/** Ține timpul și mută camera și soarele. Lumina nu se schimbă: soarele de pe cer e doar un disc. */
function Director({ clock, running, onFrame, onDay, onEnd }: {
  clock: React.RefObject<IntroClock>;
  running: boolean;
  onFrame: (frame: number) => void;
  onDay: (day: number) => void;
  onEnd: (ended: boolean) => void;
}) {
  const sun = useRef<Mesh>(null);
  const last = useRef<number | null>(null);
  const shown = useRef({ frame: -1, day: -1, ended: false });
  const gaze = useMemo(() => new Vector3(), []);
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);

  // Cât se încălzește desenăm tot, și ce nu se vede încă, ca mai târziu să nu se poticnească
  const hidden = useRef<Object3D[]>([]);
  useEffect(() => {
    scene.traverse((o) => {
      if (o.frustumCulled) hidden.current.push(o);
      o.frustumCulled = false;
    });
    const list = hidden.current;
    return () => {
      for (const o of list) o.frustumCulled = true;
      list.length = 0;
    };
  }, [scene]);

  useFrame(() => {
    const now = performance.now();
    // O pauză lungă (ecran stins, altă filă) nu sare peste animație
    if (last.current !== null && running) clock.current.time += Math.min(now - last.current, 100) / 1000;
    last.current = now;
    const time = clock.current.time;
    if (time > 0 && hidden.current.length) {
      for (const o of hidden.current) o.frustumCulled = true;
      hidden.current.length = 0;
    }

    // La final camera rămâne în mâna elevului, iar soarele stă pe loc
    if (time >= INTRO_END && shown.current.ended) return;
    along(CAMERA, time, "position", camera.position);
    camera.lookAt(along(CAMERA, time, "gaze", gaze));

    // Trece o singură dată, lin, față de privire: rămâne pe cer și când camera ocolește grădina
    const passed = ease(time, 3.8, 11.6);
    const facing = Math.atan2(gaze.x - camera.position.x, camera.position.z - gaze.z);
    const side = facing - 0.15 + 0.3 * passed;
    sun.current?.position.set(Math.sin(side) * 24, 3.4 + 0.9 * Math.sin(Math.PI * passed), -Math.cos(side) * 24);
    sun.current?.lookAt(camera.position);

    const s = shown.current;
    const frame = frameAt(time);
    if (frame !== s.frame) onFrame((s.frame = frame));
    const day = Math.max(1, Math.round(fieldGrowth(time) * FIELD_DAYS));
    if (day !== s.day) onDay((s.day = day));
    const ended = time >= INTRO_END;
    if (ended !== s.ended) onEnd((s.ended = ended));
  });

  return (
    <mesh ref={sun}>
      <circleGeometry args={[0.6, 32]} />
      <meshBasicMaterial color="#ffcb3d" toneMapped={false} fog={false} />
    </mesh>
  );
}

/** Tot intro-ul e o singură grădină, prin care trece camera. */
export default function IntroScene({ clock, free, ...director }: {
  clock: React.RefObject<IntroClock>;
  /** Elevul mișcă singur camera */
  free: boolean;
  running: boolean;
  onFrame: (frame: number) => void;
  onDay: (day: number) => void;
  onEnd: (ended: boolean) => void;
}) {
  const grain = useMemo(() => grainTexture("soil"), []);
  useEffect(() => () => grain.dispose(), [grain]);
  const at = useMemo(
    () => ({
      planting: () => ({ drop: beanDrop(clock.current.time), cover: beanCover(clock.current.time) }),
      field: () => fieldGrowth(clock.current.time),
      pod: () => ({ size: podSize(clock.current.time), dry: podDry(clock.current.time), open: podOpen(clock.current.time) }),
      bench: () => benchTime(clock.current.time),
      // Cât se încălzește, legumele sunt și ele de desenat, deși încă nu cresc
      vegetables: () => (clock.current.time < 0 ? 0.001 : vegetableTime(clock.current.time)),
      area: () => (clock.current.time < LEAVES_FIELD ? FIELD_AREA : YARD_AREA),
    }),
    [clock],
  );
  return (
    <>
      <color attach="background" args={["#d9e3ec"]} />
      {/* Un pic de aer între rânduri: cele din spate se deschid la culoare */}
      <fog attach="fog" args={["#d9e3ec", 1.6, 30]} />
      <hemisphereLight args={["#f4f8ff", "#a08a68", 1.5]} />
      <SunLight area={at.area} />
      <BeanField spots={FIELD} growth={at.field} />
      <PlantingSpot at={HERO} grain={grain} planting={at.planting} />
      <OpeningPod at={POD} turn={POD_TURN} pose={at.pod} />
      <GardenGround beds={BEDS} grain={grain} />
      <HarvestBench time={at.bench} grain={grain} />
      <Vegetables time={at.vegetables} />
      <GardenBackdrop />
      <Director clock={clock} {...director} />
      {free && <LookAround from={END_GAZE} />}
    </>
  );
}
