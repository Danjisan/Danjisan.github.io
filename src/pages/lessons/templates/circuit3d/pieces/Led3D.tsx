import { memo, useEffect, useMemo, useRef } from "react";
import {
  BackSide,
  Color,
  ExtrudeGeometry,
  LatheGeometry,
  Quaternion,
  Shape,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  type PointLight,
  type Sprite,
} from "three";
import { useCalm, useSwitched } from "../calm";
import { TERMINAL_Y } from "../layout";
import { LED_COLORS, haloTexture, poolMaterial, shellMaterial, type LedColor } from "./ledMaterials";
import { LED_BASE_Y, LED_SHAPES, ledLight, type LedShape, type LedVariant } from "./ledSpec";

/** LED-ul probei 2. Originea e pe masă, sub axul capsulei; + e spre dreapta (x pozitiv). */

const UP = new Vector3(0, 1, 0);
const METAL = { color: "#e6eaee", metalness: 0.12, roughness: 0.4 };

function Bar({ from, to, width, color, basic }: {
  from: [number, number, number];
  to: [number, number, number];
  width: number;
  color?: string;
  basic?: boolean;
}) {
  const a = new Vector3(...from);
  const b = new Vector3(...to);
  const turn = new Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize());
  return (
    <mesh position={a.clone().lerp(b, 0.5)} quaternion={turn} castShadow={!basic}>
      <boxGeometry args={[width, a.distanceTo(b) + width, width]} />
      {basic ? <meshBasicMaterial color={color} side={BackSide} /> : <meshStandardMaterial {...METAL} color={color ?? METAL.color} />}
    </mesh>
  );
}

/** Gulerul de la bază, teșit pe partea − ca la un LED adevărat. */
function flangeGeometry({ flange, flangeHeight, radius }: LedShape, grow = 0): BufferGeometry {
  const r = flange + grow;
  const open = Math.acos((radius * 1.02 + grow) / r);
  const shape = new Shape();
  shape.absarc(0, 0, r, -(Math.PI - open), Math.PI - open, false);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { depth: flangeHeight + grow * 2, bevelEnabled: false, curveSegments: 40 });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -grow, 0);
  return geometry;
}

function capsuleGeometry({ radius, height, flangeHeight }: LedShape, grow = 0): BufferGeometry {
  const r = radius + grow;
  const shoulder = height - radius;
  const points = [new Vector2(r, flangeHeight), new Vector2(r, shoulder)];
  for (let i = 1; i <= 14; i++) {
    const angle = (i / 14) * (Math.PI / 2);
    points.push(new Vector2(Math.max(0.0001, Math.cos(angle) * r), shoulder + Math.sin(angle) * r));
  }
  return new LatheGeometry(points, 40);
}

/** Cele două plăcuțe de metal, privite din față: nicovala (−, cu cupa cipului) și stâlpul (+). */
function frameGeometry(kind: "anvil" | "post", shape: LedShape): BufferGeometry {
  const { leg, dieY, inside } = shape;
  const thick = 0.05 * inside;
  const s = new Shape();
  if (kind === "anvil") {
    const w = 0.035 * inside;
    s.moveTo(-leg - w, 0);
    s.lineTo(-leg - w, dieY - 0.05);
    s.lineTo(-0.085 * inside, dieY);
    s.lineTo(0.075 * inside, dieY);
    s.lineTo(0.055 * inside, dieY - 0.07);
    s.lineTo(-leg + w, dieY - 0.24);
    s.lineTo(-leg + w, 0);
  } else {
    const w = 0.03 * inside;
    s.moveTo(leg - w, 0);
    s.lineTo(leg - w, dieY - 0.2);
    s.lineTo(leg - w * 1.4, dieY + 0.05);
    s.lineTo(leg + w, dieY + 0.05);
    s.lineTo(leg + w, 0);
  }
  s.closePath();
  const geometry = new ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  geometry.translate(0, 0, -thick / 2);
  return geometry;
}

