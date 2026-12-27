import { useEffect, useRef, type RefObject } from "react";
import { invalidate, useFrame, useThree } from "@react-three/fiber";
import { MathUtils, type PerspectiveCamera } from "three";
import { applyView, type Insets, type Size, type View } from "../view";

/** Camera, cu locul lăsat de interfață: când textul crește, scena se mută lin, nu sare. */
export default function LessonRig({ view, target, insets, fit, onFrame }: { view: RefObject<View>; target: Insets; insets: RefObject<Insets>; fit?: Size["fit"]; onFrame: () => void }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const ready = useRef(false);
  useEffect(() => invalidate(), [target]);
  useFrame(({ size }, dt) => {
    const now = insets.current;
    const k = ready.current ? 1 - Math.exp(-9 * Math.min(dt, 0.05)) : 1;
    // Prima măsurătoare se aplică direct
    if (target.top > 0) ready.current = true;
    const next = { top: MathUtils.lerp(now.top, target.top, k), bottom: MathUtils.lerp(now.bottom, target.bottom, k) };
    const near = Math.abs(next.top - target.top) + Math.abs(next.bottom - target.bottom) < 0.5;
    insets.current = near ? target : next;
    applyView(camera, view.current, { ...size, insets: insets.current, fit });
    if (!near) invalidate();
  }, -2);
  // La urmă, după ce s-au mișcat toate: etichetele HTML urmează scena.
  useFrame(onFrame, -0.5);
  return null;
}
