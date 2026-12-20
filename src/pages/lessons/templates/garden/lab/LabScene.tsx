import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { Color, MathUtils, Vector3 } from "three";
import type { PlantState } from "../engine/types";
import type { PlaceId } from "../engine/environment";
import MicroscopeLens, { type LensView } from "../microscope/MicroscopeLens";
import { ZONE_LABEL, type MicroZone } from "../microscope/slides";
import { microZonesFor, plantLook } from "./labModels";
import PlaceProps, { propExtent } from "./PlaceProps";
import PotPlant from "./PotPlant";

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
function ViewControls({ ids, focus, manual, onFocus, onReframe, microOn, onToggleMicro }: {
  ids: string[];
  focus: string;
  manual: boolean;
  onFocus: (id: string) => void;
  onReframe: () => void;
  microOn: boolean;
  /** Lipsește când microscopul nu e disponibil */
  onToggleMicro?: () => void;
}) {
  return (
    <div className="lab-scene-views" role="group" aria-label="Ce privești">
      {onToggleMicro && (
        <button
          type="button"
          className="lab-scene-view"
          aria-pressed={microOn}
          aria-label="Microscop: arată punctele de pe plante"
          onClick={onToggleMicro}
        >
          🔬
        </button>
      )}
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

export interface LabMicroscope {
  /** Punctele de pe plante apar de la început (ex. în pasul de microscop din lecție) */
  startOn?: boolean;
  /** Zona fixată de lecție; altfel elevul alege între frunză și sămânță */
  zone?: MicroZone;
  /** Elevul a deschis lentila pe ghivecele date */
  onLook?: (potIds: string[], zone: MicroZone) => void;
}

interface Look {
  potId: string;
  zone: MicroZone;
  point: Vector3;
}

/** Cât de aproape vine camera de punctul ales la microscop (jumătate din cadru, m). */
const LOOK_HALF = 0.045;
const MICRO_ZONES: MicroZone[] = ["leaf", "seed"];

export default function LabScene({ pots, focus: requested, onFocus, daylight, microscope }: {
  pots: LabPot[];
  /** Id-ul ghiveciului încadrat sau "all" pentru comparație */
  focus: string;
  onFocus: (id: string) => void;
  daylight: number;
  /** Lipsește când elevul nu are încă microscopul */
  microscope?: LabMicroscope;
}) {
  const focus = pots.some((p) => p.id === requested) ? requested : "all";
  const [manual, setManual] = useState(false);
  const [reframes, setReframes] = useState(0);
  const [showHint, setShowHint] = useState(() => !hintSeen());
  const [microOn, setMicroOn] = useState(microscope?.startOn ?? false);
  const [chosenZone, setChosenZone] = useState<MicroZone>("leaf");
  const [look, setLook] = useState<Look | null>(null);
  const [comparing, setComparing] = useState(false);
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

  const withZone = (zone: MicroZone) => pots.filter((p) => microZonesFor(p.plant).includes(zone)).slice(0, 2);
  const zoneAvailable = (zone: MicroZone) => withZone(zone).length > 0;
  // Dacă zona aleasă nu există încă (frunze) sau nu mai există (cotiledoane), arătăm cealaltă.
  const microZone =
    microscope?.zone ?? (zoneAvailable(chosenZone) ? chosenZone : (MICRO_ZONES.find(zoneAvailable) ?? chosenZone));
  const openLook = (potId: string, zone: MicroZone, local: Vector3) => {
    const x = laidOut.find((p) => p.id === potId)?.x ?? 0;
    setLook({ potId, zone, point: local.clone().add(new Vector3(x, 0, 0)) });
    setComparing(false);
    setManual(false);
    dismissHint();
    microscope?.onLook?.([potId], zone);
  };
  const closeLook = useCallback(() => {
    setLook(null);
    setComparing(false);
    setManual(false);
    setReframes((n) => n + 1);
  }, []);
  const toggleCompare = () => {
    if (!look) return;
    if (!comparing) microscope?.onLook?.(withZone(look.zone).map((p) => p.id), look.zone);
    setComparing(!comparing);
  };
  const toggleMicro = () => {
    if (microOn) closeLook();
    setMicroOn(!microOn);
  };

  const focused = laidOut.filter((p) => focus === "all" || p.id === focus);
  const top = Math.max(...focused.map((p) => p.top));
  const minX = Math.min(...focused.map((p) => p.x - p.side));
  const maxX = Math.max(...focused.map((p) => p.x + p.side));
  const cx = look ? look.point.x : (minX + maxX) / 2;
  const cy = look ? look.point.y : (top + FRAME_BOTTOM) / 2;
  const cz = look ? look.point.z : 0;
  const halfWidth = look ? LOOK_HALF : (maxX - minX) / 2 + Math.max(0.1, top * 0.32);
  const halfHeight = look ? LOOK_HALF : ((top - FRAME_BOTTOM) / 2) * 1.12;
  const center = useMemo(() => new Vector3(cx, cy, cz), [cx, cy, cz]);
  const frameKey = look ? `look:${look.potId}:${look.zone}` : `${focus}:${reframes}`;

  const lensViews: LensView[] = look
    ? (comparing ? withZone(look.zone) : pots.filter((p) => p.id === look.potId)).map((p) => ({
        potId: p.id,
        label: p.label,
        plant: p.plant,
      }))
    : [];

  return (
    <div className="lab-scene" onPointerDown={dismissHint}>
      {/* `isolation`: etichetele din scenă (Html) rămân sub butoane și sub lentilă. */}
      <Canvas
        camera={{ position: [0.3, 0.3, 1.4], fov: FOV, near: 0.01, far: 20 }}
        dpr={[1, 2]}
        style={{ isolation: "isolate" }}
      >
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
              <PotPlant
                plant={p.plant}
                shade={p.place === "dulap" ? CABINET_SHADE : 1}
                microZone={microZone}
                onMicroPick={microOn && !look ? (zone, point) => openLook(p.id, zone, point) : undefined}
              />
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
          focusKey={frameKey}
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
        microOn={microOn}
        onToggleMicro={microscope ? toggleMicro : undefined}
      />
      {microOn && !look && !microscope?.zone && (
        <div className="lab-scene-zones" role="group" aria-label="Ce privești la microscop">
          {MICRO_ZONES.map((zone) => (
            <button
              key={zone}
              type="button"
              className="lab-scene-view"
              aria-pressed={microZone === zone}
              disabled={!zoneAvailable(zone)}
              onClick={() => setChosenZone(zone)}
            >
              {ZONE_LABEL[zone]}
            </button>
          ))}
        </div>
      )}
      {microOn && !look ? (
        <p className="lab-scene-hint" aria-live="polite">
          {microZone === chosenZone || microscope?.zone
            ? "🔬 Atinge cercul de pe plantă ca să vezi celulele"
            : chosenZone === "leaf"
              ? "🔬 Plantele nu au încă frunze: atinge cercul de la sămânță"
              : "🔬 Cotiledoanele au căzut: atinge cercul de pe frunză"}
        </p>
      ) : (
        showHint && (
          <p className="lab-scene-hint" aria-hidden>
            Trage ca să rotești · ciupește ca să apropii · atinge un ghiveci
          </p>
        )
      )}
      {look && lensViews.length > 0 && (
        <MicroscopeLens
          zone={look.zone}
          views={lensViews}
          canCompare={withZone(look.zone).length > 1}
          comparing={comparing}
          onToggleCompare={toggleCompare}
          onClose={closeLook}
        />
      )}
    </div>
  );
}
