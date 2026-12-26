import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Euler, MathUtils, Quaternion, Vector3, type Mesh } from "three";
import { useBean } from "../intro/PlantingSpot";
import type { SeedCoat } from "../lab/plantShape";
import { BEAN_RADIUS, HOLE_X, SOIL_EDGE, fall, inHole, slideTo, type FallingBean, type Point } from "../lab/soilGround";
import type { Hand } from "./useHand";
import { depthAt, useHandPoint } from "./useHandPoint";

/** În mână e puțin mai mare decât în realitate, ca să se vadă pe telefon */
const HELD_SCALE = 1.6;
const FOLLOW_S = 0.035;
/** Cât zvâcnește mâna îi dă și bobului viteză, dar nu mult (m/s) */
const MAX_THROW = 0.25;
const AUTO_HOLD_S = 0.45;
const REST_SPEED = 0.012;
const REST_S = 0.18;
const FALL_LIMIT_S = 3;
const SETTLE_S = 0.18;

const HELD_TURN = new Quaternion().setFromEuler(new Euler(0.3, 0.4, 0.3));
/** `useBean` întoarce bobul cu lungimea pe X; planta îl ține ca în model */
const FROM_MODEL = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2);
const AXIS = new Vector3(0, 0, 1);

type Phase = { kind: "away" } | { kind: "held" } | { kind: "falling"; bean: FallingBean; time: number; still: number } | { kind: "settling"; time: number } | { kind: "done" };

/** Bobul din mână: se lovește de pământ cât îl ții, cade când îi dai drumul și se rostogolește în gropiță. */
export default function BeanLayer({ hand, rest, onPlanted, onMissed }: {
  hand: Hand;
  /** Cum stă bobul în pământ când începe planta */
  rest: SeedCoat;
  onPlanted: () => void;
  onMissed: () => void;
}) {
  const pointAt = useHandPoint();
  const bean = useBean();
  const mesh = useRef<Mesh>(null);
  const phase = useRef<Phase>({ kind: "away" });
  const where = useRef<Point>({ x: 0, y: 0 });
  const speed = useRef<Point>({ x: 0, y: 0 });
  /** A trecut peste buză: de aici se lovește de pământ */
  const inside = useRef(false);
  const auto = useRef(0);
  const { item, at, release } = hand;
  const held = item === "bean";
  const turn = useMemo(() => rest.quaternion.clone().multiply(FROM_MODEL), [rest]);

  useFrame((_, frameDt) => {
    const m = mesh.current;
    if (!m || phase.current.kind === "done") return;
    const dt = Math.min(frameDt, 0.1);
    const p = where.current;

    if (held) {
      const entering = phase.current.kind !== "held";
      if (entering) {
        phase.current = { kind: "held" };
        inside.current = false;
        auto.current = 0;
        m.quaternion.copy(HELD_TURN);
      }
      const goal = at.current ? pointAt(at.current) : { x: HOLE_X, y: 0.06 };
      if (!goal) return;
      if (entering) where.current = { x: goal.x, y: goal.y };
      else {
        const t = 1 - Math.exp(-dt / FOLLOW_S);
        const next = { x: p.x + (goal.x - p.x) * t, y: p.y + (goal.y - p.y) * t };
        if (!inside.current && Math.abs(next.x) < SOIL_EDGE - BEAN_RADIUS && next.y > 0.02) inside.current = true;
        // Dacă urcă iar peste buză și iese în lateral, e din nou în fața ghiveciului
        if (inside.current && Math.abs(p.x) > SOIL_EDGE + 0.015) inside.current = false;
        where.current = inside.current ? slideTo(p, next) : next;
        speed.current = { x: (where.current.x - p.x) / Math.max(dt, 1e-3), y: (where.current.y - p.y) / Math.max(dt, 1e-3) };
      }
      if (!at.current) {
        auto.current += dt;
        if (auto.current > AUTO_HOLD_S) release();
      }
    } else if (phase.current.kind === "held") {
      if (!inside.current) {
        phase.current = { kind: "away" };
        onMissed();
      } else {
        const cap = (v: number) => MathUtils.clamp(v, -MAX_THROW, MAX_THROW);
        phase.current = { kind: "falling", bean: { ...p, vx: cap(speed.current.x), vy: cap(speed.current.y) }, time: 0, still: 0 };
      }
    } else if (phase.current.kind === "falling") {
      const f = phase.current;
      f.bean = fall(f.bean, dt);
      f.time += dt;
      const v = Math.hypot(f.bean.vx, f.bean.vy);
      f.still = v < REST_SPEED ? f.still + dt : 0;
      where.current = { x: f.bean.x, y: f.bean.y };
      m.quaternion.premultiply(new Quaternion().setFromAxisAngle(AXIS, (-f.bean.vx * dt) / BEAN_RADIUS));
      if (f.still > REST_S || f.time > FALL_LIMIT_S || f.bean.y < -0.1) {
        if (inHole(f.bean)) phase.current = { kind: "settling", time: 0 };
        else {
          phase.current = { kind: "away" };
          onMissed();
        }
      }
    } else if (phase.current.kind === "settling") {
      const s = phase.current;
      s.time += dt;
      const t = Math.min(1, s.time / SETTLE_S);
      m.position.lerp(rest.position, t);
      m.quaternion.slerp(turn, t);
      m.scale.setScalar(MathUtils.lerp(m.scale.x, 1, t));
      if (t === 1) {
        phase.current = { kind: "done" };
        onPlanted();
      }
      return;
    }

    m.visible = phase.current.kind !== "away";
    const { x, y } = where.current;
    m.position.set(x, y, inside.current ? 0.006 : depthAt(y, 0.006));
    // Coborând în gropiță, ajunge la mărimea lui adevărată
    m.scale.setScalar(MathUtils.mapLinear(MathUtils.clamp(y, -0.02, 0.03), -0.02, 0.03, 1.1, HELD_SCALE));
  });

  return <mesh ref={mesh} geometry={bean.geometry} material={bean.material} visible={false} />;
}
