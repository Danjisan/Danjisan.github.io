import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Sprite } from "three";
import { prefersReducedMotion } from "../calm";
import { haloTexture } from "../pieces/ledMaterials";

/** Fumul subțire al LED-ului ars: câteva rotocoale moi, care urcă încet și se pierd. Pornește când apare în scenă. */

const PUFFS = 7;
const EVERY_S = 0.28;
const LIFE_S = 2;

export default function Smoke() {
  const group = useRef<Group>(null);
  const time = useRef(0);
  const soft = useMemo(() => haloTexture(false), []);
  useEffect(() => () => soft.dispose(), [soft]);
  useFrame(({ invalidate }, dt) => {
    if (!group.current || prefersReducedMotion() || time.current > PUFFS * EVERY_S + LIFE_S) return;
    time.current += Math.min(dt, 0.05);
    group.current.children.forEach((child, i) => {
      const puff = child as Sprite;
      const age = (time.current - i * EVERY_S) / LIFE_S;
      puff.visible = age > 0 && age < 1;
      if (!puff.visible) return;
      puff.position.set(0.45 * age * age + Math.sin(age * 4 + i * 1.7) * 0.12 * age, age * 1.05, 0);
      puff.scale.setScalar(0.3 + age * 0.75);
      puff.material.opacity = 0.75 * Math.min(1, age * 6) * (1 - age);
    });
    invalidate();
  });
  return (
    <group ref={group}>
      {Array.from({ length: PUFFS }, (_, i) => (
        <sprite key={i} visible={false} renderOrder={6}><spriteMaterial map={soft} color="#4c4a4d" transparent opacity={0} depthWrite={false} /></sprite>
      ))}
    </group>
  );
}
