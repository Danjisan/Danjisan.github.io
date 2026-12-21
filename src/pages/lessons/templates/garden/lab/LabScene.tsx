import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { Box3, Color, Plane, Vector3, type DirectionalLight, type HemisphereLight } from "three";
import { useGlide } from "./calmLight";
import { EMERGED_STAGE } from "../engine/step";
import type { PlantState } from "../engine/types";
import type { PlaceId, WarmthId } from "../engine/environment";
import MicroscopeLens, { type LensView } from "../microscope/MicroscopeLens";
import { MICRO_ZONES, ZONE_LABEL, ZONE_MISSING, slideInputOf, type MicroZone } from "../microscope/slides";
import {
  SPECIMEN,
  TAP_SLOP_PX,
  firstOpaque,
  isSpecimen,
  regionFrames,
  type CameraFrame,
  type PlantRegion,
  type RegionFrame,
} from "./labCamera";
import LabCameraRig from "./LabCameraRig";
import { POT_BOTTOM } from "./labModels";
import PlaceProps, { POT_SPACING, propExtent } from "./PlaceProps";
import { microZonesOf, plantShape } from "./plantShape";
import PotPlant from "./PotPlant";
import type { PotGrowth } from "./potTimeline";

export interface LabPot {
  id: string;
  label: string;
  plant: PlantState;
  growth: PotGrowth;
  place: PlaceId;
  /** Pe „cald” ghiveciul stă pe un covoraș încălzit */
  warmth?: WarmthId;
  /** Lumina care ajunge acum la plantă, 0..1 (raza de lumină din scenă) */
  light: number;
  /** Rânduri sub eticheta din scenă: cum arată planta, ce s-a măsurat */
  status?: TagLine[];
}

export interface TagLine {
  text: string;
  /** Culoarea unei citiri: `bad` = problemă, `low` = la limită, `ok` = bine */
  tone?: "bad" | "low" | "ok";
}

/** Covorașul încălzit de sub ghiveci, cu becul lui aprins. */
function HeatMat() {
  return (
    <group position={[0, POT_BOTTOM + 0.002, 0]}>
      <mesh>
        <boxGeometry args={[0.21, 0.004, 0.19]} />
        <meshStandardMaterial color="#7a2e2a" roughness={0.8} />
      </mesh>
      <mesh position={[0.09, 0.003, 0.08]}>
        <boxGeometry args={[0.012, 0.003, 0.012]} />
        <meshStandardMaterial color="#ff9a3c" emissive="#ff7a1a" emissiveIntensity={1.5} />
      </mesh>
    </group>
  );
}

/** În dulap, ghiveciul și planta se văd la umbră. */
const CABINET_SHADE = 0.4;

/** Marginea de jos a cadrului: sub ghiveci, ca să încapă și eticheta. */
const FRAME_BOTTOM = POT_BOTTOM - 0.06;
const FOV = 35;

function potX(index: number, count: number): number {
  return (index - (count - 1) / 2) * POT_SPACING;
}

function Daylight({ daylight }: { daylight: number }) {
  const scene = useThree((s) => s.scene);
  const sky = useRef<HemisphereLight>(null);
  const sun = useRef<DirectionalLight>(null);
  useGlide(daylight, (d) => {
    scene.background = new Color("#16122a").lerp(new Color("#d9e3ec"), d);
    if (sky.current) sky.current.intensity = 0.35 + 0.85 * d;
    if (sun.current) sun.current.intensity = 0.25 + 1.6 * d;
  });
  return (
    <>
      <hemisphereLight args={["#ffffff", "#b3a58c"]} ref={sky} />
      <directionalLight position={[0.8, 1.6, 1.2]} ref={sun} />
      <directionalLight position={[-1, 0.6, -0.8]} intensity={0.3} />
    </>
  );
}

const HINT_SEEN_KEY = "colabme:garden-camera-hint-2";

function hintSeen(): boolean {
  try {
    return localStorage.getItem(HINT_SEEN_KEY) === "1";
  } catch {
    return true;
  }
}

