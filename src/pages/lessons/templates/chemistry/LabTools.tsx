import { useEffect, useMemo, type Ref } from "react";
import { BoxGeometry, CanvasTexture, CatmullRomCurve3, DoubleSide, SRGBColorSpace, Vector2, Vector3, type Group } from "three";
import { JAR, TAP_REACH, TILE } from "./labLayout";

/** Obiectele de pe masă: placa pe care tai, borcanul, cuțitul, cleștele, ochelarii, sticluța și robinetul. */

const Steel = ({ rough = 0.26 }: { rough?: number }) => <meshStandardMaterial color="#eef2f5" metalness={0.85} roughness={rough} envMapIntensity={1.5} />;
const Glass = ({ tint = "#dff2f5", opacity = 0.24 }: { tint?: string; opacity?: number }) => (
  <meshStandardMaterial color={tint} transparent opacity={opacity} roughness={0.06} metalness={0.1} envMapIntensity={1.8} depthWrite={false} side={DoubleSide} />
);

export function Tile() {
  return (
    <group position={[TILE.x, 0, TILE.z]}>
      <mesh position-y={TILE.y / 2} castShadow receiveShadow>
        <boxGeometry args={[TILE.width, TILE.y, TILE.depth]} />
        <meshStandardMaterial color="#e9eceb" roughness={0.35} envMapIntensity={0.5} />
      </mesh>
      <mesh position-y={TILE.y + 0.012} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[7.4, 4.8]} />
        <meshStandardMaterial color="#d9d3c1" roughness={1} envMapIntensity={0.3} />
      </mesh>
    </group>
  );
}

function labelTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fbfaf5";
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = "#c2321d";
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillStyle = "#1d1730";
  ctx.textAlign = "center";
  ctx.font = "800 120px system-ui, sans-serif";
  ctx.fillText("Na", 256, 140);
  ctx.font = "600 50px system-ui, sans-serif";
  ctx.fillText("sodiu, în ulei", 256, 212);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function Jar() {
  const label = useMemo(labelTexture, []);
  useEffect(() => () => label.dispose(), [label]);
  const wall = useMemo(
    () => [[0, 0.02], [JAR.radius - 0.2, 0.02], [JAR.radius, 0.25], [JAR.radius, JAR.height - 0.9], [JAR.radius - 0.25, JAR.height - 0.5], [JAR.radius - 0.25, JAR.height]].map(([x, y]) => new Vector2(x, y)),
    [],
  );
  return (
    <group position={[JAR.x, 0, JAR.z]}>
      <mesh position-y={JAR.oil / 2 + 0.1} renderOrder={3}>
        <cylinderGeometry args={[JAR.radius - 0.12, JAR.radius - 0.12, JAR.oil - 0.2, 40]} />
        <meshStandardMaterial color="#e6b93f" transparent opacity={0.3} roughness={0.1} depthWrite={false} />
      </mesh>
      <mesh renderOrder={4}>
        <latheGeometry args={[wall, 48]} />
        <Glass opacity={0.26} />
      </mesh>
      <mesh position-y={JAR.height} rotation-x={Math.PI / 2} renderOrder={5}>
        <torusGeometry args={[JAR.radius - 0.25, 0.1, 10, 48]} />
        <Glass opacity={0.6} />
      </mesh>
      <mesh position-y={1.35} renderOrder={6}>
        <cylinderGeometry args={[JAR.radius + 0.03, JAR.radius + 0.03, 1.9, 32, 1, true, -0.85, 1.7]} />
        <meshStandardMaterial map={label} roughness={0.8} envMapIntensity={0.4} />
      </mesh>
    </group>
  );
}

/** Tăișul e la y = 0, de-a lungul lui z; mânerul vine spre tine. */
export function Knife({ ref }: { ref: Ref<Group> }) {
  const blade = useMemo(() => {
    const shape = new BoxGeometry(0.12, 1.5, 4.8, 1, 1, 12);
    const at = shape.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const low = at.getY(i) < 0;
      if (low) at.setX(i, at.getX(i) * 0.08);
      // Vârful lamei e rotunjit în sus
      const tip = Math.max(0, (-at.getZ(i) - 1.3) / 1.1);
      if (low) at.setY(i, at.getY(i) + tip * tip * 1.1);
    }
    shape.computeVertexNormals();
    return shape;
  }, []);
  useEffect(() => () => blade.dispose(), [blade]);
  return (
    <group ref={ref}>
      <mesh geometry={blade} position={[0, 0.75, 0.2]} castShadow>
        <Steel rough={0.2} />
      </mesh>
      <mesh position={[0, 1.05, 4.3]} rotation-x={Math.PI / 2} scale={[0.6, 1, 1]} castShadow>
        <capsuleGeometry args={[0.46, 2.6, 8, 20]} />
        <meshStandardMaterial color="#23323a" roughness={0.55} />
      </mesh>
    </group>
  );
}

