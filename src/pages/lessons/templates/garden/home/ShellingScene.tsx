import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import SceneCanvas from "../../../../../components/media/SceneCanvas";
import { DoubleSide, MathUtils, Plane, Raycaster, Vector2, Vector3, type Mesh, type PerspectiveCamera } from "three";
import OpeningPod, { POD_LENGTH, beanPlaces } from "../intro/OpeningPod";
import { useBean } from "../intro/PlantingSpot";
import { freeArea, type ScreenInsets } from "../lab/labCamera";
import { Finger } from "./handModels";
import type { ScreenPoint } from "./picking";

/** Un bob din castron: din ce loc al păstăii a căzut și după cât timp */
export interface BowlBean {
  place: number;
  of: number;
  delay: number;
}

const POD = new Vector3(0, 0.075, 0);
const TABLE = -0.115;
const BOWL_PROFILE = [[0, 0.002], [0.036, 0.002], [0.056, 0.016], [0.066, 0.038], [0.068, 0.038], [0.058, 0.012], [0.038, 0]].map(([r, y]) => new Vector2(r, y));
/** Cât de departe de păstaie sau de bob mai prinde degetul */
const NEAR_POD = 0.035;
const NEAR_BEAN = 0.013;
/** Dacă tragi de jos în sus sau înainte și înapoi, se desface după atâtea lungimi de păstaie */
const RUBS = 1.4;
const LAYER = 14;
const BEAN = 1.15;

/** Privirea: păstaia cu castronul sub ea sau castronul de aproape, văzut de sus */
const VIEWS = {
  pod: { target: new Vector3(0, -0.012, 0), dir: new Vector3(0, 0.22, 1).normalize(), halfHeight: 0.125, halfWidth: 0.075 },
  bowl: { target: new Vector3(0, TABLE + 0.025, 0), dir: new Vector3(0, 0.95, 1).normalize(), halfHeight: 0.066, halfWidth: 0.076 },
};

/** Locul fiecărui bob în castron, în straturi tot mai strânse */
function slot(i: number): Vector3 {
  const layer = Math.floor(i / LAYER);
  const a = 2.4 * i;
  const r = (0.044 - 0.003 * layer) * Math.sqrt(((i % LAYER) + 0.4) / LAYER);
  return new Vector3(r * Math.cos(a), TABLE + 0.009 + 0.0075 * layer + 0.12 * r * (layer === 0 ? 1 : 0), r * Math.sin(a));
}

function Look({ view, insets }: { view: keyof typeof VIEWS; insets: ScreenInsets }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const target = useRef(VIEWS.pod.target.clone());
  const dir = useRef(VIEWS.pod.dir.clone());
  const distance = useRef(0);
  const { free, shift } = freeArea(size.height, insets);
  useEffect(() => {
    if (shift === 0) camera.clearViewOffset();
    else camera.setViewOffset(size.width, size.height, 0, shift, size.width, size.height);
  }, [camera, shift, size]);
  useFrame((_, dt) => {
    const to = VIEWS[view];
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const fit = Math.max(to.halfHeight / (tan * free), to.halfWidth / ((tan * size.width) / Math.max(1, size.height)));
    const k = distance.current === 0 ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 5);
    distance.current = MathUtils.lerp(distance.current, fit, k);
    target.current.lerp(to.target, k);
    dir.current.lerp(to.dir, k).normalize();
    camera.position.copy(target.current).addScaledVector(dir.current, distance.current);
    camera.lookAt(target.current);
  });
  return null;
}

