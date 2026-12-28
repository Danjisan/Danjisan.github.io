import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import SceneCanvas from "../../../../../components/media/SceneCanvas";
import { Html } from "@react-three/drei";
import { Box3, Color, Plane, Vector3, type DirectionalLight, type HemisphereLight } from "three";
import SceneIcon from "../lessons/scene/SceneIcon";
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
  type ScreenInsets,
} from "./labCamera";
import LabCameraRig from "./LabCameraRig";
import { POT_BOTTOM } from "./labModels";
import PlaceProps, { POT_SPACING, propExtent } from "./PlaceProps";
import { microZonesOf, plantShape } from "./plantShape";
import PotPlant, { type PotPrep } from "./PotPlant";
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
  soilTint?: string;
  prep?: PotPrep;
  /** Desenat în locul ghiveciului (ex. un sac cu pământ) */
  instead?: ReactNode;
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

function potX(index: number, count: number, spacing: number): number {
  return (index - (count - 1) / 2) * spacing;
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

/** Scena pe tot ecranul: textul și butoanele stau peste ea, iar ghivecele încap în spațiul rămas liber. */
export interface ImmersiveScene {
  /** Cât acoperă interfața sus și jos (px) */
  insets: ScreenInsets;
  /** Pe ecrane late bula stă în stânga: ghivecele se mută puțin spre dreapta */
  bubbleAside?: boolean;
  /** Când se schimbă, camera revine la cadrul cerut, oriunde ar fi lăsat-o elevul */
  viewKey?: string;
  /** Câte rânduri au etichetele, ca să nu se miște camera când apare unul nou */
  stakeLines?: number;
  /** Elevul a atins un ghiveci; camera se duce oricum la el, dacă nu e `holdCamera` */
  onTapPot?: (id: string) => void;
  holdCamera?: boolean;
  /** Distanța dintre ghivece (m); lipsă = cât cer geamurile lor */
  spacing?: number;
  /** Camera stă aproape de un loc (m), iar etichetele se ascund: acolo lucrezi cu mâna */
  near?: { y: number; half: number };
  /** Loc deasupra ghiveciului, cât planta nu e înaltă (m): pentru ce ții în mână */
  headroom?: number;
  /** Ce mai e în scenă, în coordonatele ei (ex. ce ții în mână) */
  extra?: ReactNode;
  /** Un punct pe fiecare plantă care are zona asta */
  spot?: { zone: MicroZone; label: string; onPick: () => void };
  /** Un cerc de atins peste ghivecele date (ex. unde pui instrumentul) */
  target?: { potIds: string[]; label: string; icon: ReactNode; onPick: (id: string) => void };
}

/** Marginile ghivecelor când scena e pe tot ecranul: ușa dulapului și geamul pot ieși din cadru. */
const IMMERSIVE_POT_SIDE = 0.12;
const IMMERSIVE_MARGIN = 0.05;
/** Cât se mută cadrul spre stânga ca să facă loc bulei (m). */
const BUBBLE_ASIDE = 0.2 * POT_SPACING;
/** Loc sub ghiveci pentru etichetă (px), fără rânduri și pentru fiecare rând; se adaugă la ce acoperă interfața jos. */
const STAKE_PX = 50;
const STAKE_LINE_PX = 18;
/** Pe ecrane late ghivecele sunt mai mari, iar perspectiva coboară eticheta celui din dreapta. */
const STAKE_WIDE_PX = 20;
/** Eticheta e în fața ghiveciului: cu cât scena e mai înaltă, cu atât perspectiva o coboară mai mult. */
const STAKE_TALL = 0.18;

export default function LabScene({ pots, focus: requested, onFocus, daylight, microscope, immersive }: {
  pots: LabPot[];
  /** Id-ul ghiveciului încadrat sau "all" pentru comparație */
  focus: string;
  onFocus: (id: string) => void;
  daylight: number;
  /** În laborator: butonul microscopului, cu alegerea zonei */
  microscope?: boolean;
  immersive?: ImmersiveScene;
}) {
  const focus = pots.some((p) => p.id === requested) ? requested : "all";
  const [manual, setManual] = useState(false);
  const [reframes, setReframes] = useState(0);
  const [showHint, setShowHint] = useState(() => !hintSeen());
  const [microOn, setMicroOn] = useState(false);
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
  const [seenView, setSeenView] = useState(immersive?.viewKey);
  if (seenView !== immersive?.viewKey) {
    setSeenView(immersive?.viewKey);
    setCloseUp(null);
    setManual(false);
    setReframes((n) => n + 1);
  }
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
    immersive?.onTapPot?.(id);
    if (immersive?.holdCamera) return;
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
    return { ...p, zones, x: potX(i, pots.length, immersive?.spacing ?? POT_SPACING), tip: shape?.tip, reach: shape?.reach, plantTop, top: Math.max(plantTop, props.top), side: props.halfWidth };
  });

  const withZone = (zone: MicroZone) => laidOut.filter((p) => p.zones.includes(zone)).slice(0, 2);
  const zoneAvailable = (zone: MicroZone) => withZone(zone).length > 0;
  // Dacă zona aleasă nu există încă (frunze) sau nu mai există (cotiledoane), arătăm alta.
  const microZone = zoneAvailable(chosenZone) ? chosenZone : (MICRO_ZONES.find(zoneAvailable) ?? chosenZone);
  const openLook = (potId: string, zone: MicroZone, local: Vector3) => {
    const x = laidOut.find((p) => p.id === potId)?.x ?? 0;
    setLook({ potId, zone, point: local.clone().add(new Vector3(x, 0, 0)) });
    setComparing(false);
    setCloseUp(null);
    setManual(false);
    dismissHint();
  };
  const closeLook = useCallback(() => {
    setLook(null);
    setComparing(false);
    setManual(false);
    setReframes((n) => n + 1);
  }, []);
  const toggleMicro = () => {
    if (microOn) closeLook();
    setMicroOn(!microOn);
  };

  const stakeLines = Math.max(1, immersive?.stakeLines ?? 0, ...pots.map((p) => p.status?.length ?? 0));
  const focused = laidOut.filter((p) => focus === "all" || p.id === focus);
  const top = Math.max(immersive?.headroom ?? 0, ...focused.map((p) => p.top));
  const sideOf = (side: number) => (immersive ? IMMERSIVE_POT_SIDE : side);
  const bottom = immersive ? POT_BOTTOM - 0.02 : FRAME_BOTTOM;
  const minX = Math.min(...focused.map((p) => p.x - sideOf(p.side)));
  const maxX = Math.max(...focused.map((p) => p.x + sideOf(p.side)));
  const regions = focused.length === 1 ? regionFrames(focused[0].plant) : [];
  const region = closeUp && "region" in closeUp ? closeUp.region : null;
  // Partea aleasă poate dispărea dacă timpul e dat înapoi: atunci rămâne cadrul întregului ghiveci.
  const regionView = regions.find((r) => r.region === region)?.view;
  const spot = look?.point ?? (closeUp && "spot" in closeUp ? closeUp.spot : null);
  const aside = immersive?.bubbleAside && focused.length > 1 ? BUBBLE_ASIDE : 0;
  let cx = (minX + maxX) / 2 - aside;
  let cy = (top + bottom) / 2;
  let cz = 0;
  // Cadrul mutat spre stânga se și lărgește, altfel ghiveciul din dreapta iese din el.
  let halfWidth = (maxX - minX) / 2 + (immersive ? 1.5 * aside : Math.max(0.1, top * 0.32));
  let halfHeight = ((top - bottom) / 2) * (immersive ? 1 : 1.12);
  let margin = immersive ? IMMERSIVE_MARGIN : POT_MARGIN;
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
  if (immersive?.near) {
    cy = immersive.near.y;
    halfWidth = halfHeight = immersive.near.half;
    margin = 0;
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
      <SceneCanvas
        camera={{ position: [0.3, 0.3, 1.4], fov: FOV, near: 0.005, far: 20 }}
        style={{ isolation: "isolate" }}
        onPointerMissed={(e) => {
          if (e.type === "click") secondTap(e);
        }}
      >
        <Daylight daylight={daylight} />
        {/* Pe tot ecranul masa vine până sub privitor, altfel pare că plutește */}
        <mesh position={[0, POT_BOTTOM - 0.01, immersive ? 0.85 : -0.015]}>
          <boxGeometry args={immersive ? [2.6, 0.02, 2.3] : [1.4, 0.02, 0.57]} />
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
                {p.instead ?? (
                  <PotPlant
                    plant={p.plant}
                    growth={p.growth}
                    shade={p.place === "dulap" ? CABINET_SHADE : 1}
                    soilTint={p.soilTint}
                    prep={p.prep}
                    microZone={immersive?.spot?.zone ?? microZone}
                    microLabel={immersive?.spot && `${immersive.spot.label} (${p.label})`}
                    onMicroPick={
                      immersive ? immersive.spot?.onPick : microOn && !look ? (zone, point) => openLook(p.id, zone, point) : undefined
                    }
                  />
                )}
              </group>
            </Suspense>
            {immersive?.target?.potIds.includes(p.id) && (
              <Html position={[0, POT_BOTTOM / 2, 0.08]} center zIndexRange={[20, 10]}>
                <button
                  type="button"
                  className="scene-target"
                  aria-label={`${immersive.target.label}: ${p.label}`}
                  onClick={() => immersive.target?.onPick(p.id)}
                >
                  {immersive.target.icon}
                </button>
              </Html>
            )}
            {/* Vecina plantei privite poate ieși pe jumătate din ecran: eticheta ei tăiată doar încurcă */}
            {immersive ? focused.includes(p) && !immersive.near && (
              <Html position={[0, POT_BOTTOM, 0.13]} center className="bean-lab-tag-anchor">
                <div className="scene-stake">
                  <strong>{p.label}</strong>
                  {p.status?.map((line) => <span key={line.text} className={line.tone && `is-${line.tone}`}>{line.text}</span>)}
                </div>
              </Html>
            ) : (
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
            )}
          </group>
        ))}
        {immersive?.extra && <Suspense fallback={null}>{immersive.extra}</Suspense>}
        <LabCameraRig
          frame={frame}
          frameKey={frameKey}
          bounds={bounds}
          floorY={POT_BOTTOM + 0.01}
          insetTop={immersive?.insets.top}
          insetBottom={immersive && immersive.insets.bottom + STAKE_PX + (immersive.bubbleAside ? STAKE_WIDE_PX : 0) + STAKE_LINE_PX * stakeLines}
          tallInset={immersive?.bubbleAside ? STAKE_TALL : 0}
          onTakeOver={takeOver}
        />
      </SceneCanvas>
      {immersive ? (
        (manual || closeUp !== null || focus !== "all") && (
          <button type="button" className="scene-reframe" aria-label="Vezi toate plantele" style={{ top: immersive.insets.top }} onClick={() => pick("all")}>
            <SceneIcon name="all" />
          </button>
        )
      ) : (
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
          {microOn && !look && (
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
        </div>
      )}
      {immersive ? null : microOn && !look ? (
        <p className="lab-scene-hint" aria-live="polite">
          {microZone === chosenZone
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
          onToggleCompare={() => setComparing(!comparing)}
          onClose={closeLook}
        />
      )}
    </div>
  );
}
