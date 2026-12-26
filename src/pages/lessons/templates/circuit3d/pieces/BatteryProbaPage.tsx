import { useState } from "react";
import { Euler, Quaternion, Vector3 } from "three";
import { BATTERY_AT, BATTERY_LEAD_Z, BATTERY_REACH, TERMINAL_Y } from "../layout";
import Battery3D from "./Battery3D";
import PieceCompare, { type PieceSpec } from "./PieceCompare";
import { BATTERY_BOX, BATTERY_INFO, BODY_X, FACE_X, SNAP_Z } from "./batterySpec";
import { BATTERY_STATES } from "./batteryStates";

/** Proba 2, bateria de 9 V: arată ca una adevărată și se vede care e + și care e −? */

const SPEC: PieceSpec = {
  title: "Proba 2: bateria",
  info: BATTERY_INFO,
  // Una sub alta, puțin spre stânga: în dreapta rămâne loc pentru nume.
  places: { A: new Vector3(-0.5, 0, -2.2), B: new Vector3(-0.5, 0, -0.1), C: new Vector3(-0.5, 0, 2) },
  tagOffset: new Vector3(1.62, 0.3, 0),
  landscapeTagOffset: new Vector3(2.1, 0.3, 0),
  bodyCenter: new Vector3(0, BATTERY_BOX.y / 2, 0),
  pickRadius: 90,
  landscapeZoom: 1,
  // Cu bornele spre elev, puțin aplecată, ca să se vadă și fața tipărită.
  hand: { width: 2.45, height: 1.9, start: () => new Quaternion().setFromEuler(new Euler(0.3, 0.75, 0, "XYZ")) },
};

/** Capetele de metal ale firelor, ca în circuit */
const ENDS = [BATTERY_REACH, -BATTERY_REACH].map((x) => new Vector3(x, TERMINAL_Y, BATTERY_LEAD_Z - BATTERY_AT.z));

export default function BatteryProbaPage() {
  const [state, setState] = useState(1);
  const [cap, setCap] = useState(false);
  const { label, text, currentA, danger } = BATTERY_STATES[state];

  return (
    <PieceCompare
      spec={SPEC}
      status={<><strong>{label}</strong> · {text}</>}
      renderTable={(id) => (
        <>
          <Battery3D variant={id} current={currentA} danger={danger} />
          {ENDS.map((at) => (
            <mesh key={at.x} position={at} castShadow>
              <sphereGeometry args={[0.085, 16, 12]} />
              <meshStandardMaterial color="#e9c46a" metalness={0.5} roughness={0.35} />
            </mesh>
          ))}
        </>
      )}
      renderHand={(id) => (
        <group position={[-BODY_X, -BATTERY_BOX.y / 2, 0]}>
          <Battery3D variant={id} cap={cap} current={currentA} danger={danger} />
        </group>
      )}
      handTags={() => (cap ? [] : [
        { id: "plus", label: "+", look: "plus", at: new Vector3(FACE_X - BODY_X - 0.32, 0, SNAP_Z.plus) },
        { id: "minus", label: "−", at: new Vector3(FACE_X - BODY_X - 0.32, 0, SNAP_Z.minus) },
      ])}
      handExtra={<button type="button" aria-pressed={cap} onClick={() => setCap(!cap)}>Capac</button>}
    >
      <div className="c3d-chips c3d-chips--wide" role="group" aria-label="La ce e legată bateria">
        {BATTERY_STATES.map((s, i) => (
          <button key={s.label} type="button" aria-pressed={i === state} data-hot={s.danger} onClick={() => setState(i)}>{s.label}</button>
        ))}
      </div>
    </PieceCompare>
  );
}
