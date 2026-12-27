import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CatmullRomCurve3, Color, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, SphereGeometry, TubeGeometry, Vector3, type CanvasTexture, type Group, type Sprite } from "three";
import { HYDROGEN_COLOR, OXYGEN_COLOR, SODIUM_COLOR, cloudMaterial, glowTexture, nameTexture, place } from "./atomLook";
import { ATOM_R, HYDROGEN_R, ION_R, OXYGEN_R } from "./atomPlaces";
import { GROUPS, LAMPS, lampAt, moleculesSeen, newFirePlaces, placeFire } from "./fireCloud";
import Particles, { type Speck } from "./Particles";

/** Focul cu bile: moleculele se rup și se leagă în apă, iar lumina se întinde de la o grupă la alta. Apoi sodiul, care face flacăra galbenă. */

/** Cât se umflă norul când electronul primește energie */
const LIFTED = 1.5;
const OUT = new Vector3(Math.cos(0.7), Math.sin(0.7), 0);
/** Nume pe grupă: 2 oxigeni, 4 hidrogeni, O₂ și 2 × H₂ */
const NAMES = 9;

function waveShape() {
  const points = Array.from({ length: 41 }, (_, i) => new Vector3(i * 0.06 - 1.2, 0.24 * Math.sin((i * Math.PI) / 5) * Math.min(1, i / 5, (40 - i) / 5), 0));
  return new TubeGeometry(new CatmullRomCurve3(points), 80, 0.08, 8);
}

