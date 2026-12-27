import { useMemo, useRef } from "react";
import { CatmullRomCurve3, MathUtils, Mesh, Vector3, type Group, type Material } from "three";
import { useCalm } from "../calm";
import { SIDE_REACH, TERMINAL_Y } from "../layout";
import { Electrons } from "../Wire3D";

/**
 * Potențiometrul: butonul rotund și, sub capac, potcoava de carbon pe care alunecă cursorul.
 * Originea e pe masă; `a` e spre elev (z pozitiv), cursorul iese spre fundul mesei.
 */

const METAL = { color: "#d9dde1", metalness: 0.3, roughness: 0.35 };
/** Cursorul merge între aceste unghiuri, măsurate de la fundul mesei, în sensul acelor de ceasornic */
const TURN = MathUtils.degToRad(135);
const TRACK_END = MathUtils.degToRad(142);
const TRACK = { inner: 0.29, outer: 0.44, middle: 0.365, y: 0.125 };

export const knobAngle = (amount: number) => MathUtils.lerp(-TURN, TURN, amount);
const polar = (angle: number, radius: number, y: number) => new Vector3(Math.sin(angle) * radius, y, -Math.cos(angle) * radius);

/** O bucată din potcoavă, între două unghiuri */
function Arc({ from, to, y, color }: { from: number; to: number; y: number; color: string }) {
  return (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[TRACK.inner, TRACK.outer, 48, 1, Math.PI / 2 - to, Math.max(0.001, to - from)]} />
      <meshStandardMaterial color={color} roughness={0.75} />
    </mesh>
  );
}

function Strip({ from, to, width = 0.08, height = 0.03 }: { from: Vector3; to: Vector3; width?: number; height?: number }) {
  const along = to.clone().sub(from);
  return (
    <mesh position={from.clone().addScaledVector(along, 0.5)} rotation={[0, Math.atan2(along.x, along.z), 0]} castShadow>
      <boxGeometry args={[width, height, Math.hypot(along.x, along.z)]} />
      <meshStandardMaterial {...METAL} />
    </mesh>
  );
}

/** Butonul rotund, cu linia lui albă; același pe masă și pe lanternă. Baza lui e la y = 0. */
export function Knob({ amount, radius = 0.3, burned = false }: { amount: number; radius?: number; burned?: boolean }) {
  return (
    <group rotation={[0, -knobAngle(amount), 0]}>
      <mesh position={[0, 0.12, 0]} castShadow><cylinderGeometry args={[radius * 0.9, radius, 0.24, 14]} /><meshStandardMaterial color={burned ? "#6a4636" : "#e2662c"} roughness={0.55} flatShading /></mesh>
      <mesh position={[0, 0.245, 0]}><cylinderGeometry args={[radius * 0.74, radius * 0.74, 0.02, 32]} /><meshStandardMaterial color={burned ? "#74503f" : "#f07a3e"} roughness={0.5} /></mesh>
      <mesh position={[0, 0.258, -radius * 0.44]}><boxGeometry args={[0.045, 0.01, radius * 0.6]} /><meshBasicMaterial color="#fff" /></mesh>
    </group>
  );
}

export default function Potentiometer3D({ amount, open, current, burned = false }: {
  /** Cât e dat butonul, 0…1; la 1, drumul prin carbon e cel mai scurt */
  amount: number;
  /** Ars: capacul și butonul sunt înnegrite */
  burned?: boolean;
  /** Fără capac și buton */
  open: boolean;
  /** Curentul de la `a` spre cursor */
  current: number;
}) {
  const lid = useRef<Group>(null);
  useCalm(open ? 1 : 0, (value) => {
    if (!lid.current) return;
    lid.current.position.y = 0.9 * MathUtils.smoothstep(value, 0, 1);
    lid.current.visible = value < 1;
    lid.current.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const material = o.material as Material;
      material.transparent = value > 0;
      material.opacity = 1 - value;
      o.castShadow = value < 0.5;
    });
  });
  const angle = knobAngle(amount);
  const { road, tab } = useMemo(() => {
    const arc = Array.from({ length: 12 }, (_, i) => polar(MathUtils.lerp(TRACK_END, angle, i / 11), TRACK.middle, 0.19));
    return {
      tab: polar(TRACK_END, TRACK.middle, 0.13),
      road: new CatmullRomCurve3([
        new Vector3(0, 0.21, SIDE_REACH), ...arc, polar(angle, 0.16, 0.25), new Vector3(0, 0.25, 0),
        new Vector3(0, 0.17, -0.2), new Vector3(0, 0.21, -0.5), new Vector3(0, 0.21, -SIDE_REACH),
      ], false, "centripetal"),
    };
  }, [angle]);

  return (
    <group>
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow><cylinderGeometry args={[0.5, 0.5, 0.1, 40]} /><meshStandardMaterial color="#d8c39a" roughness={0.8} /></mesh>
      {/* Banda cursorului trece pe sub potcoavă, spre fundul mesei */}
      <Strip from={new Vector3(0, 0.1, 0)} to={new Vector3(0, 0.1, -0.52)} />
      <Strip from={new Vector3(0, TERMINAL_Y, -0.5)} to={new Vector3(0, TERMINAL_Y, -SIDE_REACH)} />
      <Strip from={tab.clone().setY(0.115)} to={new Vector3(0, 0.14, SIDE_REACH)} />
      {/* Al treilea picior, nefolosit aici */}
      <Strip from={polar(-TRACK_END, TRACK.middle, 0.115)} to={new Vector3(-0.3, 0.115, 0.6)} />
      <Arc from={-TRACK_END} to={TRACK_END} y={TRACK.y} color="#34343a" />
      <Arc from={angle} to={TRACK_END} y={TRACK.y + 0.004} color="#c9792b" />

      <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.1, 0.12, 0.14, 24]} /><meshStandardMaterial {...METAL} /></mesh>
      <Strip from={new Vector3(0, 0.2, 0)} to={polar(angle, 0.4, 0.2)} width={0.1} />
      <mesh position={polar(angle, TRACK.middle, 0.165)}><sphereGeometry args={[0.055, 16, 10]} /><meshStandardMaterial {...METAL} /></mesh>
      {open && <Electrons curve={road} current={current} danger={false} scale={0.9} />}

      <group ref={lid}>
        <mesh position={[0, 0.2, 0]} castShadow><cylinderGeometry args={[0.5, 0.52, 0.2, 40]} /><meshStandardMaterial color={burned ? "#4b4643" : "#aeb6bf"} metalness={0.35} roughness={0.4} /></mesh>
        <mesh position={[0, 0.32, 0]}><cylinderGeometry args={[0.14, 0.14, 0.06, 24]} /><meshStandardMaterial {...METAL} /></mesh>
        <group position={[0, 0.34, 0]}><Knob amount={amount} burned={burned} /></group>
      </group>
    </group>
  );
}