function cameraHint(): string {
  return window.matchMedia("(pointer: coarse)").matches
    ? "Trage: rotești · două degete: muți și apropii · dublu tap pe plantă: vezi de aproape"
    : "Trage: rotești · click dreapta: muți · rotița: apropii · dublu click pe plantă: vezi de aproape";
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

/** Când se vede un singur ghiveci: camera se duce la partea aleasă și o urmează cât crește planta. */
function RegionControls({ regions, active, onPick }: {
  regions: RegionFrame[];
  active: PlantRegion | null;
  onPick: (region: PlantRegion) => void;
}) {
  return (
    <div className="lab-scene-zones" role="group" aria-label="Privește de aproape">
      {regions.map(({ region, label, view }) => (
        <button
          key={region}
          type="button"
          className="lab-scene-view"
          aria-pressed={active === region}
          disabled={!view}
          onClick={() => onPick(region)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Punctul atins pe plantă sau ghiveci; dacă degetul a nimerit puțin pe lângă, punctul din dreptul plantei. */
function tappedPoint(e: ThreeEvent<MouseEvent>): Vector3 {
  const hit = firstOpaque(e.intersections);
  if (hit && isSpecimen(hit.object)) return hit.point.clone();
  const toCamera = e.camera.getWorldDirection(new Vector3()).negate();
  const potPlane = new Plane().setFromNormalAndCoplanarPoint(toCamera, e.eventObject.getWorldPosition(new Vector3()));
  return e.ray.intersectPlane(potPlane, new Vector3()) ?? e.point.clone();
}

export interface LabMicroscope {
  /** Punctele de pe plante apar de la început (ex. în pasul de microscop din lecție) */
  startOn?: boolean;
  /** Dintre ce zone alege elevul; lipsește = toate */
  zones?: MicroZone[];
  /** Zona fixată de lecție; altfel elevul alege */
  zone?: MicroZone;
  /** Ține locul explicației din lentilă, cât timp elevul încă trebuie să deducă */
  lookFor?: string;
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
/** Cât se vede în jurul punctului ales cu dublu click (jumătate din cadru, m). */
const SPOT_HALF = 0.04;
/** Pentru cadrele largi: loc pentru adâncimea ghiveciului. */
const POT_MARGIN = 0.12;
const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_PX = 24;

/** Ce se privește de aproape: o parte a plantei sau punctul ales cu dublu click. */
type CloseUp = { region: PlantRegion } | { spot: Vector3 };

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
  const [closeUp, setCloseUp] = useState<CloseUp | null>(null);
  const lastTap = useRef<{ time: number; x: number; y: number; point: Vector3 } | null>(null);
  const dismissHint = useCallback(() => {
    setShowHint(false);
    try {
      localStorage.setItem(HINT_SEEN_KEY, "1");
    } catch {
      // fără localStorage indiciul reapare data viitoare, nu e grav
    }
  }, []);
  const takeOver = useCallback(() => {
    setManual(true);
    dismissHint();
  }, [dismissHint]);

  const reframe = (next: CloseUp | null) => {
    setCloseUp(next);
    setManual(false);
    setReframes((n) => n + 1);
    dismissHint();
  };
  const pick = (id: string) => {
    reframe(null);
    onFocus(id);
  };
  /** A doua atingere apropiată folosește punctul primei: între ele camera poate să fi pornit deja spre ghiveci. */
  const secondTap = (e: MouseEvent): boolean => {
    const first = lastTap.current;
    lastTap.current = null;
    if (!first || e.timeStamp - first.time > DOUBLE_TAP_MS) return false;
    if (Math.hypot(e.clientX - first.x, e.clientY - first.y) > DOUBLE_TAP_PX) return false;
    reframe({ spot: first.point });
    return true;
  };
  const tapPot = (id: string, e: ThreeEvent<MouseEvent>) => {
    const { nativeEvent } = e;
    if (secondTap(nativeEvent)) return;
    lastTap.current = {
      time: nativeEvent.timeStamp,
      x: nativeEvent.clientX,
      y: nativeEvent.clientY,
      point: tappedPoint(e),
    };
    // Ghiveciul e deja ales și elevul îl privește de aproape: atingerea nu-i ia cadrul (↺ face asta).
    const alreadyChosen = focused.length === 1 && focused[0].id === id;
    if (alreadyChosen && (manual || closeUp)) return;
    pick(id);
  };

  const laidOut = pots.map((p, i) => {
    const { structure, light } = p.growth;
    const drawn = plantShape(structure, p.plant, light);
    const zones = microZonesOf(structure, p.plant, drawn);
    // Până răsare, cadrul rămâne pe ghiveci.
    const shape = p.plant.stage >= EMERGED_STAGE ? drawn : undefined;
    const plantTop = shape ? Math.ceil((shape.tip.y + 0.05) / 0.05) * 0.05 : 0.04;
    const props = propExtent(p.place, plantTop, shape?.reach);
    return { ...p, zones, x: potX(i, pots.length), tip: shape?.tip, reach: shape?.reach, plantTop, top: Math.max(plantTop, props.top), side: props.halfWidth };
  });

  const withZone = (zone: MicroZone) => laidOut.filter((p) => p.zones.includes(zone)).slice(0, 2);
  const offeredZones = microscope?.zones ?? MICRO_ZONES;
  const zoneAvailable = (zone: MicroZone) => withZone(zone).length > 0;
  // Dacă zona aleasă nu există încă (frunze) sau nu mai există (cotiledoane), arătăm alta.
  const microZone =
    microscope?.zone ?? (zoneAvailable(chosenZone) ? chosenZone : (offeredZones.find(zoneAvailable) ?? chosenZone));
  const openLook = (potId: string, zone: MicroZone, local: Vector3) => {
    const x = laidOut.find((p) => p.id === potId)?.x ?? 0;
    setLook({ potId, zone, point: local.clone().add(new Vector3(x, 0, 0)) });
    setComparing(false);
    setCloseUp(null);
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
  const regions = focused.length === 1 ? regionFrames(focused[0].plant) : [];
  const region = closeUp && "region" in closeUp ? closeUp.region : null;
  // Partea aleasă poate dispărea dacă timpul e dat înapoi: atunci rămâne cadrul întregului ghiveci.
  const regionView = regions.find((r) => r.region === region)?.view;
  const spot = look?.point ?? (closeUp && "spot" in closeUp ? closeUp.spot : null);
  let cx = (minX + maxX) / 2;
  let cy = (top + FRAME_BOTTOM) / 2;
  let cz = 0;
  let halfWidth = (maxX - minX) / 2 + Math.max(0.1, top * 0.32);
  let halfHeight = ((top - FRAME_BOTTOM) / 2) * 1.12;
  let margin = POT_MARGIN;
  if (spot) {
    [cx, cy, cz] = spot.toArray();
    halfWidth = halfHeight = look ? LOOK_HALF : SPOT_HALF;
    if (!look) margin = 0;
  } else if (regionView) {
    // La planta pe noduri vârful se mută spre lumină, iar camera îl urmează.
    const along = region === "leaves" ? 0.8 : region === "stem" ? 0.35 : 0;
    cx = focused[0].x + along * (focused[0].tip?.x ?? 0);
    cz = along * (focused[0].tip?.z ?? 0);
    cy = regionView.y;
    halfWidth = halfHeight = regionView.half;
    margin = 0.03;
  }
  const keepAngle = !look && spot !== null;
  const frame = useMemo<CameraFrame>(
    () => ({ center: new Vector3(cx, cy, cz), halfWidth, halfHeight, margin, keepAngle }),
    [cx, cy, cz, halfWidth, halfHeight, margin, keepAngle],
  );
  const frameKey = look ? `look:${look.potId}:${look.zone}` : `${focus}:${reframes}`;

  const boundsX = (POT_SPACING * (pots.length - 1)) / 2 + 0.2;
  const boundsTop = Math.max(...laidOut.map((p) => p.top)) + 0.05;
  const bounds = useMemo(
    () => new Box3(new Vector3(-boundsX, POT_BOTTOM, -0.12), new Vector3(boundsX, boundsTop, 0.12)),
    [boundsX, boundsTop],
  );

  const lensViews: LensView[] = look
    ? (comparing ? withZone(look.zone) : laidOut.filter((p) => p.id === look.potId)).map((p) => ({
        potId: p.id,
        label: p.label,
        input: slideInputOf(p.plant, p.growth.structure),
      }))
    : [];

  // Cât rulează timpul, floarea poate cădea chiar sub lentilă: ne întoarcem la plante.
  const lookGone = look !== null && !laidOut.some((p) => p.zones.includes(look.zone) && (comparing || p.id === look.potId));
  useEffect(() => {
    if (lookGone) closeLook();
  }, [lookGone, closeLook]);

  return (
    <div className="lab-scene" onPointerDown={dismissHint}>
      {/* `isolation`: etichetele din scenă (Html) rămân sub butoane și sub lentilă. */}
      <Canvas
        camera={{ position: [0.3, 0.3, 1.4], fov: FOV, near: 0.005, far: 20 }}
        dpr={[1, 2]}
        style={{ isolation: "isolate" }}
        onPointerMissed={(e) => {
          if (e.type === "click") secondTap(e);
        }}
      >
        <Daylight daylight={daylight} />
        <mesh position={[0, POT_BOTTOM - 0.01, -0.015]}>
          <boxGeometry args={[1.4, 0.02, 0.57]} />
          <meshStandardMaterial color="#8b6b4a" roughness={0.9} />
        </mesh>
        {laidOut.map((p, i) => (
          <group
            key={p.id}
            position={[p.x, 0, 0]}
            onClick={(e) => {
              // O tragere (rotire) se termină tot cu click; doar o atingere scurtă schimbă cadrul.
              if (e.delta > TAP_SLOP_PX) return;
              e.stopPropagation();
              tapPot(p.id, e);
            }}
          >
            <PlaceProps
              place={p.place}
              light={p.light}
              daylight={daylight}
              plantTopM={p.plantTop}
              lightDir={p.growth.light.dir}
              reach={p.reach}
            />
            {p.warmth === "cald" && <HeatMat />}
            <Suspense fallback={null}>
              <group name={SPECIMEN}>
                <PotPlant
                  plant={p.plant}
                  growth={p.growth}
                  shade={p.place === "dulap" ? CABINET_SHADE : 1}
                  microZone={microZone}
                  onMicroPick={microOn && !look ? (zone, point) => openLook(p.id, zone, point) : undefined}
                />
              </group>
            </Suspense>
            <Html position={[0, POT_BOTTOM - 0.035, 0.08]} center className="bean-lab-tag-anchor">
              {/* Pe telefon, etichetele de la margini se trag spre exterior ca să nu se calce */}
              <div className={`bean-lab-tag${pots.length > 1 && i === 0 ? " is-first" : ""}${pots.length > 1 && i === pots.length - 1 ? " is-last" : ""}`}>
                <span className="bean-lab-tag-name">{p.label}</span>
                {p.status?.map((line) => (
                  <span key={line.text} className={`bean-lab-tag-line${line.tone ? ` is-${line.tone}` : ""}`}>
                    {line.text}
                  </span>
                ))}
              </div>
            </Html>
          </group>
        ))}
        <LabCameraRig
          frame={frame}
          frameKey={frameKey}
          bounds={bounds}
          floorY={POT_BOTTOM + 0.01}
          onTakeOver={takeOver}
        />
      </Canvas>
      <div className="lab-scene-controls">
        <ViewControls
          ids={pots.map((p) => p.id)}
          focus={focus}
          manual={manual || closeUp !== null}
          onFocus={pick}
          onReframe={() => pick(focus)}
          microOn={microOn}
          onToggleMicro={microscope ? toggleMicro : undefined}
        />
        {!microOn && regions.length > 0 && (
          <RegionControls
            regions={regions}
            active={!manual && regionView ? region : null}
            onPick={(next) => reframe({ region: next })}
          />
        )}
        {microOn && !look && !microscope?.zone && (
          <div className="lab-scene-zones" role="group" aria-label="Ce privești la microscop">
            {offeredZones.map((zone) => (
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
      </div>
      {microOn && !look ? (
        <p className="lab-scene-hint" aria-live="polite">
          {microZone === chosenZone || microscope?.zone
            ? "🔬 Atinge cercul de pe plantă ca să vezi celulele"
            : `🔬 ${ZONE_MISSING[chosenZone]}. Cercul e pe altceva: ${ZONE_LABEL[microZone].toLowerCase()}`}
        </p>
      ) : (
        showHint && (
          <p className="lab-scene-hint" aria-hidden>
            {cameraHint()}
          </p>
        )
      )}
      {look && lensViews.length > 0 && (
        <MicroscopeLens
          zone={look.zone}
          views={lensViews}
          canCompare={withZone(look.zone).length > 1}
          comparing={comparing}
          lookFor={microscope?.lookFor}
          onToggleCompare={toggleCompare}
          onClose={closeLook}
        />
      )}
    </div>
  );
}
