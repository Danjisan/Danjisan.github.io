import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture,
  Color,
  DoubleSide,
  InstancedMesh,
  LatheGeometry,
  Object3D,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type Sprite,
  type Texture,
} from "three";
import { clamp01 } from "../engine/curves";
import BeanField, { simplePod, type PlantSpot } from "./BeanField";
import { ease } from "./introTimeline";
import { BEAN_SCALE, useBean } from "./PlantingSpot";
import { hash, noise } from "./soil";

/** Masa de lemn de lângă grădină: boabele uscate pe pânză, oala care aburește și ghiveciul în care răsar altele. */

const TOP = 0.42;
export const BENCH_AT = new Vector3(-1.9, 0, -0.55);
/** Mijlocul lucrurilor de pe masă, pentru cameră */
export const BENCH_LOOK = BENCH_AT.clone().add(new Vector3(0, TOP + 0.06, 0.02));

const POT = new Vector3(-0.095, TOP, -0.075);
const POT_RADIUS = 0.092;
const SOUP = 0.112;
const CLAY = new Vector3(0.115, TOP, -0.06);
const CLAY_SOIL = 0.083;
const CLOTH = { x: 0.01, z: 0.115, width: 0.3, depth: 0.13 };

const BOARDS = [-0.18, -0.06, 0.06, 0.18];

function drawn(width: number, height: number, paint: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d")!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const woodTexture = () => {
  const texture = drawn(512, 128, (g) => {
    g.fillStyle = "#c99b69";
    g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 90; i++) {
      const y = hash(i, 1, 21) * 128;
      const dark = hash(i, 2, 21) > 0.4;
      g.strokeStyle = dark ? `rgba(110,70,36,${0.1 + 0.3 * hash(i, 3, 21)})` : "rgba(235,200,150,0.25)";
      g.lineWidth = 0.6 + 1.8 * hash(i, 4, 21);
      g.beginPath();
      for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + 9 * (noise(x / 90, y / 30) - 0.5));
      g.stroke();
    }
    for (const [x, y] of [[120, 40], [390, 88]]) {
      for (let r = 9; r > 1; r -= 2) {
        g.strokeStyle = "rgba(90,54,26,0.5)";
        g.beginPath();
        g.ellipse(x, y, r * 1.8, r * 0.8, 0, 0, 7);
        g.stroke();
      }
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
};

const clothTexture = () =>
  drawn(512, 256, (g) => {
    g.fillStyle = "#f3ead9";
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = "rgba(150,130,100,0.10)";
    for (let i = 0; i < 512; i += 4) g.fillRect(i, 0, 1.5, 256);
    for (let i = 0; i < 256; i += 4) g.fillRect(0, i, 512, 1.5);
    g.fillStyle = "#4f7ea6";
    for (const x of [22, 36, 470, 484]) g.fillRect(x, 0, 6, 256);
  });

const steamTexture = () =>
  drawn(64, 64, (g) => {
    const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,255,255,0.9)");
    glow.addColorStop(0.5, "rgba(255,255,255,0.35)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, 64, 64);
  });

const lathe = (points: [number, number][], segments = 40) =>
  new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments);

/** Oala emailată: pereți cu grosime, buză rotunjită, fund pe care se așază */
const potShape = () =>
  lathe([
    [0, 0], [0.078, 0], [0.088, 0.006], [POT_RADIUS, 0.018], [POT_RADIUS, 0.125], [0.096, 0.131], [0.096, 0.136],
    [0.091, 0.138], [0.087, 0.133], [0.086, 0.02], [0, 0.016],
  ]);

const clayShape = () =>
  lathe([
    [0, 0], [0.038, 0], [0.041, 0.004], [0.053, 0.07], [0.059, 0.07], [0.061, 0.074], [0.063, 0.096], [0.06, 0.099],
    [0.055, 0.097], [0.053, 0.08], [0, 0.076],
  ]);

