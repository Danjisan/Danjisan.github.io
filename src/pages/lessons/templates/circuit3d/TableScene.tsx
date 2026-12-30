import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import SceneCanvas from "../../../../components/media/SceneCanvas";
import type { Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3 } from "three";
import type { CircuitTerminalRef } from "../circuit/types";
import Parts3D from "./Parts3D";
import { FpsMeter, StageLights, Table, WOOD } from "./TableStage";
import Wire3D from "./Wire3D";
import { prefersReducedMotion } from "./calm";
import { TERMINALS, terminalKey } from "./layout";
import { applyView, type Size, type View } from "./view";
import type { WireEnd, WireShape } from "./wires";

/** Inelul din jurul unui capăt: discret când capătul e posibil, mare și verde când firul s-ar prinde de el. */
export function Ring({ at, mode }: { at: Vector3; mode: "open" | "start" | "target" }) {
  const mesh = useRef<Mesh>(null);
  const still = useMemo(prefersReducedMotion, []);
  useFrame(({ clock, invalidate }) => {
    if (!mesh.current) return;
    const wave = still ? 0.5 : 0.5 + 0.5 * Math.sin(clock.elapsedTime * Math.PI * 1.4);
    mesh.current.scale.setScalar(mode === "target" ? 1.55 : mode === "start" ? 1.15 : 0.9 + wave * 0.15);
    (mesh.current.material as MeshBasicMaterial).opacity = mode === "open" ? 0.45 + wave * 0.4 : 1;
    if (mode === "open" && !still) invalidate();
  });
  return (
    <mesh ref={mesh} position={at} rotation={[-Math.PI / 2, 0, 0]} renderOrder={10}>
      <ringGeometry args={[0.24, 0.31, 40]} />
      <meshBasicMaterial color={mode === "target" ? "#2bff88" : "#ffffff"} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** Pune camera după `view` și anunță fiecare cadru, ca elementele HTML lipite de fire să o urmeze. */
export function CameraRig({ view, onFrame, fit, insets }: { view: RefObject<View>; onFrame: () => void } & Pick<Size, "fit" | "insets">) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  // Mărimea vine din cadru, nu din randarea React: după rotirea telefonului se desenează un singur cadru,
  // iar cu mărimea veche scena ar rămâne întinsă.
  useFrame(({ size }) => {
    applyView(camera, view.current, { width: size.width, height: size.height, fit, insets });
    onFrame();
  }, -1);
  return null;
}

export interface SceneWire {
  shape: WireShape;
  current: number;
  held?: WireEnd;
}

export default function TableScene({ camera, view, wires, selectedId, rings, target, start, danger, parts, fps, onFrame }: {
  camera: PerspectiveCamera;
  view: RefObject<View>;
  wires: SceneWire[];
  selectedId: string | null;
  /** Capetele care pot primi firul */
  rings: Set<string>;
  target: CircuitTerminalRef | null;
  start: CircuitTerminalRef | null;
  danger: boolean;
  parts: { switchOn: boolean; ledCurrent: number; ledMax: number; ledBurned: boolean; batteryCurrent: number; ohms: number; resistorCurrent: number };
  fps: RefObject<HTMLElement | null> | null;
  onFrame: () => void;
}) {
  useEffect(() => {
    // Camera e așezată de `applyView`; R3F nu trebuie să-i schimbe proporțiile.
    (camera as PerspectiveCamera & { manual?: boolean }).manual = true;
  }, [camera]);
  const targetKey = target && terminalKey(target);
  const startKey = start && terminalKey(start);

  return (
    <SceneCanvas camera={camera} shadows="percentage" frameloop={fps ? "always" : "demand"}>
      <color attach="background" args={[WOOD]} />
      <CameraRig view={view} onFrame={onFrame} />
      {fps && <FpsMeter output={fps} />}
      <StageLights />
      <Table />
      <Parts3D {...parts} danger={danger} />
      {wires.map(({ shape, current, held }) => (
        <Wire3D key={shape.id} shape={shape} current={current} danger={danger} selected={shape.id === selectedId} held={held} />
      ))}
      {TERMINALS.map((t) => {
        const key = terminalKey(t);
        const mode = key === targetKey ? "target" : key === startKey ? "start" : rings.has(key) ? "open" : null;
        return mode && <Ring key={key} at={t.position} mode={mode} />;
      })}
    </SceneCanvas>
  );
}
