import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { RoundedBox } from "@react-three/drei";
import { CatmullRomCurve3, ExtrudeGeometry, MathUtils, Path, Shape, TubeGeometry, Vector3, type Group } from "three";
import { useCalm } from "../calm";
import { SWITCH_AT } from "../layout";
import { specOf, wireShapes } from "../wires";
import BoardParts from "./BoardParts";
import { GAP_IDS, GAP_OBJECTS, LOOP_WIRES, runGap, type GapObject } from "./lampCircuit";

/** Circuitul cu întrerupătorul făcut de tine. Obiectele stau în mijlocul mesei și trec, pe rând, între pioneze. */

const STEEL = { color: "#cfd5db", metalness: 0.45, roughness: 0.3 };
const BRASS = { color: "#d9b45a", metalness: 0.35, roughness: 0.32 };
const TACK_Z = 0.36;
const TACK_TOP = 0.2;

/* Obiectele sunt lungi pe x și stau culcate pe y = 0. */

/** O agrafă de birou, din sârmă goală: îndoită de trei ori */
function PaperClip() {
  const wire = useMemo(() => {
    const points: Vector3[] = [];
    const line = (x0: number, x1: number, z: number) => {
      for (let i = 0; i <= 6; i++) points.push(new Vector3(MathUtils.lerp(x0, x1, i / 6), 0.03, z));
    };
    const bend = (x: number, z0: number, z1: number, side: 1 | -1) => {
      const r = (z1 - z0) / 2;
      for (let i = 1; i < 12; i++) {
        const a = (i / 12) * Math.PI;
        points.push(new Vector3(x + side * Math.abs(r) * Math.sin(a), 0.03, z0 + r * (1 - Math.cos(a))));
      }
    };
    line(-0.18, 0.36, 0.085);
    bend(0.36, 0.085, -0.15, 1);
    line(0.36, -0.42, -0.15);
    bend(-0.42, -0.15, 0.17, -1);
    line(-0.42, 0.45, 0.17);
    bend(0.45, 0.17, -0.075, 1);
    line(0.45, -0.12, -0.075);
    // Al treilea braț trece pe deasupra primului
    points.forEach((p, i) => (p.y += 0.035 * MathUtils.smoothstep(i / points.length, 0.6, 0.8)));
    return new TubeGeometry(new CatmullRomCurve3(points, false, "centripetal"), 220, 0.027, 10);
  }, []);
  useEffect(() => () => wire.dispose(), [wire]);
  return <mesh geometry={wire} castShadow><meshStandardMaterial {...STEEL} /></mesh>;
}

function Eraser() {
  return (
    <group position={[0, 0.13, 0]}>
      <RoundedBox args={[1.08, 0.24, 0.44]} radius={0.06} smoothness={4} castShadow><meshStandardMaterial color="#f7f4ee" roughness={0.9} /></RoundedBox>
      <mesh position={[-0.17, 0, 0]} castShadow><boxGeometry args={[0.66, 0.256, 0.456]} /><meshStandardMaterial color="#2f7fd0" roughness={0.7} /></mesh>
      <mesh position={[-0.17, 0, 0]}><boxGeometry args={[0.14, 0.26, 0.46]} /><meshStandardMaterial color="#f7f4ee" roughness={0.7} /></mesh>
    </group>
  );
}

function Key() {
  const body = useMemo(() => {
    const shape = new Shape();
    const bow = { x: -0.36, r: 0.25 };
    const half = 0.07;
    const join = Math.asin(half / bow.r);
    shape.absarc(bow.x, 0, bow.r, join, Math.PI * 2 - join, false);
    const teeth: [number, number][] = [[0.2, -half], [0.2, -0.17], [0.28, -0.17], [0.28, -0.11], [0.35, -0.11], [0.35, -0.19], [0.44, -0.19], [0.44, -0.12], [0.5, -0.12], [0.5, -half]];
    for (const [x, y] of teeth) shape.lineTo(x, y);
    shape.lineTo(0.56, -half);
    shape.lineTo(0.61, 0);
    shape.lineTo(0.56, half);
    shape.closePath();
    const hole = new Path();
    hole.absarc(bow.x - 0.09, 0, 0.075, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const geometry = new ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 28 });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, 0.014, 0);
    return geometry;
  }, []);
  useEffect(() => () => body.dispose(), [body]);
  return <mesh geometry={body} castShadow><meshStandardMaterial {...BRASS} /></mesh>;
}

const SHAPES: Record<GapObject, () => ReactNode> = { clip: PaperClip, eraser: Eraser, key: Key };

/** Un obiect de pe masă; `placed` = stă pe pioneze, de-a lungul lor. */
function Movable({ id, placed, onTouch }: { id: GapObject; placed: boolean; onTouch: (touches: boolean) => void }) {
  const group = useRef<Group>(null);
  const { z } = GAP_OBJECTS[id];
  useCalm(placed ? 1 : 0, (value) => {
    onTouch(value === 1);
    if (!group.current) return;
    const t = MathUtils.smoothstep(value, 0, 1);
    group.current.position.set(MathUtils.lerp(0, SWITCH_AT.x, t), TACK_TOP * t + 0.55 * Math.sin(Math.PI * t), MathUtils.lerp(z, SWITCH_AT.z, t));
    group.current.rotation.y = (Math.PI / 2) * t;
  });
  const Body = SHAPES[id];
  return (
    <group ref={group}>
      <Body />
    </group>
  );
}

/** Scândurica cu cele două pioneze */
function Tacks() {
  return (
    <>
      <RoundedBox args={[0.6, 0.09, 1.16]} radius={0.03} position={[0, 0.045, 0]} castShadow receiveShadow><meshStandardMaterial color="#e3c79c" roughness={0.85} /></RoundedBox>
      {[1, -1].map((side) => (
        <group key={side} position={[0, 0.09, side * TACK_Z]}>
          <mesh scale={[1, 0.55, 1]} castShadow><sphereGeometry args={[0.19, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial {...BRASS} /></mesh>
          <mesh position={[0, 0.03, side * 0.24]} castShadow><boxGeometry args={[0.06, 0.04, 0.4]} /><meshStandardMaterial {...STEEL} /></mesh>
        </group>
      ))}
    </>
  );
}

const WIRES = wireShapes(LOOP_WIRES.map(specOf));

/** Mijlocul unui obiect: la locul lui de pe masă sau pe pioneze */
export const objectAt = (id: GapObject, placed: boolean) =>
  placed ? new Vector3(SWITCH_AT.x, TACK_TOP, SWITCH_AT.z) : new Vector3(0, 0.1, GAP_OBJECTS[id].z);

export default function GapTable({ object }: { object: GapObject | null }) {
  // Curentul pornește abia când obiectul a atins pionezele și se oprește de cum îl ridici.
  const [landed, setLanded] = useState<GapObject | null>(null);
  const touching = landed === object ? object : null;
  const run = useMemo(() => runGap(touching), [touching]);
  const touch = (id: GapObject, touches: boolean) => setLanded((prev) => (touches ? id : prev === id ? null : prev));
  return (
    <>
      <BoardParts run={run} color="red" shapes={WIRES}><Tacks /></BoardParts>
      {GAP_IDS.map((id) => <Movable key={id} id={id} placed={object === id} onTouch={(touches) => touch(id, touches)} />)}
    </>
  );
}
