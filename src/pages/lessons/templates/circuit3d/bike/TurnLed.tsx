import { useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, Quaternion, Vector3, type Group } from "three";
import { useCalm } from "../calm";
import { LED_AT, LED_REACH, TERMINAL_Y } from "../layout";
import { LED_MAX_A } from "../lamp/lampCircuit";
import Led3D from "../pieces/Led3D";
import { LED_BASE_Y, LED_SHAPES } from "../pieces/ledSpec";
import type { Insets, View } from "../view";

/** LED-ul de pe masă, care se ia în mână: acolo i se văd picioarele și se întoarce cu degetul, ca un titirez. */

const SHAPE = LED_SHAPES.B;
/** Mijlocul LED-ului cu picioare drepte, în jurul căruia se rotește */
const CENTER = LED_BASE_Y + (SHAPE.height - SHAPE.plusLeg) / 2;
/** Cât loc ocupă în mână, cu tot cu semne (unități) */
const HAND = { width: 1.9, height: 2.95 };
const REST = new Vector3(LED_AT.x, CENTER, LED_AT.z);
const UP = new Vector3(0, 1, 0);
/** Aplecat puțin spre tine, ca să se vadă că e rotund */
const TILT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.16);
/** De la ce ridicare picioarele se văd drepte */
const STRAIGHT = 0.12;

const legAt = (side: 1 | -1, held: boolean) =>
  held
    ? new Vector3(side * (SHAPE.leg + 0.28), LED_BASE_Y - (side > 0 ? SHAPE.plusLeg : SHAPE.minusLeg) + 0.5 - CENTER, 0)
    : new Vector3(side * 0.5, TERMINAL_Y - CENTER, 0);

export type LegId = "plus" | "minus";

export default function TurnLed({ held, turn, pull, onRest, current, view, insets, onLegs }: {
  held: boolean;
  /** `now` = cum e întors acum (radiani), `to` = spre ce se duce; 0 = + în dreapta */
  turn: RefObject<{ now: number; to: number }>;
  /** Cât l-ai tras înapoi spre locul lui: 0 = în mână, 1 = aproape pus */
  pull: RefObject<{ now: number; to: number }>;
  /** A atins sau a părăsit locul lui de pe masă */
  onRest: (resting: boolean) => void;
  current: number;
  view: RefObject<View>;
  insets: RefObject<Insets>;
  /** Unde sunt picioarele acum, în scenă */
  onLegs: (points: Record<LegId, Vector3>) => void;
}) {
  const group = useRef<Group>(null);
  const bent = useRef<Group>(null);
  const straight = useRef<Group>(null);
  const lifted = useRef(held ? 1 : 0);
  const camera = useThree((s) => s.camera);
  useCalm(held ? 1 : 0, (value) => {
    lifted.current = value;
    onRest(value === 0);
  });
  // După `useCalm`, deci cu valoarea din cadrul ăsta.
  useFrame(({ size, invalidate }, dt) => {
    if (!group.current || !bent.current || !straight.current) return;
    const spin = turn.current;
    for (const value of [spin, pull.current]) {
      const gap = value.to - value.now;
      value.now = Math.abs(gap) < 0.004 ? value.to : value.now + gap * (1 - Math.exp(-14 * Math.min(dt, 0.05)));
      if (value.now !== value.to) invalidate();
    }

    const t = MathUtils.smoothstep(lifted.current, 0, 1) * (1 - 0.6 * pull.current.now);
    straight.current.visible = lifted.current > STRAIGHT;
    bent.current.visible = !straight.current.visible;
    const free = Math.max(160, size.height - insets.current.top - insets.current.bottom);
    const pxPerUnit = Math.min(free / HAND.height, (size.width - 32) / HAND.width, 190);
    const away = size.height / 2 / Math.tan(MathUtils.degToRad(16)) / pxPerUnit;
    // Punctul privit e mereu în mijlocul zonei libere, deci drumul spre el e și mijlocul mâinii.
    const sight = new Vector3(view.current.x, TERMINAL_Y, view.current.z).sub(camera.position);
    const near = Math.min(away, sight.length() * 0.65);
    const hand = sight.setLength(near).add(camera.position);
    const yaw = new Quaternion().setFromAxisAngle(UP, spin.now);
    group.current.scale.setScalar(MathUtils.lerp(1, near / away, t));
    group.current.position.lerpVectors(REST, hand, t);
    group.current.quaternion.slerpQuaternions(yaw, camera.quaternion.clone().multiply(TILT).multiply(yaw), t);
    group.current.updateMatrixWorld();
    const up = straight.current.visible;
    onLegs({ plus: group.current.localToWorld(legAt(1, up)), minus: group.current.localToWorld(legAt(-1, up)) });
  });

  return (
    <group ref={group}>
      <group position={[0, -CENTER, 0]}>
        <group ref={bent}><Led3D variant="B" color="yellow" currentA={current} maxA={LED_MAX_A} reach={LED_REACH} /></group>
        <group ref={straight} visible={false}><Led3D variant="B" color="yellow" currentA={0} maxA={LED_MAX_A} /></group>
      </group>
    </group>
  );
}
