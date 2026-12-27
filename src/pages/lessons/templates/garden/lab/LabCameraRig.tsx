import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import {
  MOUSE,
  MathUtils,
  Raycaster,
  Spherical,
  TOUCH,
  Vector2,
  Vector3,
  type Box3,
  type PerspectiveCamera,
} from "three";
import {
  MAX_DISTANCE,
  MIN_DISTANCE,
  TAP_SLOP_PX,
  firstOpaque,
  freeArea,
  isSpecimen,
  keepTargetInside,
  zoomPan,
  type CameraFrame,
  type ScreenPoint,
} from "./labCamera";

/** Direcția din care privește camera când se încadrează singură (puțin de sus și din dreapta). */
const VIEW_DIR = new Vector3(0.22, 0.18, 1);
const MAX_POLAR = Math.PI * 0.62;
/** Rotița mai veche de atât sau cursorul mutat: căutăm din nou ce e sub cursor. */
const WHEEL_PAUSE_MS = 200;

interface ControlsLike {
  target: Vector3;
  maxPolarAngle: number;
  update: () => void;
}

interface Goal {
  theta: number;
  phi: number;
  maxDistance: number;
}

/**
 * Camera laboratorului. Se duce lin la cadrul cerut și îl urmează cât crește planta; după prima mișcare
 * făcută de elev rămâne unde a lăsat-o, până la următorul `frameKey`.
 * OrbitControls face rotirea și deplasarea cu mouse-ul; rotița și gestul cu două degete sunt aici,
 * ca apropierea să meargă spre cursor / locul ciupit și să se oprească în fața obiectului de acolo.
 */
/** Până la înălțimea asta (px), `insetBottom` ajunge singur */
const TALL_PX = 640;

