import { useEffect, useMemo, useRef } from "react";
import { RoundedBox } from "@react-three/drei";
import { CanvasTexture, MathUtils, SRGBColorSpace, Vector3, type Group, type MeshStandardMaterial, type PointLight } from "three";
import { seeded } from "../camp/night";
import { useSwitched } from "../calm";

/** Lampa de veghe a Anei. Stă pe y = 0, cu întrerupătorul și butonul rotativ în față. */

const WARM = "#ffb95a";
/** Lumina care ajunge pe pânză, mai puțin galbenă decât abajurul */
const LIGHT = "#ffd2a0";
const BASE = { width: 1.9, height: 0.42, depth: 1.2 };
const FACE = BASE.depth / 2;
/** Butonul rotativ merge între aceste unghiuri, ca la un aparat adevărat */
const KNOB_TURN = MathUtils.degToRad(135);
/** Mijlocul întrerupătorului și al butonului rotativ, pe fața lămpii */
export const ROCKER_AT = new Vector3(-0.52, BASE.height / 2, FACE);
export const KNOB_AT = new Vector3(0.56, BASE.height / 2, FACE + 0.1);

/** Cât luminează, după cât e dat butonul rotativ */
export const lampLevel = (lit: boolean, amount: number) => (lit ? 0.12 + 0.88 * amount : 0);

/** Pete rotunde, ca mările de pe Lună */
function moonTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff6e2";
  ctx.fillRect(0, 0, 1024, 512);
  const random = seeded(23);
  for (let i = 0; i < 70; i++) {
    const x = random() * 1024;
    const y = 60 + random() * 392;
    const r = 8 + random() ** 3 * 74;
    // Cusătura din spate: pata trece dintr-o margine în cealaltă
    for (const shift of [-1024, 0, 1024]) {
      const spot = ctx.createRadialGradient(x + shift, y, r * 0.2, x + shift, y, r);
      spot.addColorStop(0, "rgba(176,146,104,.42)");
      spot.addColorStop(0.8, "rgba(186,156,112,.3)");
      spot.addColorStop(1, "rgba(186,156,112,0)");
      ctx.fillStyle = spot;
      ctx.fillRect(x + shift - r, y - r, r * 2, r * 2);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function MoonShade({ level }: { level: number }) {
  const shade = useRef<MeshStandardMaterial>(null);
  const light = useRef<PointLight>(null);
  useSwitched(level, (value) => {
    if (shade.current) shade.current.emissiveIntensity = 1.25 * value;
    if (light.current) light.current.intensity = 14 * value * value;
  });
  const skin = useMemo(moonTexture, []);
  useEffect(() => () => skin.dispose(), [skin]);
  return (
    <>
      <mesh position={[0, BASE.height + 0.08, 0]} castShadow>
        <cylinderGeometry args={[0.36, 0.46, 0.18, 32]} />
        <meshStandardMaterial color="#a8744a" roughness={0.6} />
      </mesh>
      <mesh position={[0, BASE.height + 0.98, 0]} rotation={[0.2, 0.6, 0]}>
        <sphereGeometry args={[0.88, 48, 32]} />
        <meshStandardMaterial ref={shade} map={skin} emissive={WARM} emissiveMap={skin} roughness={0.85} />
      </mesh>
      <pointLight ref={light} position={[0, BASE.height + 1, 0]} color={LIGHT} distance={16} decay={1.3} />
    </>
  );
}

export default function Lamp3D({ on, lit, amount }: {
  /** Întrerupătorul de pe lampă */
  on: boolean;
  /** Lampa chiar luminează; la lampa stricată, orice ar arăta întrerupătorul */
  lit: boolean;
  /** Cât e dat butonul rotativ, 0…1 */
  amount: number;
}) {
  const rocker = useRef<Group>(null);
  useSwitched(on ? 1 : 0, (value) => {
    if (rocker.current) rocker.current.rotation.y = MathUtils.lerp(0.2, -0.2, value);
  });
  return (
    <group>
      <RoundedBox args={[BASE.width, BASE.height, BASE.depth]} radius={0.12} smoothness={4} position={[0, BASE.height / 2, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#efe4d2" roughness={0.55} />
      </RoundedBox>
      <MoonShade level={lampLevel(lit, amount)} />

      <group position={ROCKER_AT}>
        <mesh><boxGeometry args={[0.54, 0.27, 0.03]} /><meshStandardMaterial color="#2a2d35" roughness={0.6} /></mesh>
        <group ref={rocker} position={[0, 0, 0.01]}>
          <RoundedBox args={[0.44, 0.19, 0.1]} radius={0.025}><meshStandardMaterial color="#e2662c" roughness={0.5} /></RoundedBox>
          <mesh position={[0.12, 0, 0.052]}><boxGeometry args={[0.016, 0.09, 0.004]} /><meshBasicMaterial color="#fff" /></mesh>
          <mesh position={[-0.12, 0, 0.052]}><ringGeometry args={[0.03, 0.045, 20]} /><meshBasicMaterial color="#fff" /></mesh>
        </group>
      </group>

      <group position={[KNOB_AT.x, KNOB_AT.y, FACE]} rotation={[0, 0, MathUtils.lerp(KNOB_TURN, -KNOB_TURN, amount)]}>
        <mesh position={[0, 0, 0.07]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.19, 0.14, 24]} />
          <meshStandardMaterial color="#2a2d35" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.085, 0.143]}><boxGeometry args={[0.028, 0.1, 0.006]} /><meshBasicMaterial color="#fff" /></mesh>
      </group>
    </group>
  );
}