/** Cele două brațe; `poseTongs` le deschide și le închide. */
export function Tongs({ ref }: { ref: Ref<Group> }) {
  return (
    <group ref={ref}>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position-y={4.6} castShadow>
            <boxGeometry args={[0.36, 9.4, 0.09]} />
            <Steel />
          </mesh>
          <mesh position={[0, 0.25, s * -0.05]}>
            <boxGeometry args={[0.4, 0.75, 0.07]} />
            <Steel rough={0.6} />
          </mesh>
        </group>
      ))}
      <mesh position-y={9.35} castShadow>
        <boxGeometry args={[0.4, 0.9, 0.26]} />
        <Steel />
      </mesh>
    </group>
  );
}

/** `gap` = de la mijloc până la un braț, la vârf; sus brațele sunt mereu lipite. */
export function poseTongs(group: Group, gap: number) {
  [-1, 1].forEach((s, i) => {
    const arm = group.children[i];
    arm.position.z = s * gap;
    arm.rotation.x = -s * Math.atan(gap / 9.2);
  });
}

/** Sticluța rămâne pe masă; pipeta (`dropper`) pleacă la pahar. */
export function Bottle({ dropper }: { dropper: Ref<Group> }) {
  return (
    <>
      <mesh position-y={1.6} castShadow>
        <cylinderGeometry args={[1.15, 1.15, 3.2, 32]} />
        <meshStandardMaterial color="#7a3d12" roughness={0.16} envMapIntensity={1.4} />
      </mesh>
      <mesh position-y={3.45}>
        <cylinderGeometry args={[0.5, 1.12, 0.6, 32]} />
        <meshStandardMaterial color="#7a3d12" roughness={0.16} envMapIntensity={1.4} />
      </mesh>
      <mesh position-y={1.5}>
        <cylinderGeometry args={[1.17, 1.17, 1.5, 32, 1, true, -1, 2]} />
        <meshStandardMaterial color="#fbfaf5" roughness={0.8} envMapIntensity={0.4} />
      </mesh>
      <mesh position={[0, 1.5, 1.19]}>
        <circleGeometry args={[0.36, 24]} />
        <meshBasicMaterial color="#e0409a" />
      </mesh>
      {/* Vârful pipetei e la y = 0 */}
      <group ref={dropper} position-y={1.1}>
        <mesh position-y={1.4}>
          <cylinderGeometry args={[0.16, 0.07, 2.8, 14]} />
          <Glass opacity={0.6} />
        </mesh>
        <mesh position-y={2.95} castShadow>
          <cylinderGeometry args={[0.58, 0.58, 0.55, 24]} />
          <meshStandardMaterial color="#1d2529" roughness={0.6} />
        </mesh>
        <mesh position-y={3.75} castShadow>
          <capsuleGeometry args={[0.32, 0.75, 8, 18]} />
          <meshStandardMaterial color="#30393e" roughness={0.75} />
        </mesh>
      </group>
    </>
  );
}

/** Robinet cu gât de lebădă. Se rotește în jurul coloanei, ca să nu stea deasupra reacției. */
export function Tap({ ref, height }: { ref: Ref<Group>; height: number }) {
  const neck = useMemo(() => {
    const half = TAP_REACH / 2;
    const arc = Array.from({ length: 13 }, (_, i) => Math.PI * (1 - i / 12)).map((a) => new Vector3(half + half * Math.cos(a), height + 0.8 + 2.9 * Math.sin(a), 0));
    return new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0, height * 0.5, 0), ...arc, new Vector3(TAP_REACH, height, 0)], false, "centripetal");
  }, [height]);
  return (
    <group ref={ref}>
      <mesh castShadow>
        <tubeGeometry args={[neck, 60, 0.32, 14]} />
        <Steel rough={0.18} />
      </mesh>
      <mesh position-y={0.4} castShadow>
        <cylinderGeometry args={[0.8, 0.95, 0.8, 32]} />
        <Steel rough={0.3} />
      </mesh>
    </group>
  );
}

