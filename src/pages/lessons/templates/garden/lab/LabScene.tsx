import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { Color, MathUtils, Vector3 } from "three";
import type { PlantState } from "../engine/types";
import { plantLook } from "./labModels";
import PlaceProps, { propExtent } from "./PlaceProps";
import PotPlant from "./PotPlant";
import type { PlaceId } from "../engine/environment";

export interface LabPot {
  id: string;
  label: string;
  plant: PlantState;
  place: PlaceId;
  /** Lumina care ajunge acum la plantă, 0..1 (raza de lumină din scenă) */
  light: number;
}

/** În dulap, ghiveciul și planta se văd la umbră. */
const CABINET_SHADE = 0.4;

const POT_SPACING = 0.32;
const POT_BOTTOM = -0.16;
/** Marginea de jos a cadrului: sub ghiveci, ca să încapă și eticheta. */
const FRAME_BOTTOM = POT_BOTTOM - 0.06;
const FOV = 35;
/** Direcția din care privește camera când se încadrează singură (puțin de sus și din dreapta). */
const VIEW_DIR = new Vector3(0.22, 0.18, 1).normalize();

interface ControlsLike {
  target: Vector3;
  update: () => void;
  addEventListener: (type: "start", fn: () => void) => void;
  removeEventListener: (type: "start", fn: () => void) => void;
}

function potX(index: number, count: number): number {
  return (index - (count - 1) / 2) * POT_SPACING;
}

/** Duce camera lin la cadrul cerut; se oprește dacă elevul rotește singur, până la următoarea schimbare de cadru. */
function CameraRig({ center, halfWidth, halfHeight, focusKey, onTakeOver }: {
  center: Vector3;
  halfWidth: number;
  halfHeight: number;
  focusKey: string;
  onTakeOver: () => void;
}) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as ControlsLike | null;
  const animating = useRef(true);
  const userTookOver = useRef(false);

  useEffect(() => {
    userTookOver.current = false;
  }, [focusKey]);

  useEffect(() => {
    if (!userTookOver.current) animating.current = true;
  }, [focusKey, center, halfWidth, halfHeight]);

  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      animating.current = false;
      userTookOver.current = true;
      onTakeOver();
    };
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls, onTakeOver]);

  useFrame((_, dt) => {
    if (!controls || !animating.current) return;
    const tan = Math.tan(MathUtils.degToRad(FOV / 2));
    const aspect = size.width / Math.max(1, size.height);
    const distance = Math.max(halfHeight / tan, halfWidth / (tan * aspect)) + 0.12;
    const goal = center.clone().addScaledVector(VIEW_DIR, distance);
    const k = 1 - Math.exp(-dt * 5);
    controls.target.lerp(center, k);
    camera.position.lerp(goal, k);
    controls.update();
    if (camera.position.distanceTo(goal) < 0.002 && controls.target.distanceTo(center) < 0.001) {
      animating.current = false;
    }
  });
  return null;
}

function Daylight({ daylight }: { daylight: number }) {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    scene.background = new Color("#16122a").lerp(new Color("#d9e3ec"), daylight);
  }, [scene, daylight]);
  return (
    <>
      <hemisphereLight args={["#ffffff", "#b3a58c"]} intensity={0.35 + 0.85 * daylight} />
      <directionalLight position={[0.8, 1.6, 1.2]} intensity={0.25 + 1.6 * daylight} />
      <directionalLight position={[-1, 0.6, -0.8]} intensity={0.3} />
    </>
  );
}

const HINT_SEEN_KEY = "colabme:garden-camera-hint";

function hintSeen(): boolean {
  try {
    return localStorage.getItem(HINT_SEEN_KEY) === "1";
  } catch {
    return true;
  }
}

/** Butoanele de cadru, peste scenă: un ghiveci, ambele și, după rotire manuală, reîncadrare. */
function ViewControls({ ids, focus, manual, onFocus, onReframe }: {
  ids: string[];
  focus: string;
  manual: boolean;
  onFocus: (id: string) => void;
  onReframe: () => void;
}) {
  return (
    <div className="lab-scene-views" role="group" aria-label="Ce privești">
      {manual && (
        <button type="button" className="lab-scene-view" onClick={onReframe} aria-label="Încadrează din nou">
          ↺
        </button>
      )}
      {ids.length > 1 &&
        [...ids, "all"].map((id) => (
          <button
            key={id}
            type="button"
            className="lab-scene-view"
            aria-pressed={focus === id}
            aria-label={id === "all" ? "Arată ambele ghivece" : `Arată ghiveciul ${id}`}
            onClick={() => onFocus(id)}
          >
            {id === "all" ? "Ambele" : id}
          </button>
        ))}
    </div>
  );
}

