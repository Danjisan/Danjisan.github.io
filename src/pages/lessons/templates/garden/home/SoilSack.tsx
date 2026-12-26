import { useMemo } from "react";
import { DoubleSide, LatheGeometry, Vector2 } from "three";
import { POT_BOTTOM, mix } from "../lab/labModels";
import { PhMeter } from "./handModels";

/** Sacul de iută, din profil: fund, burtă, gură răsfrântă. */
const PROFILE = [[0, 0], [0.046, 0], [0.056, 0.012], [0.06, 0.045], [0.056, 0.08], [0.051, 0.1], [0.055, 0.108], [0.06, 0.104], [0.059, 0.092]];
const SOIL_TOP = 0.094;

/** Un sac deschis cu pământ; `metered` = pH-metrul e înfipt în el. */
export default function SoilSack({ soil, chosen, metered }: { soil: string; chosen: boolean; metered: boolean }) {
  const sack = useMemo(() => new LatheGeometry(PROFILE.map(([r, y]) => new Vector2(r, y)), 36), []);
  const cloth = chosen ? "#e8bf62" : "#c7a878";
  return (
    <group position={[0, POT_BOTTOM, 0]}>
      <mesh geometry={sack}>
        <meshStandardMaterial color={cloth} roughness={0.95} side={DoubleSide} />
      </mesh>
      <mesh position={[0, SOIL_TOP, 0]} scale={[0.052, 0.022, 0.052]}>
        <icosahedronGeometry args={[1, 3]} />
        <meshStandardMaterial color={soil} roughness={1} flatShading />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => {
        const a = 2.4 * i;
        const r = 0.012 + 0.0033 * i;
        return (
          <mesh key={i} position={[r * Math.cos(a), SOIL_TOP + 0.022 * Math.sqrt(1 - (r / 0.052) ** 2), r * Math.sin(a)]} scale={0.003 + 0.0012 * (i % 3)}>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={mix(soil, i % 2 ? "#ffffff" : "#000000", 0.22)} roughness={1} flatShading />
          </mesh>
        );
      })}
      {metered && (
        <group position={[0.012, SOIL_TOP + 0.03, 0.02]}>
          <PhMeter />
        </group>
      )}
    </group>
  );
}
