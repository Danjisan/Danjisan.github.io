import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { invalidate, useFrame, useThree } from "@react-three/fiber";
import SceneCanvas from "../../../../../components/media/SceneCanvas";
import { MathUtils, PerspectiveCamera, Quaternion, Vector3, type Group } from "three";
import { FpsMeter, StageLights, Table, WOOD } from "../TableStage";
import { START_VIEW, applyView, toScreen, type ScreenPoint, type Size, type View } from "../view";
import { usePieceGestures } from "./usePieceGestures";
import "../circuit3d.css";

/**
 * Proba 2 pentru „Primul circuit” în 3D: variantele unei piese, alături pe masă sau una în mână.
 * Doar pentru dezvoltare (vezi ruta din App.tsx); nu ajunge în build-ul public.
 */

export type VariantId = "A" | "B" | "C";
const IDS: VariantId[] = ["A", "B", "C"];

/** Etichetă lipită de piesa din mână; `at` e în coordonatele piesei, cu centrul de rotire în origine */
export interface HandTag {
  id: string;
  label: string;
  look?: "plus" | "text";
  at: Vector3;
}

export interface PieceSpec {
  title: string;
  info: Record<VariantId, { name: string; text: string }>;
  /** Locul fiecărei variante pe masă și, față de el, locul butonului cu numele ei */
  places: Record<VariantId, Vector3>;
  tagOffset: Vector3;
  /** Pe telefonul culcat, dacă trebuie alt loc */
  landscapeTagOffset?: Vector3;
  /** Mijlocul corpului, față de loc, și raza de atingere (px) */
  bodyCenter: Vector3;
  pickRadius: number;
  landscapeZoom: number;
  /** Cât loc ocupă piesa în mână (unități) și cum e întoarsă la început */
  hand: { width: number; height: number; start: () => Quaternion };
}

const HAND = new Vector3(0, 2.4, 0);
const HAND_ELEVATION = MathUtils.degToRad(20);
const HAND_INSETS = { top: 150, bottom: 190 };

function applyHandView(camera: PerspectiveCamera, zoom: number, size: Size, hand: PieceSpec["hand"]) {
  camera.fov = 32;
  camera.aspect = size.width / size.height;
  camera.near = 0.1;
  camera.far = 120;
  const free = Math.max(160, size.height - HAND_INSETS.top - HAND_INSETS.bottom);
  const pxPerUnit = Math.min(free / hand.height, (size.width - 32) / hand.width);
  const focal = size.height / 2 / Math.tan(MathUtils.degToRad(16));
  camera.setViewOffset(size.width, size.height, 0, -(HAND_INSETS.top - HAND_INSETS.bottom) / 2, size.width, size.height);
  camera.position
    .set(0, Math.sin(HAND_ELEVATION), Math.cos(HAND_ELEVATION))
    .multiplyScalar((focal / pxPerUnit) * zoom)
    .add(HAND);
  camera.lookAt(HAND);
  camera.updateMatrixWorld();
}

