import { useRef } from "react";
import { OrbitControls } from "@react-three/drei";
import type { ComponentRef } from "react";
import type { Vector3 } from "three";

/** Până unde se poate plimba privirea: grădina și masa de lângă ea */
const LOW = { x: -1.9, y: 0.2, z: -2.2 };
const HIGH = { x: 0.9, y: 0.45, z: 1.7 };
const SIDEWAYS = 1.2;

/** După intro, elevul se uită singur prin grădină: un deget rotește, două apropie și mută. */
export default function LookAround({ from }: { from: Vector3 }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const keepInside = () => {
    const c = controls.current;
    if (!c) return;
    const { x, y, z } = c.target;
    c.target.set(
      Math.min(HIGH.x, Math.max(LOW.x, x)),
      Math.min(HIGH.y, Math.max(LOW.y, y)),
      Math.min(HIGH.z, Math.max(LOW.z, z)),
    );
    // Camera se mută odată cu ținta, altfel la margine s-ar roti
    c.object.position.x += c.target.x - x;
    c.object.position.y += c.target.y - y;
    c.object.position.z += c.target.z - z;
  };
  // Mai aproape sau mai jos de limitele astea, camera ar intra printre frunze
  return (
    <OrbitControls
      ref={controls}
      target={from}
      onChange={keepInside}
      screenSpacePanning={false}
      minDistance={1.5}
      maxDistance={4.3}
      minAzimuthAngle={-SIDEWAYS}
      maxAzimuthAngle={SIDEWAYS}
      minPolarAngle={0.5}
      maxPolarAngle={1.22}
      rotateSpeed={0.6}
      zoomSpeed={0.7}
    />
  );
}
