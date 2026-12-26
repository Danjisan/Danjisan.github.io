import { memo, useEffect, useMemo } from "react";
import { BackSide, Curve, DoubleSide, LatheGeometry, Vector2, Vector3, type BufferGeometry } from "three";
import { Electrons } from "../Wire3D";
import type { VariantId } from "./PieceCompare";
import { MM, RESISTOR_SHAPES, bandColors, type ResistorShape } from "./resistorSpec";

/** Rezistorul probei 2, culcat pe x, cu prima bandă spre stânga (capătul `a`). Originea e în mijlocul lui. */

const NICKEL = { color: "#d9dde1", metalness: 0.25, roughness: 0.35 };
const INK = "#1c1f26";

function radiusAt({ profile }: ResistorShape, x: number): number {
  const d = Math.abs(x);
  const i = profile.findIndex(([at]) => at >= d);
  if (i <= 0) return profile[i === 0 ? 0 : profile.length - 1][1];
  const [x0, r0] = profile[i - 1];
  const [x1, r1] = profile[i];
  return r0 + ((r1 - r0) * (d - x0)) / (x1 - x0);
}

/** Un corp rotund în jurul axei x, din puncte [x, rază] în mm; `grow` în unități. */
function round(points: [number, number][], grow = 0): BufferGeometry {
  // LatheGeometry rotește în jurul lui y; întors cu -90°, y ajunge pe x.
  const geometry = new LatheGeometry(points.map(([x, r]) => new Vector2(r * MM + grow, x * MM)), 32);
  geometry.rotateZ(-Math.PI / 2);
  return geometry;
}

function bodyGeometry(shape: ResistorShape, grow = 0): BufferGeometry {
  const half = shape.profile;
  const left = half.slice(1).reverse().map(([x, r]): [number, number] => [-x, r]);
  return round([...left, ...half], grow);
}

function bandGeometry(shape: ResistorShape, center: number): BufferGeometry {
  const steps = 6;
  return round(Array.from({ length: steps + 1 }, (_, i): [number, number] => {
    const x = center + (i / steps - 0.5) * shape.bandWidth;
    return [x, radiusAt(shape, x)];
  }), 0.004);
}

/** Spirala din jurul miezului; `phase` o mută de pe tăietură pe drumul de carbon dintre tăieturi. */
class Helix extends Curve<Vector3> {
  constructor(private radius: number, private half: number, private turns: number, private phase: number) {
    super();
  }
  getPoint(t: number, target = new Vector3()): Vector3 {
    const angle = t * this.turns * Math.PI * 2 + this.phase;
    return target.set((t * 2 - 1) * this.half * MM, Math.cos(angle) * this.radius * MM, Math.sin(angle) * this.radius * MM);
  }
}

const FILM = { radius: 0.78, half: 1.75, turns: 4 };
const GROOVE = new Helix(FILM.radius, FILM.half, FILM.turns, 0);
const TRACK = new Helix(FILM.radius + 0.12, FILM.half, FILM.turns, Math.PI);

/** Miezul: strat de carbon tăiat în spirală, cu un căpăcel de metal la fiecare capăt. */
function Inside({ current, danger }: { current: number; danger: boolean }) {
  return (
    <group>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[FILM.radius * MM, FILM.radius * MM, FILM.half * 2 * MM, 28]} />
        <meshStandardMaterial color="#3c3f46" roughness={0.55} />
      </mesh>
      <mesh>
        <tubeGeometry args={[GROOVE, 120, 0.1 * MM, 6]} />
        <meshStandardMaterial color="#e9e6df" roughness={0.7} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 2.3 * MM, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.02 * MM, 1.02 * MM, 1.15 * MM, 28]} />
          <meshStandardMaterial {...NICKEL} />
        </mesh>
      ))}
      <Electrons curve={TRACK} current={current} danger={danger} scale={0.55} />
    </group>
  );
}

export default memo(function Resistor3D({ variant, ohms, reach, current = 0, danger = false }: {
  variant: VariantId;
  ohms: number;
  /** De la mijloc până la capătul piciorului */
  reach: number;
  /** Curentul de la stânga (`a`) la dreapta (`b`) */
  current?: number;
  danger?: boolean;
}) {
  const shape = RESISTOR_SHAPES[variant];
  const drawn = variant === "C";
  const clear = variant === "B";
  const parts = useMemo(() => ({
    body: bodyGeometry(shape),
    bands: shape.bands.map((x) => bandGeometry(shape, x)),
    outline: bodyGeometry(shape, 0.022),
  }), [shape]);
  useEffect(() => () => [parts.body, ...parts.bands, parts.outline].forEach((g) => g.dispose()), [parts]);
  const lead = (shape.lead / 2) * MM;

  return (
    <group>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[lead, lead, reach * 2, 10]} />
        <meshStandardMaterial {...NICKEL} />
      </mesh>
      {clear && <Inside current={current} danger={danger} />}
      <mesh geometry={parts.body} castShadow renderOrder={2}>
        {clear
          ? <meshStandardMaterial color="#e6c793" roughness={0.15} transparent opacity={0.3} depthWrite={false} />
          : <meshStandardMaterial color={drawn ? "#e8cd9c" : "#d8b98a"} roughness={drawn ? 0.7 : 0.38} />}
      </mesh>
      {bandColors(ohms).map((color, i) => (
        <mesh key={i} geometry={parts.bands[i]} renderOrder={3}>
          <meshStandardMaterial color={color} roughness={i === 3 && !drawn ? 0.3 : 0.5} metalness={i === 3 && !drawn ? 0.35 : 0} side={DoubleSide} />
        </mesh>
      ))}
      {drawn && (
        <>
          <mesh geometry={parts.outline}>
            <meshBasicMaterial color={INK} side={BackSide} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[lead + 0.018, lead + 0.018, reach * 2, 10]} />
            <meshBasicMaterial color={INK} side={BackSide} />
          </mesh>
        </>
      )}
    </group>
  );
});