export default function Fire3D({ time }: { time: RefObject<number> }) {
  const camera = useThree((s) => s.camera);
  const places = useMemo(newFirePlaces, []);
  const names = useRef<(Sprite | null)[]>([]);
  const lights = useRef<(Sprite | null)[]>([]);
  const rays = useRef<(Group | null)[]>([]);
  const parts = useMemo(() => {
    const ball = new SphereGeometry(1, 28, 20);
    const make = (count: number, order = 0, material: MeshStandardMaterial | ShaderMaterial = new MeshStandardMaterial({ roughness: 0.38 })) => {
      const mesh = new InstancedMesh(ball, material, count);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      return mesh;
    };
    return { ball, oxygen: make(GROUPS * 2), hydrogen: make(GROUPS * 4), sodium: make(LAMPS.length), cloud: make(LAMPS.length, 3, cloudMaterial()) };
  }, []);
  const wave = useMemo(waveShape, []);
  const yellow = useMemo(() => LAMPS.map(() => new MeshBasicMaterial({ color: "#ffdc5e", transparent: true, toneMapped: false })), []);
  const textures = useMemo(() => ({ glow: glowTexture(), soft: glowTexture(true), o: nameTexture("O", "#ffffff"), h: nameTexture("H", "#31424d"), o2: nameTexture("O₂", "#ffffff", 58), h2: nameTexture("H₂", "#31424d", 58), water: nameTexture("H₂O", "#ffffff", 50), na: nameTexture("Na", "#241f3a") }), []);
  useEffect(() => () => {
    const { ball, ...meshes } = parts;
    ball.dispose();
    wave.dispose();
    Object.values(meshes).forEach((mesh) => {
      (mesh.material as MeshStandardMaterial).dispose();
      mesh.dispose();
    });
    yellow.forEach((material) => material.dispose());
    Object.values(textures).forEach((texture) => texture.dispose());
  }, [parts, wave, yellow, textures]);

  const scratch = useMemo(() => ({ at: new Vector3(), eye: new Vector3(), color: new Color() }), []);
  const update = () => {
    const s = time.current;
    placeFire(s, places);
    const { oxygen, hydrogen, sodium, cloud } = parts;
    const { at, eye, color } = scratch;
    const seen = moleculesSeen(s);
    places.oxygen.forEach((p, i) => {
      place(oxygen, i, p, OXYGEN_R * seen);
      oxygen.setColorAt(i, OXYGEN_COLOR);
    });
    places.hydrogen.forEach((p, i) => {
      place(hydrogen, i, p, HYDROGEN_R * seen);
      hydrogen.setColorAt(i, HYDROGEN_COLOR);
    });

    const write = (slot: number, p: Vector3, radius: number, wide: number, map: CanvasTexture, alpha: number) => {
      const sprite = names.current[slot];
      if (!sprite) return;
      sprite.visible = alpha > 0.02;
      sprite.position.copy(p).addScaledVector(eye.subVectors(camera.position, p).normalize(), radius);
      sprite.scale.setScalar(wide);
      sprite.material.map = map;
      sprite.material.opacity = alpha;
    };
    const glow = (slot: number, p: Vector3, wide: number, alpha: number) => {
      const sprite = lights.current[slot];
      if (!sprite) return;
      sprite.visible = alpha > 0.01;
      sprite.position.copy(p).setZ(-2.5);
      sprite.scale.setScalar(wide);
      sprite.material.opacity = alpha;
    };
    for (let g = 0; g < GROUPS; g++) {
      const [broken, joined] = [places.broken[g], places.joined[g]];
      const whole = seen * Math.max(0, 1 - broken * 5);
      const alone = seen * Math.min(1, Math.max(0, broken * 5 - 1));
      const [first, last] = [places.oxygen[g * 2], places.oxygen[g * 2 + 1]];
      const slot = g * NAMES;
      for (const side of [0, 1]) write(slot + side, places.oxygen[g * 2 + side], OXYGEN_R * 1.5, joined > 0.8 ? 1.9 : 1.5, joined > 0.8 ? textures.water : textures.o, alone);
      for (let k = 0; k < 4; k++) write(slot + 2 + k, places.hydrogen[g * 4 + k], HYDROGEN_R * 1.2, 1, textures.h, alone * Math.max(0, 1 - joined * 2));
      write(slot + 6, at.copy(first).add(last).multiplyScalar(0.5), 1.1, 1.7, textures.o2, whole);
      for (const row of [0, 1]) write(slot + 7 + row, at.copy(places.hydrogen[g * 4 + row]).add(places.hydrogen[g * 4 + 2 + row]).multiplyScalar(0.5), 0.8, 1.25, textures.h2, whole);
      glow(g, at.copy(first).add(last).multiplyScalar(0.5), 8 + 5 * places.light[g], seen * places.light[g] * (0.72 + 0.1 * Math.sin(s * 5 + g * 2)));
    }

    LAMPS.forEach((lamp, i) => {
      const { seen: shown, raised, flies } = lampAt(i, s);
      place(sodium, i, lamp.at, ION_R * shown);
      sodium.setColorAt(i, SODIUM_COLOR);
      place(cloud, i, lamp.at, ATOM_R * (1 + (LIFTED - 1) * raised) * shown);
      cloud.setColorAt(i, color.setScalar(1 + raised));
      write(GROUPS * NAMES + i, lamp.at, ION_R * 1.12, 1.7, textures.na, shown);
      const bright = Math.min(1, flies * 8) * Math.min(1, (1 - flies) * 1.6);
      glow(GROUPS + i, lamp.at, 9, shown * 0.55 * bright);
      const ray = rays.current[i];
      if (ray) {
        ray.visible = shown * bright > 0.01;
        ray.position.copy(lamp.at).addScaledVector(OUT, 2.5 + 2.3 * flies);
        yellow[i].opacity = shown * bright;
      }
    });
    for (const mesh of [oxygen, hydrogen, sodium, cloud]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
  useFrame(update, -0.5);
  useLayoutEffect(update);

  const electron = (i: number, s: number, out: Speck) => {
    const { seen, raised } = lampAt(i, s);
    const a = s * 1.7 + i * 1.9;
    const r = 1.5 * (1 + (LIFTED - 1) * raised);
    const { at } = LAMPS[i];
    [out.x, out.y, out.z] = [at.x + r * Math.cos(a), at.y + r * 0.9 * Math.sin(a), 0.7 * r];
    out.size = (1.2 + 0.5 * raised) * seen;
    out.alpha = seen;
    [out.r, out.g, out.b] = [1, 0.78, 0.1];
  };

  return (
    <>
      {Array.from({ length: GROUPS + LAMPS.length }, (_, i) => (
        <sprite key={i} ref={(sprite) => void (lights.current[i] = sprite)} renderOrder={-1}>
          <spriteMaterial map={textures.soft} color={i < GROUPS ? "#ff7a2a" : "#ffcf3a"} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      ))}
      <primitive object={parts.oxygen} />
      <primitive object={parts.hydrogen} />
      <primitive object={parts.sodium} />
      <primitive object={parts.cloud} />
      <Particles count={LAMPS.length} map={textures.glow} order={5} time={time} place={electron} />
      {LAMPS.map((_, i) => (
        <group key={i} ref={(ray) => void (rays.current[i] = ray)} rotation-z={0.7}>
          <mesh geometry={wave} material={yellow[i]} />
          <mesh position-x={1.42} rotation-z={-Math.PI / 2} material={yellow[i]}>
            <coneGeometry args={[0.24, 0.5, 16]} />
          </mesh>
        </group>
      ))}
      {Array.from({ length: GROUPS * NAMES + LAMPS.length }, (_, i) => (
        <sprite key={i} ref={(sprite) => void (names.current[i] = sprite)} renderOrder={4}>
          <spriteMaterial map={textures.na} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      ))}
    </>
  );
}
