import { useEffect, useMemo } from "react";
import { RoundedBox } from "@react-three/drei";
import { CanvasTexture, CatmullRomCurve3, DoubleSide, SRGBColorSpace, Vector2, Vector3 } from "three";
import type { ToolId } from "../../../../../../content/garden/chapters/types";

/** Instrumentele de laborator, construite din cod. Toate încap într-o sferă de rază ~1,25, cu centrul în origine. */

const SHELL = "#2f2a4a";
const STEEL = "#c9ced8";
const YELLOW = "#ffcb3d";
const RED = "#d2412b";

type At = [number, number, number];

const Steel = () => <meshStandardMaterial color={STEEL} metalness={0.45} roughness={0.3} />;
const Plastic = ({ color = SHELL }: { color?: string }) => <meshStandardMaterial color={color} roughness={0.45} />;
const Glass = () => <meshStandardMaterial color="#dff1ff" transparent opacity={0.32} roughness={0.08} side={DoubleSide} depthWrite={false} />;

/** Ecranul cu o citire, ca să se vadă ce fel de cifre arată */
function Display({ value, unit, at, width }: { value: string; unit: string; at: At; width: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#cfe3c4";
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = "#1d1730";
    ctx.textAlign = "center";
    ctx.font = "bold 64px system-ui, sans-serif";
    ctx.fillText(value, 128, 72, 236);
    ctx.font = "600 34px system-ui, sans-serif";
    ctx.fillText(unit, 128, 112, 236);
    const made = new CanvasTexture(canvas);
    made.colorSpace = SRGBColorSpace;
    made.anisotropy = 4;
    return made;
  }, [value, unit]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={at}>
      <planeGeometry args={[width, width / 2]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

/** Senzorul alb, rotund, prinde lumina din toate părțile */
function Luxmeter() {
  return (
    <group position={[0, -0.1, 0]}>
      <RoundedBox args={[1.05, 1.5, 0.34]} radius={0.12} position={[0, -0.35, 0]}><Plastic /></RoundedBox>
      <Display value="12 000" unit="lux" at={[0, 0, 0.176]} width={0.8} />
      {[-0.28, 0, 0.28].map((x) => (
        <mesh key={x} position={[x, -0.6, 0.17]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.06, 24]} />
          <Plastic color={x === 0 ? YELLOW : "#8c86a8"} />
        </mesh>
      ))}
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.12, 0.16, 0.24, 24]} /><Plastic /></mesh>
      <mesh position={[0, 0.68, 0]}><cylinderGeometry args={[0.46, 0.4, 0.16, 40]} /><Plastic color={YELLOW} /></mesh>
      <mesh position={[0, 0.76, 0]}>
        <sphereGeometry args={[0.38, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#ffffff" emissive="#fff3c4" emissiveIntensity={0.35} roughness={0.5} />
      </mesh>
    </group>
  );
}

/** Două vârfuri de metal, care se înfig în pământ */
function MoistureMeter() {
  return (
    <group position={[0, 0.1, 0]}>
      <RoundedBox args={[1.1, 0.95, 0.36]} radius={0.14} position={[0, 0.55, 0]}><Plastic color="#2f7fb8" /></RoundedBox>
      <Display value="45%" unit="umiditate" at={[0, 0.6, 0.186]} width={0.84} />
      <mesh position={[0, 0.03, 0]}><boxGeometry args={[0.7, 0.14, 0.26]} /><Plastic /></mesh>
      {[-0.2, 0.2].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, -0.5, 0]}><cylinderGeometry args={[0.05, 0.05, 1, 20]} /><Steel /></mesh>
          <mesh position={[0, -1.09, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.05, 0.18, 20]} /><Steel /></mesh>
        </group>
      ))}
    </group>
  );
}

const FLASK = [[0, 0], [0.78, 0], [0.82, 0.08], [0.22, 0.85], [0.22, 1.1], [0.28, 1.14]].map(([x, y]) => new Vector2(x, y));
const LIQUID = [[0, 0.03], [0.74, 0.03], [0.76, 0.09], [0.51, 0.45], [0, 0.45]].map(([x, y]) => new Vector2(x, y));

