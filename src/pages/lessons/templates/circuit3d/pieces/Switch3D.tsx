import { memo, useRef } from "react";
import { RoundedBox } from "@react-three/drei";
import { BackSide, type Group } from "three";
import { useSwitched } from "../calm";
import { TERMINAL_Y } from "../layout";
import type { VariantId } from "./PieceCompare";
import { HANDLE_END, HINGE_Y, JAW, KNIFE_BASE, OPEN_ANGLE, ROCKER_BOX, TILT } from "./switchSpec";

/** Întrerupătorul probei 2. Originea e pe masă, în mijlocul lui; `a` spre elev (z pozitiv), `b` în spate. */

type Triple = [number, number, number];
const COPPER = { color: "#c67f4e", metalness: 0.3, roughness: 0.35 };
const BRASS = { color: "#d9b45a", metalness: 0.3, roughness: 0.35 };
const NICKEL = { color: "#d9dde1", metalness: 0.25, roughness: 0.35 };
const INK = "#1c1f26";

interface Paint {
  color: string;
  metalness?: number;
  roughness?: number;
}

/** O cutie; cu `outline`, are și conturul negru din desen. */
function Box({ size, at, paint, radius = 0, outline = false }: { size: Triple; at: Triple; paint: Paint; radius?: number; outline?: boolean }) {
  const material = <meshStandardMaterial roughness={0.55} {...paint} />;
  const ink = <meshBasicMaterial color={INK} side={BackSide} />;
  const grown = size.map((side) => side + 0.036) as Triple;
  return (
    <group position={at}>
      {radius > 0
        ? <RoundedBox args={size} radius={radius} castShadow receiveShadow>{material}</RoundedBox>
        : <mesh castShadow receiveShadow><boxGeometry args={size} />{material}</mesh>}
      {outline && (radius > 0
        ? <RoundedBox args={grown} radius={radius + 0.018}>{ink}</RoundedBox>
        : <mesh><boxGeometry args={grown} />{ink}</mesh>)}
    </group>
  );
}

/** Piciorul de metal dintre piesă și capătul de pe masă. */
function Leads({ from, reach, width, outline }: { from: number; reach: number; width: number; outline: boolean }) {
  return [-1, 1].map((side) => (
    <Box key={side} size={[width, 0.05, reach - from]} at={[0, TERMINAL_Y, (side * (reach + from)) / 2]} paint={NICKEL} outline={outline} />
  ));
}

/** Urmează starea, odată cu lumina: 0 = închis, 1 = deschis. */
function useLever(on: boolean, turn: (open: number) => number) {
  const lever = useRef<Group>(null);
  useSwitched(on ? 0 : 1, (open) => {
    if (lever.current) lever.current.rotation.x = turn(open * open * (3 - 2 * open));
  });
  return lever;
}

function Knife({ on, reach, drawn }: { on: boolean; reach: number; drawn: boolean }) {
  const lever = useLever(on, (open) => -OPEN_ANGLE * open);
  const { x, y, z } = KNIFE_BASE;
  const blade = drawn ? 0.1 : 0.045;
  const cheek = drawn ? 0.05 : 0.035;
  const bladeEnd = 0.7;
  return (
    <group>
      <Box size={[x, y, z]} at={[0, y / 2, 0]} paint={drawn ? { color: "#e9edf2" } : { color: "#f3efe4", roughness: 0.22 }} radius={0.05} outline={drawn} />
      {!drawn && <Box size={[x * 0.62, 0.05, z * 0.86]} at={[0, y + 0.01, 0]} paint={{ color: "#f3efe4", roughness: 0.22 }} radius={0.024} />}
      <Leads from={JAW} reach={reach} width={drawn ? 0.09 : 0.055} outline={drawn} />
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, side * JAW]}>
          {/* Clema: talpă și doi obraji de cupru, între care intră lamela */}
          <Box size={[blade + cheek * 2 + 0.02, 0.03, 0.13]} at={[0, y + 0.045, 0]} paint={COPPER} />
          {[-1, 1].map((cheekSide) => (
            <Box key={cheekSide} size={[cheek, 0.2, 0.12]} at={[cheekSide * (blade / 2 + cheek / 2 + 0.006), y + 0.13, 0]} paint={COPPER} outline={drawn} />
          ))}
          {!drawn && (
            <mesh position={[0, y + 0.035, side * 0.115]} castShadow>
              <cylinderGeometry args={[0.05, 0.05, 0.05, 16]} />
              <meshStandardMaterial {...BRASS} />
            </mesh>
          )}
        </group>
      ))}
      {/* Axul balamalei */}
      <mesh position={[0, HINGE_Y, -JAW]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, blade + cheek * 2 + 0.05, 12]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
      <group ref={lever} position={[0, HINGE_Y, -JAW]}>
        <Box size={[blade, 0.1, bladeEnd + 0.04]} at={[0, 0, bladeEnd / 2 - 0.02]} paint={drawn ? { color: "#e08a45" } : COPPER} outline={drawn} />
        <Box
          size={[drawn ? 0.2 : 0.14, drawn ? 0.17 : 0.14, HANDLE_END - bladeEnd]}
          at={[0, 0, (HANDLE_END + bladeEnd) / 2]}
          paint={drawn ? { color: "#2f6fde" } : { color: "#1d1e22", roughness: 0.3 }}
          radius={0.035}
          outline={drawn}
        />
      </group>
    </group>
  );
}

