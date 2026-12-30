import { useEffect, useMemo, useRef } from "react";
import { Color, type LineBasicMaterial, type MeshBasicMaterial, type MeshLambertMaterial } from "three";
import { COUNTIES } from "../../../content/romania/counties";
import { buildCounty, glowTexture } from "./countyShapes";
import Curtain, { shine, type CurtainMaterial } from "./Curtain";
import { LEVELS } from "./influence";
import { useGrowth } from "./useGrowth";

export const SLAB = 0.22;

const EMPTY = new Color("#2a2046");
const PLAYED = new Color("#4a2fa3");
const HOME = new Color("#6e4d10");

interface Parts {
  body: MeshLambertMaterial | null;
  glow: MeshBasicMaterial | null;
  line: LineBasicMaterial | null;
  curtain: CurtainMaterial | null;
}

/** Județele, cu lumina care se ridică de pe graniță după influență: abia vizibilă la primul meci. */
export default function CountySlabs({ amounts, home, selected, inside }: {
  amounts: number[];
  home: string | null;
  selected: string | null;
  /** Județul deschis: celelalte se sting, iar vălul lui coboară, ca să se vadă școlile */
  inside: string | null;
}) {
  const shapes = useMemo(() => COUNTIES.map(buildCounty), []);
  const light = useMemo(glowTexture, []);
  useEffect(() => () => {
    shapes.forEach((shape) => Object.values(shape).forEach((geometry) => geometry.dispose()));
    light.dispose();
  }, [shapes, light]);

  const parts = useRef<Parts[]>(COUNTIES.map(() => ({ body: null, glow: null, line: null, curtain: null })));
  const targets = useMemo(() => [
    ...amounts,
    ...COUNTIES.map(({ code }) => (inside && code !== inside ? 0.25 : 1)),
    ...COUNTIES.map(() => (inside ? 0.25 : 1)),
  ], [amounts, inside]);
  useGrowth(targets, (values) => COUNTIES.forEach(({ code }, i) => {
    const [value, lit, tall] = [values[i], values[i + COUNTIES.length], values[i + 2 * COUNTIES.length]];
    const { body, glow, line, curtain } = parts.current[i];
    if (!body || !glow || !line || !curtain) return;
    const isHome = code === home;
    const begun = Math.min(1, value);
    const share = value / LEVELS.length;
    body.color.lerpColors(EMPTY, isHome ? HOME : PLAYED, begun * (0.12 + 0.3 * share));
    glow.opacity = begun * (0.05 + 0.4 * share) * lit;
    line.opacity = Math.max(isHome ? 0.6 : 0.28, begun * (0.4 + 0.35 * share)) * lit;
    shine(curtain, value, lit, tall);
  }), home);

  return COUNTIES.map(({ code }, i) => {
    const isSelected = code === selected;
    const color = code === home ? "#fbbf24" : "#a78bfa";
    const part = parts.current[i];
    return (
      <group key={code}>
        <mesh geometry={shapes[i].slab} scale-z={SLAB}>
          <meshLambertMaterial
            ref={(node) => { part.body = node; }}
            transparent
            opacity={inside && code !== inside ? 0.35 : amounts[i] > 0 || isSelected || code === home ? 1 : 0.6}
            emissive={isSelected && !inside ? "#6d4fc2" : "#000000"}
            emissiveIntensity={0.45}
          />
        </mesh>
        <mesh geometry={shapes[i].top} position-z={0.004} renderOrder={1}>
          <meshBasicMaterial
            ref={(node) => { part.glow = node; }}
            color={color}
            alphaMap={light}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
        <lineLoop geometry={shapes[i].border} position-z={code === inside ? 0 : 0.01} renderOrder={2}>
          <lineBasicMaterial ref={(node) => { part.line = node; }} color={isSelected ? "#ffffff" : color} transparent opacity={0.28} depthTest={code !== inside} />
        </lineLoop>
        <Curtain
          geometry={shapes[i].curtain}
          color={color}
          refer={(material) => { part.curtain = material; }}
        />
      </group>
    );
  });
}
