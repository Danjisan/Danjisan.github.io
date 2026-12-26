import { memo } from "react";
import {
  BATTERY_AT,
  LED_AT,
  LED_REACH,
  RESISTOR_AT,
  SIDE_REACH,
  SWITCH_AT,
  TERMINALS,
  TERMINAL_Y,
  terminalKey,
} from "./layout";
import Battery3D from "./pieces/Battery3D";
import Led3D from "./pieces/Led3D";
import Resistor3D from "./pieces/Resistor3D";
import Switch3D from "./pieces/Switch3D";

/** Piesele de pe masă. Toate patru sunt variantele alese de Dan la proba 2. */

/** Bucla de metal de la capăt: aici se prinde cleștele. */
function Ends() {
  return TERMINALS.map((t) => (
    <mesh key={terminalKey(t)} position={t.position} castShadow>
      <sphereGeometry args={[0.085, 16, 12]} />
      <meshStandardMaterial color="#e9c46a" metalness={0.5} roughness={0.35} />
    </mesh>
  ));
}

export default memo(function Parts3D({ switchOn, ledCurrent, ledMax, ledBurned, batteryCurrent, ohms, resistorCurrent, danger }: {
  switchOn: boolean;
  ledCurrent: number;
  /** Limita LED-ului, din catalog */
  ledMax: number;
  ledBurned: boolean;
  batteryCurrent: number;
  ohms: number;
  /** Curentul prin rezistor, de la capătul `a` spre `b` */
  resistorCurrent: number;
  danger: boolean;
}) {
  return (
    <>
      <group position={[BATTERY_AT.x, 0, BATTERY_AT.z]}>
        <Battery3D variant="B" current={batteryCurrent} danger={danger} />
      </group>
      <group position={[SWITCH_AT.x, 0, SWITCH_AT.z]}>
        <Switch3D variant="A" on={switchOn} reach={SIDE_REACH} />
      </group>
      {/* Întors, ca prima bandă să fie spre LED și capătul `a` în spate */}
      <group position={[RESISTOR_AT.x, TERMINAL_Y, RESISTOR_AT.z]} rotation={[0, -Math.PI / 2, 0]}>
        <Resistor3D variant="A" ohms={ohms} current={resistorCurrent} danger={danger} reach={SIDE_REACH} />
      </group>
      <group position={[LED_AT.x, 0, LED_AT.z]}>
        <Led3D variant="B" currentA={ledCurrent} maxA={ledMax} burned={ledBurned} reach={LED_REACH} />
      </group>
      <Ends />
    </>
  );
});
