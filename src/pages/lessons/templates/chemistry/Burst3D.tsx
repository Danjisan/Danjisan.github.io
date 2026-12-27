import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, InstancedMesh, MeshStandardMaterial, ShaderMaterial, SphereGeometry, Vector3, type CanvasTexture, type Sprite } from "three";
import { HYDROGEN_COLOR, HYDROXIDE_COLOR, ION_COLOR, OXYGEN_COLOR, SODIUM_COLOR, cloudMaterial, glowTexture, nameTexture, place } from "./atomLook";
import { ATOM_R, HYDROGEN_R, ION_R, OXYGEN_R } from "./atomPlaces";
import { BURST_PAIRS, BURST_SODIUM, BURST_WATERS, changedAt, flashAt, newBurstPlaces, placeBurst } from "./burst";
import Particles, { type Speck } from "./Particles";

/** Explozia: aceleași bile ca la reacție, dar multe deodată. Ionii poartă un „+” mare, ca să se vadă de ce se resping. */
export default function Burst3D({ time }: { time: RefObject<number> }) {
  const camera = useThree((s) => s.camera);
  const places = useMemo(newBurstPlaces, []);
  const names = useRef<(Sprite | null)[]>([]);
  const flash = useRef<Sprite>(null);
  const parts = useMemo(() => {
    const ball = new SphereGeometry(1, 24, 16);
    const make = (count: number, order = 0, material: MeshStandardMaterial | ShaderMaterial = new MeshStandardMaterial({ roughness: 0.38 })) => {
      const mesh = new InstancedMesh(ball, material, count);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      return mesh;
    };
    return { ball, sodium: make(BURST_SODIUM), oxygen: make(BURST_WATERS), hydrogen: make(BURST_WATERS * 2), cloud: make(BURST_SODIUM, 3, cloudMaterial()) };
  }, []);
  const textures = useMemo(() => ({ glow: glowTexture(), soft: glowTexture(true), na: nameTexture("Na", "#241f3a"), plus: nameTexture("+", "#ffffff", 100), water: nameTexture("H₂O", "#ffffff", 50), hydroxide: nameTexture("HO⁻", "#ffffff", 50), gas: nameTexture("H₂", "#ffffff", 50) }), []);
  useEffect(() => () => {
    const { ball, ...meshes } = parts;
    ball.dispose();
    Object.values(meshes).forEach((mesh) => {
      (mesh.material as MeshStandardMaterial).dispose();
      mesh.dispose();
    });
    Object.values(textures).forEach((texture) => texture.dispose());
  }, [parts, textures]);

  const scratch = useMemo(() => ({ at: new Vector3(), color: new Color(), eye: new Vector3() }), []);
  const update = () => {
    const s = time.current;
    placeBurst(s, places);
    const { sodium, cloud, oxygen, hydrogen } = parts;
    const { at, color, eye } = scratch;
    places.na.forEach((p, i) => {
      const ion = places.ion[i];
      place(sodium, i, p, ION_R);
      sodium.setColorAt(i, color.lerpColors(SODIUM_COLOR, ION_COLOR, ion));
      place(cloud, i, p, ion >= 1 ? 0 : ATOM_R + (ION_R * 0.9 - ATOM_R) * ion);
      cloud.setColorAt(i, color.setScalar(1));
    });
    places.oxygen.forEach((p, w) => {
      place(oxygen, w, p, OXYGEN_R);
      oxygen.setColorAt(w, color.lerpColors(OXYGEN_COLOR, HYDROXIDE_COLOR, places.hydroxide[w]));
      for (const j of [0, 1]) {
        place(hydrogen, w * 2 + j, places.hydrogen[w][j], HYDROGEN_R);
        hydrogen.setColorAt(w * 2 + j, HYDROGEN_COLOR);
      }
    });
    for (const mesh of [sodium, cloud, oxygen, hydrogen]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    let slot = 0;
    const write = (p: Vector3, radius: number, wide: number, map: CanvasTexture, seen = 1) => {
      const sprite = names.current[slot++];
      if (!sprite) return;
      sprite.visible = seen > 0.02;
      sprite.position.copy(p).addScaledVector(eye.subVectors(camera.position, p).normalize(), radius);
      sprite.scale.setScalar(wide);
      sprite.material.map = map;
      sprite.material.opacity = seen;
    };
    places.na.forEach((p, i) => write(p, ION_R * 1.12, places.ion[i] > 0.5 ? 2.1 : 1.7, places.ion[i] > 0.5 ? textures.plus : textures.na));
    places.oxygen.forEach((p, w) => write(p, 1.35, 2, places.hydroxide[w] > 0.5 ? textures.hydroxide : textures.water));
    places.gas.forEach((p) => write(at.copy(p).setY(p.y - 1), 0.6, 1.9, textures.gas, Math.max(0, changedAt(s) * 2 - 1)));
    if (flash.current) {
      const light = flashAt(s);
      flash.current.visible = light > 0.01;
      flash.current.scale.setScalar(14 + 34 * light);
      flash.current.material.opacity = 0.85 * light;
    }
  };
  useFrame(update, -0.5);
  useLayoutEffect(update);

  const electron = (i: number, s: number, out: Speck) => {
    const p = places.electrons[i];
    [out.x, out.y, out.z] = [p.x, p.y, p.z];
    out.size = 1.15 + 0.12 * Math.sin(s * 5 + i);
    out.alpha = 1;
    [out.r, out.g, out.b] = [1, 0.78, 0.1];
  };

  return (
    <>
      <sprite ref={flash} position={[0, 2, -4]} renderOrder={-1}>
        <spriteMaterial map={textures.soft} color="#ff8a2a" transparent depthWrite={false} toneMapped={false} />
      </sprite>
      <primitive object={parts.sodium} />
      <primitive object={parts.oxygen} />
      <primitive object={parts.hydrogen} />
      <primitive object={parts.cloud} />
      <Particles count={BURST_SODIUM} map={textures.glow} order={5} time={time} place={electron} />
      {Array.from({ length: BURST_SODIUM + BURST_WATERS + BURST_PAIRS }, (_, i) => (
        <sprite key={i} ref={(sprite) => void (names.current[i] = sprite)} renderOrder={4}>
          <spriteMaterial map={textures.na} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      ))}
    </>
  );
}