/** Păstaia ținută de codiță; se desface după deget, apoi boabele se scot trecând peste ele. */
function HeldPod({ count, auto, opened, taken, path, onOpened, onTake }: {
  count: number;
  auto: boolean;
  opened: boolean;
  taken: ReadonlySet<number>;
  path: RefObject<ScreenPoint[]>;
  onOpened: () => void;
  onTake: (places: number[]) => void;
}) {
  const camera = useThree((s) => s.camera);
  const canvas = useThree((s) => s.gl.domElement);
  const places = useMemo(() => beanPlaces(count), [count]);
  const state = useRef({ size: 0.2, open: 0, reached: 0, rubbed: 0, last: null as number | null, told: false });
  const { ray, plane } = useMemo(() => ({ ray: new Raycaster(), plane: new Plane(new Vector3(0, 0, 1), 0) }), []);
  const pose = useMemo(() => () => ({ size: state.current.size, dry: 1, open: state.current.open }), []);

  useFrame((_, frameDt) => {
    const s = state.current;
    const dt = Math.min(frameDt, 0.1);
    s.size = Math.min(1, s.size + dt * 3);
    const box = canvas.getBoundingClientRect();
    const points = path.current.splice(0).flatMap((p) => {
      ray.setFromCamera(new Vector2(((p.x - box.left) / box.width) * 2 - 1, 1 - ((p.y - box.top) / box.height) * 2), camera);
      return ray.ray.intersectPlane(plane, new Vector3()) ?? [];
    });

    if (opened) {
      const hit = places.flatMap((u, i) =>
        !taken.has(i) && points.some((p) => Math.hypot(p.x, p.y - (POD.y - u * POD_LENGTH)) < NEAR_BEAN) ? [i] : [],
      );
      if (hit.length > 0) onTake(hit);
    } else {
      for (const p of points) {
        const along = (POD.y - p.y) / POD_LENGTH;
        if (Math.abs(p.x) > NEAR_POD || along < -0.15 || along > 1.15) {
          s.last = null;
          continue;
        }
        if (s.last !== null) s.rubbed += Math.min(0.2, Math.abs(along - s.last));
        s.last = along;
        // Crăpătura ține pasul cu degetul doar dacă pleacă de unde a rămas
        if (along > s.reached && along < s.reached + 0.3) s.reached = along;
      }
      if (auto) s.reached += dt * 1.4;
    }
    const split = Math.min(1, Math.max(s.reached, s.rubbed / RUBS));
    const done = split > 0.94;
    // Până la vârf se deschide cât a ajuns degetul (vezi `openAt`); apoi se desface de tot
    const goal = opened || done ? 1 : split / 2.25;
    s.open = goal - s.open < 0.002 ? goal : s.open + (goal - s.open) * (1 - Math.exp(-dt * (done || opened ? 5 : 18)));
    if (!s.told && s.open > 0.96) {
      s.told = true;
      onOpened();
    }
  });

  return (
    <>
      <OpeningPod at={POD} turn={0} pose={pose} places={places} taken={() => taken} />
      {/* Degetele care o țin de codiță */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.0045, POD.y + 0.016, -0.004]} rotation={[-0.35, 0, -side * 0.75]}>
          <Finger />
        </group>
      ))}
    </>
  );
}

const FALL_S = 0.42;

function FallingBean({ bean, index, chosen, onChoose }: { bean: BowlBean; index: number; chosen: boolean; onChoose?: () => void }) {
  const { geometry, material } = useBean();
  const mesh = useRef<Mesh>(null);
  const time = useRef(-bean.delay);
  const lift = useRef(0);
  const { from, to } = useMemo(() => {
    const u = beanPlaces(bean.of)[bean.place];
    return { from: new Vector3(0, POD.y - u * POD_LENGTH, 0.006), to: slot(index) };
  }, [bean, index]);
  const turn = 2.4 * index;
  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const raised = chosen ? 1 : 0;
    if (time.current >= FALL_S && lift.current === raised) return;
    const step = Math.min(dt, 0.1);
    time.current = Math.min(FALL_S, time.current + step);
    lift.current += MathUtils.clamp(raised - lift.current, -step * 5, step * 5);
    const t = Math.max(0, time.current / FALL_S);
    m.visible = time.current > 0;
    m.position.lerpVectors(from, to, t);
    m.position.y = from.y + (to.y - from.y) * t * t + 0.03 * lift.current;
    m.rotation.set(0.25 * Math.sin(turn), turn * t, (1 - t) * 5);
    m.scale.setScalar(BEAN * (1 + 0.6 * lift.current));
  });
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      visible={false}
      onClick={
        onChoose &&
        ((e) => {
          e.stopPropagation();
          onChoose();
        })
      }
    />
  );
}

export default function ShellingScene({ insets, pod, count, auto, opened, taken, bowl, path, chosen, onOpened, onTake, onChoose }: {
  insets: ScreenInsets;
  /** A câta păstaie e în mână; `null` = alegi din castron */
  pod: number | null;
  /** Câte boabe are */
  count: number;
  auto: boolean;
  opened: boolean;
  taken: ReadonlySet<number>;
  bowl: BowlBean[];
  path: RefObject<ScreenPoint[]>;
  chosen: number | null;
  onOpened: () => void;
  onTake: (places: number[]) => void;
  onChoose?: (index: number) => void;
}) {
  return (
    <SceneCanvas camera={{ position: [0, 0.1, 0.6], fov: 30, near: 0.01, far: 10 }}>
      <color attach="background" args={["#d9e3ec"]} />
      <hemisphereLight args={["#ffffff", "#b3a58c", 1.4]} />
      <directionalLight position={[0.8, 1.6, 1.2]} intensity={1.8} />
      <Look view={pod === null ? "bowl" : "pod"} insets={insets} />
      <group>
        <mesh position={[0, TABLE - 0.01, 0.2]}>
          <boxGeometry args={[2.4, 0.02, 1.3]} />
          <meshStandardMaterial color="#8b6b4a" roughness={0.9} />
        </mesh>
        <mesh position={[0, TABLE, 0]}>
          <latheGeometry args={[BOWL_PROFILE, 48]} />
          <meshStandardMaterial color="#f3efe6" roughness={0.4} side={DoubleSide} />
        </mesh>
      </group>
      {pod !== null && (
        <HeldPod key={pod} count={count} auto={auto} opened={opened} taken={taken} path={path} onOpened={onOpened} onTake={onTake} />
      )}
      {bowl.map((bean, i) => (
        <FallingBean key={i} bean={bean} index={i} chosen={chosen === i} onChoose={onChoose && (() => onChoose(i))} />
      ))}
    </SceneCanvas>
  );
}
