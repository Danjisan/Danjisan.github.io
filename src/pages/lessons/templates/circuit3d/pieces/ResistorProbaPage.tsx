import { useState } from "react";
import { Euler, Quaternion, Vector3 } from "three";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import { electricalForNode } from "../../circuit/logic/parts";
import { SIDE_REACH, TERMINAL_Y, initialNodes } from "../layout";
import PieceCompare, { type PieceSpec } from "./PieceCompare";
import Resistor3D from "./Resistor3D";
import { MM, RESISTOR_INFO, RESISTOR_SHAPES, RESISTOR_VALUES, bandMeaning } from "./resistorSpec";

/** Proba 2, rezistorul: se citesc benzile și se înțelege de ce trece mai puțin curent? */

const MAX_A = electricalForNode(parseCircuitMetadata({}).models, initialNodes().find((n) => n.type === "led")!, "led").max_current_a;
const HAND_REACH = 0.6;

const SPEC: PieceSpec = {
  title: "Proba 2: rezistorul",
  info: RESISTOR_INFO,
  places: { A: new Vector3(-1.15, 0, 0), B: new Vector3(0, 0, 0), C: new Vector3(1.15, 0, 0) },
  tagOffset: new Vector3(0, 0, 1.3),
  bodyCenter: new Vector3(0, TERMINAL_Y, 0),
  pickRadius: 60,
  landscapeZoom: 0.5,
  hand: { width: 1.3, height: 1.2, start: () => new Quaternion().setFromEuler(new Euler(0.1, 0.25, 0)) },
};

/** Capetele de metal ale picioarelor, ca în circuit */
const ENDS = [-SIDE_REACH, SIDE_REACH].map((z) => new Vector3(0, TERMINAL_Y, z));

export default function ResistorProbaPage() {
  const [step, setStep] = useState(1);
  const { ohms, label, colors, mA } = RESISTOR_VALUES[step];
  const currentA = mA / 1000;
  const danger = currentA > MAX_A;
  const [first, second, times] = bandMeaning(ohms);

  return (
    <PieceCompare
      spec={SPEC}
      status={(
        <>
          <strong>{label}</strong>: {colors} ({first}{second} {times}). Prin LED trec {mA}&nbsp;mA{danger ? ", prea mult" : ""}.
        </>
      )}
      renderTable={(id) => (
        <>
          <group position={[0, TERMINAL_Y, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <Resistor3D variant={id} ohms={ohms} current={currentA} danger={danger} reach={SIDE_REACH} />
          </group>
          {ENDS.map((at) => (
            <mesh key={at.z} position={at} castShadow>
              <sphereGeometry args={[0.085, 16, 12]} />
              <meshStandardMaterial color="#e9c46a" metalness={0.5} roughness={0.35} />
            </mesh>
          ))}
        </>
      )}
      renderHand={(id) => <Resistor3D variant={id} ohms={ohms} current={currentA} danger={danger} reach={HAND_REACH} />}
      handTags={(id) => bandMeaning(ohms).map((text, i) => ({
        id: `band${i}`,
        label: text,
        look: "text",
        // Multiplicatorul stă mai sus, ca etichetele să nu se atingă.
        at: new Vector3(RESISTOR_SHAPES[id].bands[i] * MM, i === 2 ? 0.45 : 0.31, 0),
      }))}
    >
      <div className="c3d-chips c3d-chips--wide" role="group" aria-label="Valoarea rezistorului">
        {RESISTOR_VALUES.map((v, i) => (
          <button key={v.part} type="button" aria-pressed={i === step} data-hot={v.mA / 1000 > MAX_A} onClick={() => setStep(i)}>{v.label}</button>
        ))}
      </div>
    </PieceCompare>
  );
}