/** Aparatul stă cu vârful în vasul din iconița lui */
function PhMeter() {
  return (
    <group position={[0, -1.12, 0]}>
      <mesh><latheGeometry args={[LIQUID, 48]} /><meshStandardMaterial color="#4fae6a" transparent opacity={0.8} roughness={0.2} side={DoubleSide} /></mesh>
      <mesh position={[0, 0.72, 0]}><cylinderGeometry args={[0.055, 0.055, 1.1, 20]} /><Steel /></mesh>
      <mesh position={[0, 0.18, 0]}><sphereGeometry args={[0.09, 24, 16]} /><meshStandardMaterial color="#ffffff" roughness={0.15} /></mesh>
      <RoundedBox args={[0.62, 1, 0.3]} radius={0.12} position={[0, 1.78, 0]}><Plastic color={YELLOW} /></RoundedBox>
      <mesh position={[0, 1.24, 0]}><cylinderGeometry args={[0.15, 0.09, 0.14, 24]} /><Plastic /></mesh>
      <Display value="6,5" unit="pH" at={[0, 1.93, 0.156]} width={0.5} />
      <mesh position={[0, 1.55, 0.15]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.08, 0.08, 0.06, 24]} /><Plastic /></mesh>
      <mesh renderOrder={1}><latheGeometry args={[FLASK, 48]} /><Glass /></mesh>
    </group>
  );
}

const TICKS = Array.from({ length: 11 }, (_, i) => i);

/** Lichidul roșu urcă pe scară când e mai cald */
function Thermometer() {
  return (
    <group>
      <RoundedBox args={[0.72, 1.75, 0.1]} radius={0.05} position={[0, 0.3, -0.12]}><Plastic color="#fff7e6" /></RoundedBox>
      {TICKS.map((i) => (
        <mesh key={i} position={[i % 5 ? 0.21 : 0.24, -0.35 + i * 0.13, -0.066]}>
          <boxGeometry args={[i % 5 ? 0.12 : 0.18, 0.018, 0.01]} />
          <Plastic />
        </mesh>
      ))}
      <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.045, 0.045, 1.2, 20]} /><Plastic color={RED} /></mesh>
      <mesh position={[0, -0.72, 0]}><sphereGeometry args={[0.18, 32, 20]} /><Plastic color={RED} /></mesh>
      <mesh position={[0, 0.25, 0]} renderOrder={1}><capsuleGeometry args={[0.1, 1.5, 12, 24]} /><Glass /></mesh>
      <mesh position={[0, -0.72, 0]} renderOrder={1}><sphereGeometry args={[0.23, 32, 20]} /><Glass /></mesh>
      <mesh position={[0, -1.02, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.1, 0.3, 24]} /><Steel /></mesh>
    </group>
  );
}

const ARM = new CatmullRomCurve3([new Vector3(0, -0.85, -0.45), new Vector3(0, -0.3, -0.66), new Vector3(0, 0.3, -0.56), new Vector3(0, 0.6, -0.24), new Vector3(0, 0.62, 0.1)]);

/** Privit din lateral, ca în iconiță */
function Microscope() {
  return (
    <group rotation={[0, Math.PI / 3, 0]} position={[0, 0.02, 0]}>
      <RoundedBox args={[0.95, 0.18, 1.35]} radius={0.08} position={[0, -0.98, -0.02]}><Plastic /></RoundedBox>
      <mesh><tubeGeometry args={[ARM, 40, 0.12, 16]} /><Plastic /></mesh>
      <RoundedBox args={[0.72, 0.08, 0.72]} radius={0.03} position={[0, -0.36, 0.1]}><Plastic color="#4a4470" /></RoundedBox>
      <mesh position={[0, -0.38, -0.36]}><boxGeometry args={[0.18, 0.1, 0.42]} /><Plastic /></mesh>
      <mesh position={[0, -0.31, 0.1]}><boxGeometry args={[0.5, 0.015, 0.18]} /><meshStandardMaterial color="#bfe6c4" roughness={0.1} /></mesh>
      <mesh position={[0, -0.84, 0.1]}><cylinderGeometry args={[0.15, 0.18, 0.12, 32]} /><meshStandardMaterial color="#fff6d0" emissive="#ffe28a" emissiveIntensity={0.8} /></mesh>
      <group position={[0, 0.42, 0.1]}>
        <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.15, 0.15, 0.8, 32]} /><Plastic color="#f4f1ea" /></mesh>
        <mesh position={[0, -0.24, 0]}><cylinderGeometry args={[0.22, 0.17, 0.12, 32]} /><Steel /></mesh>
        <mesh position={[0, -0.42, 0]}><cylinderGeometry args={[0.09, 0.06, 0.28, 24]} /><Steel /></mesh>
        <mesh position={[0, 0.68, 0]}><cylinderGeometry args={[0.17, 0.14, 0.2, 32]} /><Plastic /></mesh>
      </group>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.17, -0.42, -0.6]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.17, 0.17, 0.12, 28]} />
          <Plastic color={YELLOW} />
        </mesh>
      ))}
    </group>
  );
}

const MODELS: Record<ToolId, () => React.ReactNode> = {
  luxmeter: Luxmeter,
  moisture: MoistureMeter,
  ph: PhMeter,
  thermometer: Thermometer,
  microscope: Microscope,
};

export default function ToolModel({ tool }: { tool: ToolId }) {
  const Model = MODELS[tool];
  return <Model />;
}
