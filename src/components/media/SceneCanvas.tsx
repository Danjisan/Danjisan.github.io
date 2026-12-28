import { useMemo, useState } from "react";
import { Canvas, useFrame, type CanvasProps } from "@react-three/fiber";
import { createResolutionGovernor, levelsFor } from "./resolutionGovernor";

/** Ora cadrului curent, aceeași pe care o primește `requestAnimationFrame` */
const frameTime = () => Number(document.timeline.currentTime ?? performance.now());

/** Măsoară cât durează fiecare cadru desenat. Pauzele dintre cadre, la scenele desenate la cerere, nu se pun. */
function FrameWatch({ onCap }: { onCap: (cap: number) => void }) {
  const next = useMemo(() => createResolutionGovernor(levelsFor(window.devicePixelRatio)), []);
  useFrame(() => {
    const began = frameTime();
    requestAnimationFrame((now) => {
      const cap = next(now - began);
      if (cap !== null) onCap(cap);
    });
  });
  return null;
}

/** `Canvas` pentru toate scenele: pe dispozitivele lente scade singur rezoluția, ca mișcarea să rămână lină. */
export default function SceneCanvas({ children, ...props }: Omit<CanvasProps, "dpr">) {
  const [cap, setCap] = useState(2);
  return (
    <Canvas {...props} dpr={[1, cap]}>
      <FrameWatch onCap={setCap} />
      {children}
    </Canvas>
  );
}