function Rig({ spec, held, moved, view, handZoom, turn, hand, onFrame }: {
  spec: PieceSpec;
  held: boolean;
  /** Camera de deasupra mesei a fost mișcată cu degetul */
  moved: boolean;
  view: RefObject<View>;
  handZoom: RefObject<number>;
  turn: RefObject<Quaternion>;
  hand: RefObject<Group | null>;
  onFrame: () => void;
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  // Mărimea din cadru, nu din randarea React (vezi CameraRig din TableScene).
  useFrame(({ size }) => {
    // Pe telefonul culcat piesele au loc să stea mai aproape. În picioare, vederea e cea din proba 1.
    if (!moved) view.current = size.width > size.height ? { ...START_VIEW, zoom: spec.landscapeZoom } : START_VIEW;
    if (held) applyHandView(camera, handZoom.current, size, spec.hand);
    else applyView(camera, view.current, size);
    hand.current?.quaternion.copy(turn.current);
    onFrame();
  }, -1);
  return null;
}

export default function PieceCompare({ spec, status, handStatus, renderTable, renderHand, handTags, handExtra, children }: {
  spec: PieceSpec;
  status: ReactNode;
  /** Textul când ții piesa în mână; lipsește = descrierea variantei */
  handStatus?: ReactNode;
  renderTable: (id: VariantId) => ReactNode;
  /** Piesa cu centrul de rotire în origine */
  renderHand: (id: VariantId) => ReactNode;
  handTags: (id: VariantId) => HandTag[];
  handExtra?: ReactNode;
  /** Butoanele de jos, comune tuturor variantelor */
  children: ReactNode;
}) {
  const [held, setHeld] = useState<VariantId | null>(null);
  const [tableMoved, setTableMoved] = useState(false);
  const [handMoved, setHandMoved] = useState(false);
  const turned = held ? handMoved : tableMoved;

  const surface = useRef<HTMLDivElement>(null);
  const fpsOutput = useRef<HTMLParagraphElement>(null);
  const hand = useRef<Group>(null);
  const tags = useRef(new Map<string, HTMLElement>());
  const view = useRef<View>(START_VIEW);
  const turn = useRef(spec.hand.start());
  const handZoom = useRef(1);
  const [camera] = useState(() => Object.assign(new PerspectiveCamera(), { manual: true }));
  const [showFps] = useState(() => new URLSearchParams(window.location.search).has("fps"));

  const resetHand = () => {
    turn.current = spec.hand.start();
    handZoom.current = 1;
    setHandMoved(false);
  };
  const hold = (id: VariantId | null) => {
    if (!held && id) resetHand();
    setHeld(id);
  };
  const straighten = () => {
    if (held) resetHand();
    else setTableMoved(false);
    invalidate();
  };

  usePieceGestures({
    surface,
    camera,
    view,
    held: held !== null,
    turn,
    handZoom,
    onTurned: useCallback(() => (held ? setHandMoved(true) : setTableMoved(true)), [held]),
    onTap: (at: ScreenPoint) => {
      if (held || !surface.current) return;
      const size = { width: surface.current.clientWidth, height: surface.current.clientHeight };
      const away = (id: VariantId) => {
        const p = toScreen(spec.places[id].clone().add(spec.bodyCenter), camera, size);
        return Math.hypot(p.x - at.x, p.y - at.y);
      };
      const near = [...IDS].sort((a, b) => away(a) - away(b))[0];
      if (away(near) < spec.pickRadius) hold(near);
    },
  });

  const shownTags = held ? handTags(held) : [];
  /** Etichetele HTML urmează piesele. */
  const placeTags = () => {
    const host = surface.current;
    if (!host) return;
    const size = { width: host.clientWidth, height: host.clientHeight };
    const put = (id: string, point: Vector3) => {
      const element = tags.current.get(id);
      if (!element) return;
      const at = toScreen(point, camera, size);
      element.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
    };
    if (held) for (const { id, at } of shownTags) put(id, at.clone().applyQuaternion(turn.current).add(HAND));
    else {
      const offset = (size.width > size.height && spec.landscapeTagOffset) || spec.tagOffset;
      for (const id of IDS) put(id, spec.places[id].clone().add(offset));
    }
  };
  const tagRef = (id: string) => (element: HTMLElement | null) => {
    if (element) tags.current.set(id, element);
    else tags.current.delete(id);
  };

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  return createPortal(
    <main className="c3d">
      <h1 className="c3d-hidden">{spec.title}</h1>
      <div ref={surface} className="c3d-surface">
        <SceneCanvas camera={camera} shadows="percentage" frameloop={showFps ? "always" : "demand"}>
          <color attach="background" args={[WOOD]} />
          <Rig spec={spec} held={held !== null} moved={tableMoved} view={view} handZoom={handZoom} turn={turn} hand={hand} onFrame={placeTags} />
          {showFps && <FpsMeter output={fpsOutput} />}
          <StageLights />
          <Table />
          {held ? (
            <group ref={hand} position={HAND}>
              <group key={held}>{renderHand(held)}</group>
            </group>
          ) : (
            IDS.map((id) => <group key={id} position={spec.places[id]}>{renderTable(id)}</group>)
          )}
        </SceneCanvas>
      </div>

      <p className="c3d-status" role="status">
        {held ? (handStatus ?? <><strong>{held}, {spec.info[held].name.toLowerCase()}.</strong> {spec.info[held].text}</>) : status}
      </p>
      {showFps && <p ref={fpsOutput} className="c3d-fps c3d-fps--high" />}

      {held
        ? shownTags.map(({ id, label, look }) => (
            <span key={id} ref={tagRef(id)} className={`c3d-tag${look ? ` c3d-tag--${look}` : ""}`}>{label}</span>
          ))
        : IDS.map((id) => (
            <button key={id} ref={tagRef(id)} type="button" className="c3d-pick" onClick={() => hold(id)}>
              <strong>{id}</strong> <span>{spec.info[id].name}</span>
            </button>
          ))}

      <div className="c3d-panel">
        <div className="c3d-row">
          {held && (
            <>
              <div className="c3d-chips" role="group" aria-label="Varianta">
                {IDS.map((id) => (
                  <button key={id} type="button" aria-pressed={id === held} onClick={() => hold(id)}>{id}</button>
                ))}
              </div>
              {handExtra}
              <button type="button" onClick={() => hold(null)}>Pe masă</button>
            </>
          )}
          {turned && <button type="button" onClick={straighten}>Îndreaptă</button>}
        </div>
        {children}
      </div>
    </main>,
    document.body,
  );
}
