import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, type Group } from "three";
import { HOLE_DEPTH, HOLE_X, SOIL_EDGE } from "../lab/soilGround";
import { Finger } from "./handModels";
import type { Hand } from "./useHand";
import { depthAt, useHandPoint } from "./useHandPoint";

/** Din câte apăsări iese gropița */
const POKES = 4;
/** Cât ridici degetul ca să poți apăsa din nou (m) */
const LIFT = 0.012;
/** Cât împingi pământul în total ca să acoperi bobul (m) */
const PUSH = 0.24;
const SURFACE = 0.003;
const TOUCHING = 0.02;
const FOLLOW_S = 0.035;
/** O apăsare sau o trecere făcută singură, după o atingere (s) */
const AUTO_S = { dig: 0.6, cover: 0.9 };

/**
 * Degetul în ghiveci. „dig”: fiecare apăsare adâncește puțin gropița, apoi trebuie să-l ridici.
 * „cover”: îl plimbi pe pământ dintr-o parte în alta și împingi grămăjoarele peste bob.
 */
export default function DigLayer({ hand, mode, onProgress, onFinish }: {
  hand: Hand;
  mode: "dig" | "cover";
  /** 0..1 */
  onProgress: (done: number) => void;
  /** Ultima apăsare s-a terminat, iar degetul s-a ridicat */
  onFinish: () => void;
}) {
  const pointAt = useHandPoint();
  const group = useRef<Group>(null);
  const done = useRef(0);
  const stroke = useRef(1 / POKES);
  /** Degetul a intrat pe sus, peste buză; până atunci trece prin fața ghiveciului */
  const inside = useRef(false);
  const lastX = useRef<number | null>(null);
  const auto = useRef(0);
  const fresh = useRef(true);
  const finished = useRef(false);
  const { item, at, release } = hand;
  const held = item === "finger";

  useEffect(() => {
    fresh.current = true;
    inside.current = false;
    lastX.current = null;
    auto.current = 0;
    stroke.current = 1 / POKES;
  }, [held]);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    release();
    onFinish();
  };

  useFrame((_, frameDt) => {
    if (finished.current) return;
    if (!held) {
      if (done.current >= 1) finish();
      return;
    }
    const g = group.current;
    if (!g) return;
    const dt = Math.min(frameDt, 0.1);
    let x: number;
    let y: number;
    if (at.current) {
      const p = pointAt(at.current);
      if (!p) return;
      ({ x, y } = p);
    } else {
      auto.current = Math.min(1, auto.current + dt / AUTO_S[mode]);
      const wave = Math.sin(Math.PI * auto.current);
      x = mode === "dig" ? HOLE_X : HOLE_X + 0.042 * Math.cos(2 * Math.PI * auto.current);
      y = mode === "dig" ? 0.03 - 0.08 * wave : SURFACE;
      inside.current = true;
    }
    if (Math.abs(x) < SOIL_EDGE && y > 0.012) inside.current = true;
    else if (Math.abs(x) > SOIL_EDGE + 0.03) inside.current = false;

    const before = done.current;
    let floor = -Infinity;
    if (inside.current) {
      x = MathUtils.clamp(x, -SOIL_EDGE + 0.009, SOIL_EDGE - 0.009);
      floor = SURFACE;
      if (mode === "dig" && Math.abs(x - HOLE_X) < 0.026) {
        floor = SURFACE - (HOLE_DEPTH - 0.002) * done.current;
        if (y > floor + LIFT) stroke.current = 1 / POKES;
        if (y < floor && stroke.current > 0) {
          const dig = Math.min(stroke.current, dt * 1.5, 1 - done.current);
          stroke.current -= dig;
          done.current = Math.min(1, done.current + dig);
          if (done.current > 0.999) done.current = 1;
          floor = SURFACE - (HOLE_DEPTH - 0.002) * done.current;
        }
        // În gropiță, pereții țin degetul aproape de mijloc
        if (y < SURFACE) x = HOLE_X + MathUtils.clamp(x - HOLE_X, -0.005, 0.005);
      }
      if (mode === "cover") {
        if (y < TOUCHING && lastX.current !== null && Math.abs(x - HOLE_X) < 0.06) {
          done.current = Math.min(1, done.current + Math.min(0.03, Math.abs(x - lastX.current)) / PUSH);
        }
        lastX.current = y < TOUCHING ? x : null;
      }
    }
    const low = Math.max(y, floor);
    const t = fresh.current ? 1 : 1 - Math.exp(-dt / FOLLOW_S);
    fresh.current = false;
    g.position.x = MathUtils.lerp(g.position.x, x, t);
    g.position.y = Math.max(floor, MathUtils.lerp(g.position.y, low, t));
    g.position.z = MathUtils.lerp(g.position.z, inside.current ? 0.004 : depthAt(low), t);
    g.visible = true;
    if (done.current !== before) onProgress(done.current);

    const raised = mode === "cover" || y > SURFACE;
    if (done.current >= 1 && raised) finish();
    else if (!at.current && auto.current >= 1) release();
  });

  if (!held) return null;
  return (
    <group ref={group} visible={false}>
      <group rotation={[0, 0, mode === "cover" ? -0.5 : 0]}>
        <Finger />
      </group>
    </group>
  );
}
