import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, type Group } from "three";
import { POT_BOTTOM } from "../lab/labModels";
import { SOIL_EDGE } from "../lab/soilGround";
import { Crumbs, PhMeter, Trowel, WateringCan } from "./handModels";
import type { Hand } from "./useHand";
import { depthAt, useHandPoint } from "./useHandPoint";

export interface HandSpot {
  id: string;
  x: number;
}

type Pouring = "soil" | "water";

/** Înclinarea la turnat și unde ajunge atunci vârful, față de mijlocul obiectului */
const TILT = 0.75;
const SPOUT: Record<Pouring, { x: number; y: number }> = { soil: { x: -0.025, y: -0.02 }, water: { x: -0.067, y: -0.031 } };
/** Vârful trebuie să fie peste buză, ca să nu torni pe lângă */
const ABOVE_RIM = 0.018;
/** Cât de departe de mijlocul sacului mai prinde pH-metrul */
const NEAR_SACK = 0.085;
const FOLLOW_S = 0.05;

/** Ce torni (pământ, apă) sau înfigi (pH-metrul); `onPour` primește secundele cât a curs în ghiveci. */
export default function HandLayer({ hand, spots, floor = 0, soil, onPour }: {
  hand: Hand;
  spots: HandSpot[];
  /** Până unde cade ce torni */
  floor?: number;
  soil: string;
  onPour: (item: Pouring, seconds: number) => void;
}) {
  const pointAt = useHandPoint();
  const group = useRef<Group>(null);
  const stream = useRef<Group>(null);
  const water = useRef<Group>(null);
  const drop = useRef(0);
  const fresh = useRef(true);
  const { item, at, locate } = hand;

  useEffect(() => {
    locate.current = (a) => {
      const p = pointAt(a);
      if (!p || p.y < POT_BOTTOM - 0.02) return null;
      return spots.find((s) => Math.abs(s.x - p.x) < NEAR_SACK)?.id ?? null;
    };
    return () => {
      locate.current = () => null;
    };
  }, [locate, pointAt, spots]);

  useEffect(() => {
    fresh.current = true;
  }, [item]);

  const pours = item === "soil" || item === "water";
  useFrame((_, frameDt) => {
    const g = group.current;
    if (!g || !item) return;
    const dt = Math.min(frameDt, 0.1);
    const spout = pours ? SPOUT[item] : { x: 0, y: 0 };
    const pointer = at.current && pointAt(at.current);
    // Fără deget pe ecran, obiectul lucrează singur deasupra primului ghiveci
    const x = pointer ? pointer.x : spots[0].x - spout.x;
    const y = pointer ? pointer.y : 0.045 - spout.y;
    const z = pours ? depthAt(y + spout.y, 0.012) : 0.03;
    const t = fresh.current ? 1 : 1 - Math.exp(-dt / FOLLOW_S);
    fresh.current = false;
    g.position.set(MathUtils.lerp(g.position.x, x, t), MathUtils.lerp(g.position.y, y, t), MathUtils.lerp(g.position.z, z, t));
    g.visible = true;
    if (!pours) return;
    const tip = { x: g.position.x + spout.x, y: g.position.y + spout.y };
    const over = Math.abs(tip.x) < SOIL_EDGE - 0.004 && tip.y > ABOVE_RIM;
    g.rotation.z = MathUtils.lerp(g.rotation.z, over ? TILT : 0, 1 - Math.exp(-dt / 0.09));
    const flows = over && g.rotation.z > 0.5;
    if (stream.current) {
      stream.current.visible = flows;
      stream.current.position.set(tip.x, tip.y, g.position.z);
      drop.current = tip.y - floor;
      water.current?.scale.set(1, drop.current, 1);
    }
    if (flows) onPour(item, dt);
  });

  if (!item || item === "finger" || item === "bean") return null;
  return (
    <>
      <group ref={group} visible={false}>
        {item === "water" ? <WateringCan /> : item === "soil" ? <Trowel soil={soil} /> : <PhMeter />}
      </group>
      <group ref={stream} visible={false}>
        {item === "water" ? (
          <group ref={water}>
            <mesh position={[0, -0.5, 0]}>
              <cylinderGeometry args={[0.0022, 0.003, 1, 8]} />
              <meshStandardMaterial color="#5fb4f2" transparent opacity={0.85} roughness={0.1} />
            </mesh>
          </group>
        ) : (
          <Crumbs color={soil} drop={() => drop.current} />
        )}
      </group>
    </>
  );
}
