import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type DirectionalLight, type HemisphereLight } from "three";
import { useCalm } from "./calm";

/** Masa și lumina ei, aceleași în toate probele, ca piesele să fie comparate în locul în care vor sta. */

export const WOOD = "#b98a5c";

/** Scânduri desenate din cod: un singur desen mic, repetat. */
function woodTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let plank = 0; plank < 4; plank++) {
    const x = plank * 128;
    ctx.fillStyle = `hsl(${28 + random() * 4} 40% ${53 + random() * 6}%)`;
    ctx.fillRect(x, 0, 128, 512);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = `rgba(92,56,26,${0.04 + random() * 0.09})`;
      ctx.fillRect(x + random() * 126, 0, 1 + random() * 2, 512);
    }
    ctx.fillStyle = "rgba(60,34,14,.45)";
    ctx.fillRect(x, 0, 2, 512);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(9, 9);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function Table() {
  const wood = useMemo(woodTexture, []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[60, 60]} />
      <meshStandardMaterial map={wood} roughness={0.8} />
    </mesh>
  );
}

/** `evening`: se face seară, lin. `wide`: umbre și pe masa mare, nu doar în jurul mijlocului. */
export function StageLights({ evening = false, wide = false }: { evening?: boolean; wide?: boolean }) {
  const reach = wide ? 10 : 4.5;
  const map = wide ? 2048 : 1024;
  const sky = useRef<HemisphereLight>(null);
  const lamp = useRef<DirectionalLight>(null);
  useCalm(evening ? 1 : 0, (dark) => {
    if (sky.current) sky.current.intensity = 1.25 * (1 - 0.68 * dark);
    if (lamp.current) lamp.current.intensity = 1.7 * (1 - 0.8 * dark);
  });
  return (
    <>
      <hemisphereLight ref={sky} args={["#fff4e2", "#8a6a4a", 1.25]} />
      <directionalLight ref={lamp} position={[-3.5, 8, 3]} intensity={1.7} castShadow shadow-mapSize={[map, map]} shadow-bias={-0.0006} shadow-normalBias={0.02}>
        <orthographicCamera attach="shadow-camera" args={[-reach, reach, reach, -reach, 1, 18]} />
      </directionalLight>
    </>
  );
}

/** Cadre pe secundă, pentru `?fps`. */
export function FpsMeter({ output }: { output: RefObject<HTMLElement | null> }) {
  const count = useRef({ frames: 0, since: 0 });
  useFrame(() => {
    const now = performance.now();
    count.current.frames += 1;
    if (now - count.current.since < 500) return;
    if (output.current && count.current.since) {
      output.current.textContent = `${Math.round((count.current.frames * 1000) / (now - count.current.since))} cadre/s`;
    }
    count.current = { frames: 0, since: now };
  });
  return null;
}
