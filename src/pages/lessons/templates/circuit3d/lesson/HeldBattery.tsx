import { useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Euler, MathUtils, Quaternion, Vector3, type Group } from "three";
import { useCalm } from "../calm";
import { BATTERY_AT, TERMINAL_Y } from "../layout";
import Battery3D from "../pieces/Battery3D";
import { BATTERY_BOX, BODY_X, FACE_X, SNAP_Z } from "../pieces/batterySpec";
import type { Insets, View } from "../view";

/** Bateria de pe masă, care se poate lua în mână: vine în fața ochilor și se rotește cu degetul. */

/** Cât loc ocupă în mână, rotită oricum (unități) */
const HAND = { width: 2.3, height: 1.9 };
/** Cu bornele spre elev, puțin aplecată, ca să se vadă și fereastra; față de privire */
export const handStart = () => new Quaternion().setFromEuler(new Euler(0.65, 0.75, 0, "XYZ"));

const REST = new Vector3(BATTERY_AT.x + BODY_X, BATTERY_BOX.y / 2, BATTERY_AT.z);
const TAG_X = FACE_X - BODY_X - 0.3;
const TAGS = { plus: new Vector3(TAG_X, 0, SNAP_Z.plus), minus: new Vector3(TAG_X, 0, SNAP_Z.minus) };
export type TagId = keyof typeof TAGS;

const FLAT = new Quaternion();

export default function HeldBattery({ held, turn, view, insets, cap, current, danger, onTags }: {
  held: boolean;
  /** Cum e întoarsă în mână, față de privire */
  turn: RefObject<Quaternion>;
  view: RefObject<View>;
  insets: RefObject<Insets>;
  cap: boolean;
  current: number;
  danger: boolean;
  /** Unde sunt semnele + și − acum, în scenă */
  onTags: (points: Record<TagId, Vector3>) => void;
}) {
  const group = useRef<Group>(null);
  const lifted = useRef(held ? 1 : 0);
  const camera = useThree((s) => s.camera);
  useCalm(held ? 1 : 0, (value) => {
    lifted.current = value;
  });
  // După `useCalm`, deci cu valoarea din cadrul ăsta.
  useFrame(({ size }) => {
    if (!group.current) return;
    const t = MathUtils.smoothstep(lifted.current, 0, 1);
    const free = Math.max(160, size.height - insets.current.top - insets.current.bottom);
    const pxPerUnit = Math.min(free / HAND.height, (size.width - 32) / HAND.width, 190);
    const away = size.height / 2 / Math.tan(MathUtils.degToRad(16)) / pxPerUnit;
    // Punctul privit e mereu în mijlocul zonei libere, deci drumul spre el e și mijlocul mâinii.
    const { x, z } = view.current;
    const sight = new Vector3(x, TERMINAL_Y, z).sub(camera.position);
    // Mult deasupra mesei; micșorată odată cu distanța, pe ecran are aceeași mărime.
    const near = Math.min(away, sight.length() * 0.65);
    const hand = sight.setLength(near).add(camera.position);
    group.current.scale.setScalar(MathUtils.lerp(1, near / away, t));
    group.current.position.lerpVectors(REST, hand, t);
    group.current.quaternion.slerpQuaternions(FLAT, camera.quaternion.clone().multiply(turn.current), t);
    group.current.updateMatrixWorld();
    onTags({
      plus: group.current.localToWorld(TAGS.plus.clone()),
      minus: group.current.localToWorld(TAGS.minus.clone()),
    });
  });

  return (
    <group ref={group}>
      <group position={[-BODY_X, -BATTERY_BOX.y / 2, 0]}>
        <Battery3D variant="B" cap={cap} current={current} danger={danger} />
      </group>
    </group>
  );
}
