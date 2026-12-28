import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import SceneCanvas from "../../../../../../components/media/SceneCanvas";
import { OrbitControls } from "@react-three/drei";
import type { Group } from "three";
import type { ToolId } from "../../../../../../content/garden/chapters/types";
import { prefersReducedMotion } from "../../../circuit3d/calm";
import ToolModel from "./ToolModel";

const POP_S = 0.7;

/** Crește de la nimic, trece puțin peste mărimea lui și se așază. */
function popScale(t: number): number {
  const back = 1.7;
  const p = Math.min(1, t) - 1;
  return 1 + (back + 1) * p ** 3 + back * p ** 2;
}

function PopIn({ still, children }: { still: boolean; children: React.ReactNode }) {
  const group = useRef<Group>(null);
  const time = useRef(0);
  useFrame((_, dt) => {
    if (still || !group.current || time.current > POP_S) return;
    time.current += Math.min(dt, 0.05);
    group.current.scale.setScalar(Math.max(0.001, popScale(time.current / POP_S)));
  });
  return (
    <group ref={group} scale={still ? 1 : 0.001}>
      {children}
    </group>
  );
}

/** Instrumentul se învârte singur; cu degetul îl întorci cum vrei. */
export default function ToolStage({ tool }: { tool: ToolId }) {
  const still = useMemo(prefersReducedMotion, []);
  return (
    <SceneCanvas camera={{ position: [0, 0.9, 5.4], fov: 32 }} frameloop={still ? "demand" : "always"}>
      <hemisphereLight args={["#ffffff", "#8a93b8", 1.7]} />
      <directionalLight position={[3, 5, 4]} intensity={2.4} />
      <directionalLight position={[-4, 2, -3]} intensity={1.2} color="#ffe2a0" />
      <PopIn still={still}>
        <ToolModel tool={tool} />
      </PopIn>
      <OrbitControls enablePan={false} enableZoom={false} autoRotate={!still} autoRotateSpeed={2.4} minPolarAngle={0.7} maxPolarAngle={1.75} />
    </SceneCanvas>
  );
}