export default function LabScene({ pots, focus: requested, onFocus, daylight }: {
  pots: LabPot[];
  /** Id-ul ghiveciului încadrat sau "all" pentru comparație */
  focus: string;
  onFocus: (id: string) => void;
  daylight: number;
}) {
  const focus = pots.some((p) => p.id === requested) ? requested : "all";
  const [manual, setManual] = useState(false);
  const [reframes, setReframes] = useState(0);
  const [showHint, setShowHint] = useState(() => !hintSeen());
  const takeOver = useCallback(() => setManual(true), []);

  const dismissHint = () => {
    if (!showHint) return;
    setShowHint(false);
    try {
      localStorage.setItem(HINT_SEEN_KEY, "1");
    } catch {
      // fără localStorage indiciul reapare data viitoare, nu e grav
    }
  };
  const pick = (id: string) => {
    setManual(false);
    setReframes((n) => n + 1);
    dismissHint();
    onFocus(id);
  };

  const laidOut = pots.map((p, i) => {
    const plantTop = plantLook(p.plant).frameTopM;
    const props = propExtent(p.place, plantTop);
    return { ...p, x: potX(i, pots.length), plantTop, top: Math.max(plantTop, props.top), side: props.halfWidth };
  });
  const focused = laidOut.filter((p) => focus === "all" || p.id === focus);
  const top = Math.max(...focused.map((p) => p.top));
  const minX = Math.min(...focused.map((p) => p.x - p.side));
  const maxX = Math.max(...focused.map((p) => p.x + p.side));
  const halfWidth = (maxX - minX) / 2 + Math.max(0.1, top * 0.32);
  const halfHeight = ((top - FRAME_BOTTOM) / 2) * 1.12;
  const cx = (minX + maxX) / 2;
  const cy = (top + FRAME_BOTTOM) / 2;
  const center = useMemo(() => new Vector3(cx, cy, 0), [cx, cy]);

  return (
    <div className="lab-scene" onPointerDown={dismissHint}>
      <Canvas camera={{ position: [0.3, 0.3, 1.4], fov: FOV, near: 0.01, far: 20 }} dpr={[1, 2]}>
        <Daylight daylight={daylight} />
        <mesh position={[0, POT_BOTTOM - 0.01, 0.02]}>
          <boxGeometry args={[1.4, 0.02, 0.5]} />
          <meshStandardMaterial color="#8b6b4a" roughness={0.9} />
        </mesh>
        {laidOut.map((p) => (
          <group
            key={p.id}
            position={[p.x, 0, 0]}
            onClick={(e) => {
              // O tragere (rotire) se termină tot cu click; doar o atingere scurtă schimbă cadrul.
              if (e.delta > 6) return;
              e.stopPropagation();
              pick(p.id);
            }}
          >
            <PlaceProps place={p.place} light={p.light} daylight={daylight} plantTopM={p.plantTop} />
            <Suspense fallback={null}>
              <PotPlant plant={p.plant} shade={p.place === "dulap" ? CABINET_SHADE : 1} />
            </Suspense>
            <Html position={[0, POT_BOTTOM - 0.035, 0.06]} center className="bean-lab-tag">
              {p.label}
            </Html>
          </group>
        ))}
        <CameraRig
          center={center}
          halfWidth={halfWidth}
          halfHeight={halfHeight}
          focusKey={`${focus}:${reframes}`}
          onTakeOver={takeOver}
        />
        <OrbitControls makeDefault enablePan={false} minDistance={0.2} maxDistance={3} maxPolarAngle={Math.PI * 0.62} />
      </Canvas>
      <ViewControls
        ids={pots.map((p) => p.id)}
        focus={focus}
        manual={manual}
        onFocus={pick}
        onReframe={() => pick(focus)}
      />
      {showHint && (
        <p className="lab-scene-hint" aria-hidden>
          Trage ca să rotești · ciupește ca să apropii · atinge un ghiveci
        </p>
      )}
    </div>
  );
}