function Rocker({ on, reach }: { on: boolean; reach: number }) {
  // Închis = apăsat în față (I); deschis = apăsat în spate (O).
  const lever = useLever(on, (open) => TILT - 2 * TILT * open);
  const { x, y, z } = ROCKER_BOX;
  const pivot = y - 0.05;
  const plate = z * 0.36;
  const plateY = -0.12;
  // Unde ajunge capătul plăcii când e apăsat: acolo stă contactul.
  const touch = pivot + plateY * Math.cos(TILT) - plate * Math.sin(TILT);
  return (
    <group>
      <Leads from={z / 2 - 0.04} reach={reach} width={0.07} outline={false} />
      {/* Contactul din față, legat la `a` */}
      <Box size={[0.13, touch - 0.03, 0.06]} at={[0, (touch - 0.03) / 2 + 0.01, plate - 0.02]} paint={BRASS} />
      <Box size={[0.07, 0.04, z / 2 - plate + 0.04]} at={[0, TERMINAL_Y, (z / 2 + plate) / 2 - 0.02]} paint={BRASS} />
      {/* Stâlpul din mijloc, pe care se leagănă placa, legat la `b` */}
      <Box size={[0.13, pivot + plateY - 0.03, 0.05]} at={[0, (pivot + plateY - 0.03) / 2 + 0.01, 0]} paint={BRASS} />
      <Box size={[0.07, 0.03, z / 2]} at={[0, 0.05, -z / 4]} paint={BRASS} />
      <Box size={[0.07, TERMINAL_Y - 0.03, 0.03]} at={[0, TERMINAL_Y / 2 + 0.02, -z / 2 + 0.05]} paint={BRASS} />
      <group ref={lever} position={[0, pivot, 0]}>
        <Box size={[0.15, 0.028, plate * 2]} at={[0, plateY, 0]} paint={COPPER} />
        <Box size={[0.05, 0.1, 0.05]} at={[0, plateY + 0.06, 0]} paint={{ color: "#8d1b20" }} />
        <mesh position={[0, 0.055, 0]} castShadow renderOrder={2}>
          <boxGeometry args={[x * 0.72, 0.11, z * 0.82]} />
          <meshStandardMaterial color="#e0252d" roughness={0.2} transparent opacity={0.55} depthWrite={false} />
        </mesh>
        {/* I = închis, O = deschis, ca pe cele adevărate */}
        <mesh position={[0, 0.113, z * 0.24]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
          <planeGeometry args={[0.03, 0.14]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0.113, -z * 0.24]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
          <ringGeometry args={[0.042, 0.068, 24]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
      <mesh position={[0, y / 2, 0]} castShadow renderOrder={4}>
        <boxGeometry args={[x, y, z]} />
        <meshStandardMaterial color="#cfe0ea" roughness={0.12} transparent opacity={0.24} depthWrite={false} />
      </mesh>
      {/* Rama de sus */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box size={[0.05, 0.05, z + 0.06]} at={[side * (x / 2 + 0.005), y, 0]} paint={{ color: "#23262d", roughness: 0.4 }} />
          <Box size={[x + 0.06, 0.05, 0.05]} at={[0, y, side * (z / 2 + 0.005)]} paint={{ color: "#23262d", roughness: 0.4 }} />
        </group>
      ))}
    </group>
  );
}

export default memo(function Switch3D({ variant, on, reach }: {
  variant: VariantId;
  on: boolean;
  /** De la mijloc până la capătul piciorului */
  reach: number;
}) {
  return variant === "B" ? <Rocker on={on} reach={reach} /> : <Knife on={on} reach={reach} drawn={variant === "C"} />;
});