export default function LabCameraRig({ frame, frameKey, bounds, floorY, insetTop = 0, insetBottom = 0, tallInset = 0, onTakeOver }: {
  frame: CameraFrame;
  frameKey: string;
  /** Unde poate ajunge ținta (centrul imaginii) */
  bounds: Box3;
  /** Camera nu coboară sub masă */
  floorY: number;
  /** Cât acoperă interfața sus și jos (px); cadrul încape între ele */
  insetTop?: number;
  insetBottom?: number;
  /** Cât mai crește `insetBottom` la fiecare pixel de înălțime peste `TALL_PX` */
  tallInset?: number;
  onTakeOver: () => void;
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const scene = useThree((s) => s.scene);
  const size = useThree((s) => s.size);
  const canvas = useThree((s) => s.gl.domElement);
  const surface = useThree((s) => s.events.connected as HTMLElement | undefined) ?? canvas;
  const controls = useThree((s) => s.controls) as unknown as ControlsLike | null;
  const animating = useRef(true);
  const userTookOver = useRef(false);
  const goal = useRef<Goal | null>(null);
  /** Apropierea cerută de rotiță și neaplicată încă (logaritm), cu locul cursorului */
  const wheel = useRef({ pending: 0, at: { x: 0, y: 0 } as ScreenPoint });
  const boundsRef = useRef(bounds);
  const { free, shift } = freeArea(size.height, { top: insetTop, bottom: insetBottom + tallInset * Math.max(0, size.height - TALL_PX) });
  /** Cu cât e mutat centrul imaginii, în coordonate normalizate */
  const centerY = useRef(0);

  useEffect(() => {
    boundsRef.current = bounds;
  }, [bounds]);

  useEffect(() => {
    userTookOver.current = false;
    goal.current = null;
    wheel.current.pending = 0;
  }, [frameKey]);

  useEffect(() => {
    if (!userTookOver.current) animating.current = true;
  }, [frameKey, frame, free]);

  useEffect(() => {
    centerY.current = (2 * shift) / Math.max(1, size.height);
    if (shift === 0) camera.clearViewOffset();
    else camera.setViewOffset(size.width, size.height, 0, shift, size.width, size.height);
  }, [camera, shift, size]);

  useEffect(() => {
    if (!controls) return;
    const raycaster = new Raycaster();
    const touches = new Map<number, Vector2>();
    let pressed: { id: number; x: number; y: number } | null = null;
    let lastWheel = { time: -Infinity, x: 0, y: 0 };

    const takeOver = () => {
      animating.current = false;
      if (userTookOver.current) return;
      userTookOver.current = true;
      onTakeOver();
    };
    const toScreen = (x: number, y: number): ScreenPoint => {
      const rect = canvas.getBoundingClientRect();
      return { x: ((x - rect.left) / rect.width) * 2 - 1, y: 1 - ((y - rect.top) / rect.height) * 2 };
    };
    /**
     * Aduce ținta, pe axa privirii, la adâncimea obiectului de sub punct; imaginea nu se schimbă.
     * Fereastra sau dulapul din spatele plantei nu contează, altfel camera ar trece prin plantă spre ele.
     */
    const anchorDepth = (at: ScreenPoint) => {
      camera.updateMatrixWorld();
      raycaster.setFromCamera(new Vector2(at.x, at.y), camera);
      const hit = firstOpaque(raycaster.intersectObjects(scene.children, true));
      if (!hit) return;
      const forward = camera.getWorldDirection(new Vector3());
      const depth = hit.point.sub(camera.position).dot(forward);
      if (!isSpecimen(hit.object) && depth > camera.position.distanceTo(controls.target)) return;
      const next = camera.position.clone().addScaledVector(forward, Math.max(MIN_DISTANCE, depth));
      if (boundsRef.current.containsPoint(next)) controls.target.copy(next);
    };
    /** `zoomPan` socotește de la centrul imaginii, care poate fi mutat în sus */
    const centered = (p: ScreenPoint): ScreenPoint => ({ x: p.x, y: p.y - centerY.current });
    const pinch = () => {
      const [a, b] = [...touches.values()];
      return { mid: toScreen((a.x + b.x) / 2, (a.y + b.y) / 2), spread: Math.max(1, a.distanceTo(b)) };
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "touch") {
        touches.set(e.pointerId, new Vector2(e.clientX, e.clientY));
        if (touches.size === 2) {
          takeOver();
          anchorDepth(pinch().mid);
        }
      }
      pressed = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      const touch = touches.get(e.pointerId);
      if (touch && touches.size === 2) {
        const before = pinch();
        touch.set(e.clientX, e.clientY);
        const after = pinch();
        zoomPan(camera, controls.target, centered(before.mid), centered(after.mid), before.spread / after.spread);
        return;
      }
      touch?.set(e.clientX, e.clientY);
      if (pressed?.id === e.pointerId && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > TAP_SLOP_PX) {
        takeOver();
      }
    };
    const onUp = (e: PointerEvent) => {
      touches.delete(e.pointerId);
      if (pressed?.id === e.pointerId) pressed = null;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      takeOver();
      const at = toScreen(e.clientX, e.clientY);
      const moved = Math.hypot(e.clientX - lastWheel.x, e.clientY - lastWheel.y) > TAP_SLOP_PX;
      if (e.deltaY < 0 && (moved || e.timeStamp - lastWheel.time > WHEEL_PAUSE_MS)) anchorDepth(at);
      lastWheel = { time: e.timeStamp, x: e.clientX, y: e.clientY };
      // Rotița dă ~100 pe pas (sau linii, în Firefox); ciupirea pe touchpad vine cu ctrlKey și valori mici.
      const step = e.deltaY * (e.deltaMode === 1 ? 33 : 1) * (e.ctrlKey ? 0.01 : 0.0014);
      wheel.current.pending += MathUtils.clamp(step, -0.3, 0.3);
      wheel.current.at = at;
    };

    surface.addEventListener("pointerdown", onDown);
    surface.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      surface.removeEventListener("pointerdown", onDown);
      surface.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [controls, camera, scene, canvas, surface, onTakeOver]);

  useFrame((_, dt) => {
    if (!controls) return;
    const { target } = controls;

    if (animating.current) {
      const now = new Spherical().setFromVector3(camera.position.clone().sub(target));
      if (!goal.current) {
        const auto = new Spherical().setFromVector3(VIEW_DIR);
        goal.current = frame.keepAngle
          ? { theta: now.theta, phi: now.phi, maxDistance: now.radius }
          : { theta: auto.theta, phi: auto.phi, maxDistance: MAX_DISTANCE };
      }
      const { theta, phi, maxDistance } = goal.current;
      const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
      const aspect = size.width / Math.max(1, size.height);
      const fit = Math.max(frame.halfHeight / (tan * free), frame.halfWidth / (tan * aspect)) + frame.margin;
      const distance = MathUtils.clamp(fit, MIN_DISTANCE, maxDistance);
      const k = 1 - Math.exp(-dt * 5);
      // Pe arc în jurul țintei, nu în linie dreaptă, ca să nu treacă prin plantă când vine din spate.
      const turn = MathUtils.euclideanModulo(theta - now.theta + Math.PI, Math.PI * 2) - Math.PI;
      const dPhi = phi - now.phi;
      target.lerp(frame.center, k);
      now.theta += turn * k;
      now.phi += dPhi * k;
      now.radius *= Math.pow(distance / now.radius, k);
      camera.position.setFromSpherical(now).add(target);
      controls.update();
      const settled =
        target.distanceTo(frame.center) < 0.0005 &&
        Math.abs(now.radius / distance - 1) < 0.003 &&
        Math.abs(turn) < 0.005 &&
        Math.abs(dPhi) < 0.005;
      if (settled) animating.current = false;
    } else {
      const { pending, at } = wheel.current;
      if (pending !== 0) {
        const step = Math.abs(pending) < 0.002 ? pending : pending * (1 - Math.exp(-dt * 18));
        wheel.current.pending -= step;
        const from = { x: at.x, y: at.y - centerY.current };
        zoomPan(camera, target, from, from, Math.exp(step));
      }
      keepTargetInside(camera, target, bounds);
    }

    const distance = camera.position.distanceTo(target);
    const lowest = Math.acos(MathUtils.clamp((floorY - target.y) / Math.max(distance, MIN_DISTANCE), -1, 0));
    controls.maxPolarAngle = Math.min(MAX_POLAR, lowest);
  });

  return (
    <OrbitControls
      makeDefault
      enableZoom={false}
      minDistance={MIN_DISTANCE}
      maxDistance={MAX_DISTANCE}
      mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.PAN, RIGHT: MOUSE.PAN }}
      touches={{ ONE: TOUCH.ROTATE }}
    />
  );
}
