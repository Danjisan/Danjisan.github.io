import { useState } from "react";
import { Euler, Quaternion, Vector3 } from "three";
import { SIDE_REACH, TERMINAL_Y } from "../layout";
import PieceCompare, { type HandTag, type PieceSpec, type VariantId } from "./PieceCompare";
import Switch3D from "./Switch3D";
import { JAW, ROCKER_BOX, SWITCH_INFO, SWITCH_STATES } from "./switchSpec";

/** Proba 2, întrerupătorul: se vede dintr-o privire dacă drumul e închis sau deschis? */

const HAND_REACH = 0.62;
const HAND_CENTER = 0.3;

const SPEC: PieceSpec = {
  title: "Proba 2: întrerupătorul",
  info: SWITCH_INFO,
  places: { A: new Vector3(-1.15, 0, 0), B: new Vector3(0, 0, 0), C: new Vector3(1.15, 0, 0) },
  tagOffset: new Vector3(0, 0, 1.3),
  bodyCenter: new Vector3(0, 0.25, 0),
  pickRadius: 60,
  landscapeZoom: 0.5,
  // Văzut mai mult dintr-o parte, ca să se vadă golul dintre lamelă și contact.
  hand: { width: 1.6, height: 1.5, start: () => new Quaternion().setFromEuler(new Euler(0.1, 1.05, 0)) },
};

const ENDS = [-SIDE_REACH, SIDE_REACH].map((z) => new Vector3(0, TERMINAL_Y, z));

function tagsOf(id: VariantId): HandTag[] {
  const tag = (name: string, z: number): HandTag => ({ id: name, label: name, look: "text", at: new Vector3(0, -HAND_CENTER - 0.2, z) });
  return id === "B"
    ? [tag("contact", ROCKER_BOX.z * 0.4), tag("mijloc", -ROCKER_BOX.z * 0.12)]
    : [tag("contact", JAW), tag("balama", -JAW)];
}

export default function SwitchProbaPage() {
  const [on, setOn] = useState(false);
  const { label, text } = SWITCH_STATES[on ? 1 : 0];

  return (
    <PieceCompare
      spec={SPEC}
      status={<><strong>{label}</strong>: {text}</>}
      renderTable={(id) => (
        <>
          <Switch3D variant={id} on={on} reach={SIDE_REACH} />
          {ENDS.map((at) => (
            <mesh key={at.z} position={at} castShadow>
              <sphereGeometry args={[0.085, 16, 12]} />
              <meshStandardMaterial color="#e9c46a" metalness={0.5} roughness={0.35} />
            </mesh>
          ))}
        </>
      )}
      renderHand={(id) => (
        <group position={[0, -HAND_CENTER, 0]}>
          <Switch3D variant={id} on={on} reach={HAND_REACH} />
        </group>
      )}
      handTags={tagsOf}
    >
      <div className="c3d-chips c3d-chips--wide" role="group" aria-label="Starea întrerupătorului">
        {SWITCH_STATES.map((s) => (
          <button key={s.label} type="button" aria-pressed={s.on === on} onClick={() => setOn(s.on)}>{s.label}</button>
        ))}
      </div>
    </PieceCompare>
  );
}
