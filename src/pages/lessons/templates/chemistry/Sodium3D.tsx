import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, Color, Quaternion, SRGBColorSpace, type Group, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial } from "three";
import { pick } from "./noise";
import { PIECE_YAW, TONGS_TILT } from "./labLayout";
import { Tongs, poseTongs } from "./LabTools";
import { CONTACT, flameAt, levelOf, pieceAt, smooth, type Setup } from "./sodiumModel";
import { meltingShape } from "./sodiumShape";

/** Bucata de sodiu (cub tăiat care se topește în bilă), cleștele care o ține și hârtia de filtru. */


const SKIN = new Color("#8f8d84");
const FACE = new Color("#b9b7b1");
const spun = new Quaternion();
const LIQUID = new Color("#e4e6ea");

export function Sodium3D({ setup, cut, time, turn }: { setup: Setup; /** Unde a fost tăiată, ca să aibă aceeași formă ca pe hârtie */ cut: number; time: RefObject<number>; /** Cum era întoarsă când a atins apa; lipsește = cum o ține cleștele */ turn?: RefObject<Quaternion> }) {
  const mesh = useRef<Mesh>(null);
  const shape = useMemo(() => meltingShape(cut), [cut]);
  useEffect(() => () => shape.dispose(), [shape]);
  useLayoutEffect(() => mesh.current?.updateMorphTargets(), [shape]);
  useFrame(() => {
    const body = mesh.current;
    if (!body?.morphTargetInfluences) return;
    const { x, y, z, size, molten } = pieceAt(setup, time.current);
    body.visible = size > 0.01;
    body.position.set(x, y, z);
    body.scale.setScalar(Math.max(size, 0.001));
    // Se învârte tot mai încet, pe măsură ce se topește.
    body.rotation.set(0.12, PIECE_YAW + 3 * (1 - Math.exp(-time.current * 0.8)), 0.08);
    if (turn) body.quaternion.copy(spun.setFromEuler(body.rotation).slerp(turn.current, 1 - smooth(CONTACT, CONTACT + 0.7, time.current)));
    body.morphTargetInfluences[0] = molten;
    const glow = flameAt(setup, time.current) > 0 ? 0.35 : 0;
    (body.material as MeshStandardMaterial[]).forEach((skin, i) => {
      skin.color.lerpColors(i ? FACE : SKIN, LIQUID, molten);
      skin.metalness = (i ? 0.95 : 0.45) + (i ? 0 : 0.47) * molten;
      skin.roughness = (i ? 0.48 : 0.72) * (1 - molten) + 0.14 * molten;
      skin.emissiveIntensity = glow;
    });
  });
  return (
    <mesh ref={mesh} geometry={shape} castShadow>
      {[0, 1].map((i) => (
        <meshStandardMaterial key={i} attach={`material-${i}`} emissive="#ff7a1c" envMapIntensity={1.5} />
      ))}
    </mesh>
  );
}

/** Cleștele ține bucata deasupra apei, apoi se deschide și urcă. */
export function Tongs3D({ setup, grip, time }: { setup: Setup; grip: number; time: RefObject<number> }) {
  const group = useRef<Group>(null);
  const start = useMemo(() => pieceAt(setup, 0), [setup]);
  useFrame(() => {
    if (!group.current) return;
    const away = smooth(0.15, 1, time.current);
    group.current.visible = away < 1;
    group.current.rotation.z = TONGS_TILT;
    group.current.position.set(start.x + away * 5, start.y + away * 9, start.z);
    poseTongs(group.current, grip + 0.25 * smooth(0, 0.18, time.current));
  });
  return (
    <Tongs ref={group} />
  );
}

const PAPER_R = 1.9;

function paperTexture(burnt: boolean): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  if (burnt) {
    const spot = ctx.createRadialGradient(128, 128, 6, 128, 128, 96);
    spot.addColorStop(0, "rgba(38,24,16,.95)");
    spot.addColorStop(0.45, "rgba(84,50,26,.75)");
    spot.addColorStop(1, "rgba(150,100,56,0)");
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, 256, 256);
  } else {
    ctx.fillStyle = "#f4f1e8";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = `rgba(120,110,90,${0.03 + pick(i, 1) * 0.06})`;
      ctx.fillRect(pick(i, 2) * 256, pick(i, 3) * 256, 1 + pick(i, 4) * 5, 1);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function FilterPaper({ setup, time }: { setup: Setup; time: RefObject<number> }) {
  const group = useRef<Group>(null);
  const burn = useRef<MeshBasicMaterial>(null);
  const [clean, burnt] = useMemo(() => [paperTexture(false), paperTexture(true)], []);
  useEffect(() => () => {
    clean.dispose();
    burnt.dispose();
  }, [clean, burnt]);
  useFrame(() => {
    const t = time.current;
    if (group.current) group.current.position.y = levelOf(setup.waterMl) + 0.03 + (t > 0.3 ? Math.sin(t * 5) * 0.015 : 0);
    if (burn.current) burn.current.opacity = smooth(1.6, 5, t);
  });
  return (
    <group ref={group} rotation-x={-Math.PI / 2}>
      <mesh renderOrder={5}>
        <circleGeometry args={[PAPER_R, 48]} />
        <meshStandardMaterial map={clean} roughness={1} transparent opacity={0.94} />
      </mesh>
      <mesh position-z={0.01} renderOrder={6}>
        <circleGeometry args={[PAPER_R, 48]} />
        <meshBasicMaterial ref={burn} map={burnt} transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}