function clothShape() {
  const g = new PlaneGeometry(CLOTH.width, CLOTH.depth, 36, 18).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, clothHeight(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  return g;
}
const clothHeight = (x: number, z: number) => 0.002 + 0.006 * noise(x * 22 + 5, z * 22 + 5);

type Goal = "stay" | "cook" | "plant";
interface BenchBean {
  goal: Goal;
  from: Vector3;
  to: Vector3;
  /** Când sare de pe pânză (s) */
  leaves: number;
  turn: number;
}

const COOKED = 9;
const PLANTED = 2;
const HOP_S = 0.8;
const PLANT_FROM = 1.1;
const BEANS: BenchBean[] = Array.from({ length: 34 }, (_, i) => {
  // Împrăștiate ca să nu se suprapună: pe o grilă puțin strâmbă
  const column = i % 9;
  const row = Math.floor(i / 9);
  const x = -0.115 + column * 0.0285 + 0.012 * (hash(i, 1, 31) - 0.5) + (row % 2 ? 0.012 : 0);
  const z = -0.042 + row * 0.027 + 0.009 * (hash(i, 2, 31) - 0.5);
  const from = new Vector3(CLOTH.x + x, TOP + clothHeight(x, z) + 0.005, CLOTH.z + z);
  const rank = (i * 13) % 34;
  const goal: Goal = rank < COOKED ? "cook" : rank < COOKED + PLANTED ? "plant" : "stay";
  const a = 2.4 * rank;
  const r = 0.022 + 0.045 * hash(i, 3, 31);
  const to =
    goal === "cook"
      ? new Vector3(POT.x + r * Math.cos(a), TOP + SOUP + 0.001, POT.z + r * Math.sin(a))
      : new Vector3(CLAY.x + (rank % 2 ? 0.018 : -0.018), TOP + CLAY_SOIL, CLAY.z + 0.006);
  const leaves = goal === "cook" ? 0.2 + 0.15 * rank : PLANT_FROM + 0.25 * (rank - COOKED);
  return { goal, from, to, leaves, turn: 6.28 * hash(i, 4, 31) };
});

/** Din boabele din ghiveci răsar două plante tinere */
const SPROUTS: PlantSpot[] = [0, 1].map((i) => ({
  variant: i * 2,
  position: new Vector3(BENCH_AT.x + CLAY.x + (i ? 0.018 : -0.018), TOP + CLAY_SOIL - 0.004, BENCH_AT.z + CLAY.z + 0.006),
  turn: i ? 2.2 : 0.3,
  size: i ? 0.62 : 0.74,
  phase: i,
  tint: new Color(1.05, 1.05, 1),
}));

const PODS = [[-0.2, 0.135, 0.5], [-0.215, 0.1, 0.1], [0.215, 0.12, 2.5], [0.2, 0.155, 3.3]];

const o = new Object3D();

/** `time()` = secunde de când a ajuns camera la masă. */
export default function HarvestBench({ time, grain }: { time: () => number; grain: Texture }) {
  const bean = useBean();
  const steam = useRef<(Sprite | null)[]>([]);
  const own = useMemo(
    () => ({
      wood: woodTexture(),
      cloth: clothTexture(),
      steam: steamTexture(),
      pot: potShape(),
      clay: clayShape(),
      linen: clothShape(),
      pod: simplePod(),
    }),
    [],
  );
  const beans = useMemo(() => {
    const mesh = new InstancedMesh(bean.geometry, bean.material, BEANS.length);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }, [bean]);
  useEffect(() => () => Object.values(own).forEach((part) => part.dispose()), [own]);
  useEffect(() => () => void beans.dispose(), [beans]);

  useFrame(({ clock }) => {
    const now = time();
    const s = clock.elapsedTime;
    BEANS.forEach((b, i) => {
      const t = b.goal === "stay" ? 0 : clamp01((now - b.leaves) / HOP_S);
      o.position.lerpVectors(b.from, b.to, t);
      o.position.y += 0.15 * 4 * t * (1 - t);
      o.rotation.set(0.3 * Math.sin(b.turn), b.turn + 2 * t, -2 * Math.PI * t);
      if (t === 1 && b.goal === "cook") o.position.y += 0.0015 * Math.sin(s * 2.4 + b.turn);
      // Bobul plantat intră în pământ
      if (t === 1 && b.goal === "plant") o.position.y -= 0.016 * ease(now, b.leaves + HOP_S, b.leaves + HOP_S + 0.35);
      o.scale.setScalar(BEAN_SCALE);
      o.updateMatrix();
      beans.setMatrixAt(i, o.matrix);
    });
    beans.instanceMatrix.needsUpdate = true;
    steam.current.forEach((puff, i) => {
      if (!puff) return;
      const life = (s * 0.23 + i / steam.current.length) % 1;
      puff.position.set(POT.x + 0.03 * Math.sin(i * 2.3 + life * 4), TOP + 0.13 + 0.24 * life, POT.z + 0.02 * Math.cos(i * 1.7));
      puff.scale.setScalar(0.06 + 0.12 * life);
      puff.material.opacity = 0.55 * Math.sin(Math.PI * life) ** 1.2;
    });
  });

  const sprouting = useMemo(() => () => 0.48 * ease(time(), PLANT_FROM + 0.9, PLANT_FROM + 3), [time]);

  return (
    <>
      <group position={BENCH_AT}>
        {BOARDS.map((z, i) => (
          <mesh key={z} position={[0.006 * (i % 2), TOP - 0.014, z]} castShadow receiveShadow>
            <boxGeometry args={[0.92, 0.028, 0.115]} />
            <meshLambertMaterial map={own.wood} color={["#ffffff", "#e9d8c4", "#fff1de", "#dcc7ae"][i]} />
          </mesh>
        ))}
        {[-0.38, 0.38].map((x) => (
          <group key={x}>
            <mesh position={[x, TOP - 0.05, 0]} castShadow>
              <boxGeometry args={[0.05, 0.045, 0.44]} />
              <meshLambertMaterial map={own.wood} color="#b89873" />
            </mesh>
            {[-0.18, 0.18].map((z) => (
              <mesh key={z} position={[x, TOP / 2 - 0.05, z]} castShadow>
                <boxGeometry args={[0.045, TOP, 0.045]} />
                <meshLambertMaterial map={own.wood} color="#a98862" />
              </mesh>
            ))}
          </group>
        ))}

        <mesh geometry={own.linen} position={[CLOTH.x, TOP, CLOTH.z]} receiveShadow>
          <meshLambertMaterial map={own.cloth} side={DoubleSide} />
        </mesh>
        <primitive object={beans} />
        {PODS.map(([x, z, turn]) => (
          <mesh key={turn} geometry={own.pod} position={[x, TOP + 0.006, z]} rotation={[1.4, 0, turn]} scale={0.1} castShadow>
            <meshLambertMaterial color="#d9bd83" />
          </mesh>
        ))}

        <group position={POT}>
          <mesh geometry={own.pot} castShadow receiveShadow>
            <meshStandardMaterial color="#c2452f" roughness={0.28} side={DoubleSide} />
          </mesh>
          <mesh position={[0, 0.137, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.0935, 0.0035, 8, 48]} />
            <meshStandardMaterial color="#5c2018" roughness={0.35} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * POT_RADIUS, 0.1, 0]} rotation={[Math.PI / 2, 0, side > 0 ? -Math.PI / 2 : Math.PI / 2]} castShadow>
              <torusGeometry args={[0.026, 0.0055, 8, 20, Math.PI]} />
              <meshStandardMaterial color="#5c2018" roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[0, SOUP, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[0.0875, 40]} />
            <meshStandardMaterial color="#c9762f" roughness={0.25} />
          </mesh>
        </group>
        {Array.from({ length: 6 }, (_, i) => (
          <sprite key={i} ref={(puff) => void (steam.current[i] = puff)}>
            <spriteMaterial map={own.steam} transparent depthWrite={false} opacity={0} fog={false} />
          </sprite>
        ))}

        <group position={CLAY}>
          <mesh geometry={own.clay} castShadow receiveShadow>
            <meshLambertMaterial color="#c8714a" side={DoubleSide} />
          </mesh>
          <mesh position={[0, CLAY_SOIL, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[0.0545, 32]} />
            <meshLambertMaterial map={grain} bumpMap={grain} bumpScale={3} color="#7a563b" />
          </mesh>
        </group>
      </group>
      <BeanField spots={SPROUTS} growth={sprouting} />
    </>
  );
}
