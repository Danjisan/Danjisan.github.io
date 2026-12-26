import type { ReactNode } from "react";
import { BATTERY_AT, LED_AT, LED_REACH, RESISTOR_AT, SIDE_REACH, SWITCH_AT, TERMINALS, TERMINAL_Y, terminalKey } from "../layout";
import Battery3D from "../pieces/Battery3D";
import Led3D from "../pieces/Led3D";
import type { LedColor } from "../pieces/ledMaterials";
import Resistor3D from "../pieces/Resistor3D";
import Wire3D from "../Wire3D";
import type { WireEnd, WireShape } from "../wires";
import { LED_MAX_A, OHMS, type BoardRun } from "./lampCircuit";

/** Piesele comune meselor din lecțiile 3, 4 și 5; `children` = ce stă pe locul întrerupătorului. */
export default function BoardParts({ run, color, led, bare = false, danger = false, shapes, marked, held, children }: {
  run: BoardRun;
  color?: LedColor;
  /** În locul LED-ului obișnuit: cel care se ia în mână */
  led?: ReactNode;
  /** Fără rezistor */
  bare?: boolean;
  /** Prea mult curent: electronii se fac portocalii */
  danger?: boolean;
  shapes: WireShape[];
  /** Firul scos în evidență */
  marked?: string | null;
  /** Firul din mână și capătul de care îl ții */
  held?: { id: string; end: WireEnd };
  children: ReactNode;
}) {
  const wire = (id: string) => run.wires.get(id) ?? 0;
  return (
    <>
      <group position={[BATTERY_AT.x, 0, BATTERY_AT.z]}><Battery3D variant="B" current={wire("w4")} danger={danger} /></group>
      {!bare && <group position={[RESISTOR_AT.x, TERMINAL_Y, RESISTOR_AT.z]} rotation={[0, -Math.PI / 2, 0]}>
        <Resistor3D variant="A" ohms={OHMS} current={wire("w3")} danger={false} reach={SIDE_REACH} />
      </group>}
      {led ?? <group position={[LED_AT.x, 0, LED_AT.z]}><Led3D variant="B" color={color} currentA={run.ledCurrent} maxA={LED_MAX_A} reach={LED_REACH} /></group>}
      <group position={[SWITCH_AT.x, 0, SWITCH_AT.z]}>{children}</group>
      {TERMINALS.filter((t) => !bare || t.nodeId !== "res").map((t) => (
        <mesh key={terminalKey(t)} position={t.position} castShadow>
          <sphereGeometry args={[0.085, 16, 12]} />
          <meshStandardMaterial color="#e9c46a" metalness={0.5} roughness={0.35} />
        </mesh>
      ))}
      {shapes.map((shape) => (
        <Wire3D key={shape.id} shape={shape} current={wire(shape.id)} danger={danger} selected={shape.id === marked} held={held?.id === shape.id ? held.end : undefined} />
      ))}
    </>
  );
}
