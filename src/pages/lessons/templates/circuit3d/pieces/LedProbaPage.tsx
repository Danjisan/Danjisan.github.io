import { useState } from "react";
import { Quaternion, Vector3 } from "three";
import { parseCircuitMetadata } from "../../circuit/parseMetadata";
import { electricalForNode } from "../../circuit/logic/parts";
import { initialNodes } from "../layout";
import Led3D from "./Led3D";
import PieceCompare, { type PieceSpec, type VariantId } from "./PieceCompare";
import { LED_CURRENTS } from "./ledCurrents";
import { LED_BASE_Y, LED_INFO, LED_SHAPES } from "./ledSpec";

/** Proba 2, LED-ul: arată ca unul adevărat și arată cât de tare luminează? Ales de Dan: B. */

/** Limita LED-ului roșu, din datele pe care le folosește și simulatorul */
const MAX_A = electricalForNode(parseCircuitMetadata({}).models, initialNodes().find((n) => n.type === "led")!, "led").max_current_a;

/** Pe masă, picioarele sunt mai scurte decât în circuit, ca să încapă toate trei. */
const TABLE_REACH = 0.47;

const SPEC: PieceSpec = {
  title: "Proba 2: LED-ul",
  info: LED_INFO,
  places: { A: new Vector3(-1.15, 0, 0.1), B: new Vector3(0, 0, 0.1), C: new Vector3(1.15, 0, 0.1) },
  tagOffset: new Vector3(0, 0, 0.95),
  bodyCenter: new Vector3(0, 0.7, 0),
  pickRadius: 56,
  landscapeZoom: 0.46,
  // Întors puțin cu partea − în față, ca să se vadă și marginea teșită.
  hand: { width: 1.5, height: 2.25, start: () => new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.35) },
};

/** Mijlocul LED-ului cu picioare drepte, în jurul căruia se rotește */
function handCenter(id: VariantId): number {
  const { height, plusLeg } = LED_SHAPES[id];
  return LED_BASE_Y + (height - plusLeg) / 2;
}

export default function LedProbaPage() {
  const [step, setStep] = useState(4);
  const [burned, setBurned] = useState(false);
  const current = LED_CURRENTS[step];
  const currentA = current.mA / 1000;
  const tooMuch = burned || currentA > MAX_A;
  const status = (
    <>
      <strong>{burned ? "Ars" : `${String(current.mA).replace(".", ",")} mA`}</strong>
      {" · "}
      {burned
        ? "A primit prea mult curent și nu mai luminează."
        : `${current.text}${tooMuch ? ` Limita LED-ului: ${MAX_A * 1000} mA.` : ""}`}
    </>
  );

  return (
    <PieceCompare
      spec={SPEC}
      status={status}
      handStatus={tooMuch ? status : undefined}
      renderTable={(id) => <Led3D variant={id} currentA={currentA} maxA={MAX_A} burned={burned} reach={TABLE_REACH} />}
      renderHand={(id) => (
        <group position={[0, -handCenter(id), 0]}>
          <Led3D variant={id} currentA={currentA} maxA={MAX_A} burned={burned} />
        </group>
      )}
      handTags={(id) => {
        const shape = LED_SHAPES[id];
        const at = (x: number, y: number) => new Vector3(x, LED_BASE_Y + y - handCenter(id), 0);
        return [
          { id: "plus", label: "+", look: "plus", at: at(shape.leg + 0.16, -shape.plusLeg + 0.06) },
          { id: "minus", label: "−", at: at(-shape.leg - 0.16, -shape.minusLeg + 0.06) },
          { id: "flat", label: "teșit", look: "text", at: at(-shape.radius - 0.24, shape.flangeHeight / 2) },
        ];
      }}
    >
      <div className="c3d-chips c3d-chips--wide" role="group" aria-label="Curentul prin LED, în miliamperi">
        {LED_CURRENTS.map(({ mA }, i) => (
          <button
            key={mA}
            type="button"
            aria-pressed={!burned && i === step}
            data-hot={mA / 1000 > MAX_A}
            aria-label={mA === 0 ? "Stins" : `${mA} miliamperi`}
            onClick={() => {
              setStep(i);
              setBurned(false);
            }}
          >
            {mA === 0 ? "Stins" : String(mA).replace(".", ",")}
          </button>
        ))}
        <button type="button" aria-pressed={burned} onClick={() => setBurned(true)}>Ars</button>
      </div>
    </PieceCompare>
  );
}