const ORANGE = new Color("#ff8a1f");
const DIE_OFF = new Color("#5a4a3a");
const DIE_HOT = new Color("#ffb347");

/** Cum împrăștie fiecare variantă lumina în jur. */
const SPREAD: Record<LedVariant, { halo: number; haloAlpha: number; pool: number; poolAlpha: number; lamp: number }> = {
  A: { halo: 1.5, haloAlpha: 0.62, pool: 2.1, poolAlpha: 0.72, lamp: 2.6 },
  B: { halo: 1.45, haloAlpha: 0.6, pool: 1.9, poolAlpha: 0.7, lamp: 2.3 },
  C: { halo: 1.4, haloAlpha: 0.85, pool: 1.7, poolAlpha: 0.75, lamp: 2 },
};

export interface Led3DProps {
  variant: LedVariant;
  color?: LedColor;
  currentA: number;
  /** Limita piesei, din catalog (`max_current_a`) */
  maxA: number;
  burned?: boolean;
  /** Cât ies picioarele îndoite, până la capete; lipsește = picioare drepte, ca atunci când îl ții în mână */
  reach?: number;
  /** Luminează și lucrurile din jur; costă, deci lipsește unde sunt multe LED-uri odată */
  glow?: boolean;
}

export default memo(function Led3D({ variant, color = "red", currentA, maxA, burned = false, reach, glow = true }: Led3DProps) {
  const shape = LED_SHAPES[variant];
  const spread = SPREAD[variant];
  const drawn = variant === "C";
  const colors = useMemo(() => ({ halo: new Color(LED_COLORS[color].halo), die: new Color(LED_COLORS[color].die) }), [color]);
  const light = burned ? { level: 0, over: 0 } : ledLight(currentA, maxA);

  const parts = useMemo(() => ({
    shell: shellMaterial(variant, shape, color),
    pool: poolMaterial(drawn, color),
    halo: haloTexture(drawn),
    flange: flangeGeometry(shape),
    capsule: capsuleGeometry(shape),
    outlineFlange: flangeGeometry(shape, 0.022),
    outlineCapsule: capsuleGeometry(shape, 0.022),
    anvil: frameGeometry("anvil", shape),
    post: frameGeometry("post", shape),
  }), [variant, shape, drawn, color]);
  useEffect(() => () => Object.values(parts).forEach((p: BufferGeometry | Material | { dispose(): void }) => p.dispose()), [parts]);

  const halo = useRef<Sprite>(null);
  const lamp = useRef<PointLight>(null);
  const die = useRef<MeshBasicMaterial>(null);
  const metals = useRef<(MeshStandardMaterial | null)[]>([]);
  const now = useRef({ level: light.level, over: light.over, burn: burned ? 1 : 0 });

  const paint = () => {
    const { level, over, burn } = now.current;
    const { uLevel, uOver, uBurn } = parts.shell.uniforms;
    uLevel.value = level;
    uOver.value = over;
    uBurn.value = burn;
    parts.pool.uniforms.uStrength.value = Math.pow(level, 1.4) * spread.poolAlpha * 1.1;
    parts.pool.uniforms.uOver.value = over;
    if (halo.current) {
      halo.current.scale.setScalar(spread.halo * (0.3 + 0.75 * level + 0.4 * over));
      halo.current.material.opacity = Math.min(1, Math.pow(level, 1.3) * spread.haloAlpha * (1.1 + 0.2 * over));
      halo.current.material.color.lerpColors(colors.halo, ORANGE, over * 0.35);
    }
    if (lamp.current) lamp.current.intensity = level * level * spread.lamp * (1 + over * 0.8);
    die.current?.color.lerpColors(DIE_OFF, colors.die, Math.min(1, level * 1.6)).lerp(DIE_HOT, over);
    for (const metal of metals.current) if (metal) metal.emissiveIntensity = level * 0.9;
  };
  // Aprinsul e pe loc, ca la un LED adevărat; încinsul și arsul vin treptat.
  useSwitched(light.level, (v) => { now.current.level = v; paint(); });
  useCalm(light.over, (v) => { now.current.over = v; paint(); });
  useCalm(burned ? 1 : 0, (v) => { now.current.burn = v; paint(); });
  useEffect(paint);

  const { leg, legWidth, dieY, inside } = shape;
  const down = LED_BASE_Y - TERMINAL_Y;
  const legs = [1, -1].map((side) => {
    const x = side * leg;
    const length = side > 0 ? shape.plusLeg : shape.minusLeg;
    const path: [[number, number, number], [number, number, number]][] =
      reach === undefined
        ? [[[x, 0.02, 0], [x, -length + legWidth / 2, 0]]]
        : [[[x, 0.02, 0], [x, -down, 0]], [[x, -down, 0], [side * (reach - legWidth / 2), -down, 0]]];
    return path.map(([from, to], i) => (
      <group key={`${side}${i}`}>
        <Bar from={from} to={to} width={legWidth} />
        {drawn && <Bar from={from} to={to} width={legWidth + 0.036} color="#2a1216" basic />}
      </group>
    ));
  });

  return (
    <group>
      {reach !== undefined && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} material={parts.pool} renderOrder={0}>
          <planeGeometry args={[spread.pool, spread.pool]} />
        </mesh>
      )}
      <group position={[0, LED_BASE_Y, 0]}>
        {legs}
        {(["anvil", "post"] as const).map((kind, i) => (
          <mesh key={kind} geometry={parts[kind]}>
            <meshStandardMaterial
              ref={(m) => { metals.current[i] = m; }}
              color={drawn ? "#f7d06a" : "#e2e6ea"}
              metalness={0.1}
              roughness={0.4}
              emissive={LED_COLORS[color].metal}
              emissiveIntensity={0}
            />
          </mesh>
        ))}
        {/* Cupa care strânge lumina, cu cipul în ea */}
        <mesh position={[0, dieY + 0.018, 0]}>
          <cylinderGeometry args={[0.075 * inside, 0.045 * inside, 0.05, 20, 1, true]} />
          <meshStandardMaterial ref={(m) => { metals.current[2] = m; }} color="#dfe3e8" metalness={0.4} roughness={0.3} side={2} emissive={LED_COLORS[color].metal} emissiveIntensity={0} />
        </mesh>
        <mesh position={[0, dieY + 0.012, 0]}>
          <boxGeometry args={[0.05 * inside, 0.028, 0.05 * inside]} />
          <meshBasicMaterial ref={die} color={DIE_OFF} toneMapped={false} />
        </mesh>
        {/* Firul subțire dintre cip și stâlp; la un LED ars e rupt */}
        {!burned && <Bar from={[0, dieY + 0.03, 0]} to={[leg * 0.55, dieY + 0.12, 0]} width={0.012 * inside} color="#e8c34a" />}
        <Bar from={[leg * 0.55, dieY + 0.12, 0]} to={[leg, dieY + 0.05, 0]} width={0.012 * inside} color="#e8c34a" />

        <sprite ref={halo} position={[0, dieY + 0.08, 0]} renderOrder={1}>
          <spriteMaterial map={parts.halo} transparent opacity={0} depthWrite={false} depthTest={false} toneMapped={false} />
        </sprite>
        <mesh geometry={parts.flange} material={parts.shell} castShadow renderOrder={2} />
        <mesh geometry={parts.capsule} material={parts.shell} castShadow renderOrder={2} />
        {drawn && [parts.outlineFlange, parts.outlineCapsule].map((geometry, i) => (
          <mesh key={i} geometry={geometry}>
            <meshBasicMaterial color="#4a0d14" side={BackSide} />
          </mesh>
        ))}
        <pointLight visible={glow} ref={lamp} position={[0, shape.height + 0.12, 0.25]} color={LED_COLORS[color].lamp} intensity={0} distance={4} decay={1.6} />
      </group>
    </group>
  );
});
