import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, InstancedMesh, MeshStandardMaterial, ShaderMaterial, SphereGeometry, Vector3, type CanvasTexture, type Sprite } from "three";
import { DIM_COLOR, HYDROGEN_COLOR, HYDROXIDE_COLOR, ION_COLOR, OXYGEN_COLOR, SODIUM_COLOR, cloudMaterial, glowTexture, nameTexture, place } from "./atomLook";
import { ATOM_R, HYDROGEN_R, ION_R, OXYGEN_R, newPlaces, placeAtoms } from "./atomPlaces";
import { PAIRS, SODIUM, WATERS, closeAt, lightAt, partsOf, storyOf } from "./atomStory";
import Particles, { type Speck } from "./Particles";
import { smooth, type Setup } from "./sodiumModel";

/** Atomii, desenați ca bile: miezul, norul electronului de la margine (doar la sodiu) și electronii galbeni. Straturile de electroni sunt în schema 2D. */

export default function Atoms3D({ setup, time }: { setup: Setup; /** Timpul poveștii */ time: RefObject<number> }) {
  const camera = useThree((s) => s.camera);
  const story = useMemo(() => storyOf(setup), [setup]);
  const places = useMemo(newPlaces, []);
  const names = useRef<(Sprite | null)[]>([]);

  const parts = useMemo(() => {
    const ball = new SphereGeometry(1, 32, 24);
    const solid = (color: string, roughness: number) => new MeshStandardMaterial({ color, roughness });
    const make = (shape: SphereGeometry, material: MeshStandardMaterial | ShaderMaterial, count: number, order: number) => {
      const mesh = new InstancedMesh(shape, material, count);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      return mesh;
    };
    return {
      ball,
      sodium: make(ball, solid("#ffffff", 0.35), SODIUM, 0),
      oxygen: make(ball, solid("#ffffff", 0.4), WATERS, 0),
      hydrogen: make(ball, solid("#ffffff", 0.4), WATERS * 2, 0),
      cloud: make(ball, cloudMaterial(), SODIUM, 3),
    };
  }, []);
  const textures = useMemo(() => ({ glow: glowTexture(), na: nameTexture("Na", "#241f3a"), ion: nameTexture("Na⁺", "#ffffff"), o: nameTexture("O", "#ffffff"), h: nameTexture("H", "#31424d"), water: nameTexture("H₂O", "#ffffff", 50), hydroxide: nameTexture("HO⁻", "#ffb27d", 50), onBall: nameTexture("HO⁻", "#ffffff", 50), electron: nameTexture("electroni", "#ffd84f", 26), gas: nameTexture("H₂", "#ffffff", 50) }), []);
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
    placeAtoms(setup, s, places);
    const { sodium, cloud, oxygen, hydrogen } = parts;
    const { at, color, eye } = scratch;
    const close = closeAt(story, s);
    const light = (k: number) => lightAt(story, k, s);
    const lit = (k: number) => color.lerp(DIM_COLOR, 0.72 * (1 - light(k)));

    places.na.forEach((p, i) => {
      const ion = places.ion[i];
      place(sodium, i, p, ION_R);
      color.lerpColors(SODIUM_COLOR, ION_COLOR, ion);
      sodium.setColorAt(i, lit(i >> 1));
      // Fără electronul de la margine, atomul chiar se micșorează.
      place(cloud, i, p, ion >= 1 ? 0 : ATOM_R + (ION_R * 0.9 - ATOM_R) * ion);
      cloud.setColorAt(i, color.setScalar(0.3 + 0.7 * light(i >> 1)));
    });
    places.oxygen.forEach((p, i) => {
      const k = i < SODIUM ? i >> 1 : -1;
      place(oxygen, i, p, OXYGEN_R);
      color.lerpColors(OXYGEN_COLOR, HYDROXIDE_COLOR, places.hydroxide[i]);
      oxygen.setColorAt(i, lit(k));
      color.copy(HYDROGEN_COLOR);
      lit(k);
      for (const j of [0, 1]) {
        place(hydrogen, i * 2 + j, places.hydrogen[i][j], HYDROGEN_R);
        hydrogen.setColorAt(i * 2 + j, color);
      }
    });
    for (const mesh of [sodium, cloud, oxygen, hydrogen]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    /* Numele: pe bilă, mereu pe fața dinspre privitor, sau sub moleculă */
    let slot = 0;
    const write = (p: Vector3, radius: number, wide: number, map: CanvasTexture, seen: number) => {
      const sprite = names.current[slot++];
      if (!sprite) return;
      sprite.visible = seen > 0.02;
      sprite.position.copy(p).addScaledVector(eye.subVectors(camera.position, p).normalize(), radius);
      sprite.scale.setScalar(wide);
      sprite.material.map = map;
      sprite.material.opacity = seen;
    };
    const below = (p: Vector3, by: number) => at.copy(p).setY(p.y - by);
    places.na.forEach((p, i) => write(p, ION_R * 1.12, 1.7, places.ion[i] > 0.5 ? textures.ion : textures.na, 0.3 + 0.7 * light(i >> 1)));
    places.oxygen.forEach((p, i) => {
      const seen = light(i < SODIUM ? i >> 1 : -1);
      const ion = places.hydroxide[i] > 0.5;
      // De aproape: „O” pe bilă și numele dedesubt. De departe nu e loc sub ea, deci numele stă pe bilă.
      write(p, OXYGEN_R * 1.15, 1.15, textures.o, (0.25 + 0.75 * seen) * close);
      write(below(p, 1.5), 0.6, 1.9, ion ? textures.hydroxide : textures.water, seen * close);
      write(p, 1.35, 2, ion ? textures.onBall : textures.water, (0.25 + 0.75 * seen) * (1 - close));
    });
    places.gas.forEach((p, k) => write(below(p, 1), 0.6, 1.9, textures.gas, smooth(...story.pairs[k].join, s) * light(k)));
    for (let i = 0; i < 4; i++) write(places.hydrogen[i >> 1][i % 2], HYDROGEN_R * 1.15, 0.8, textures.h, close);
    // Numele stă între cei doi electroni cât sunt pe drum, până vin acolo hidrogenii
    const [mine, his] = places.electrons;
    write(at.copy(mine).lerp(his, 0.5), 0.3, 2.3, textures.electron, close * smooth(0.4, 0.9, places.roads[0].gone) * (1 - partsOf(story.pairs[0], s).parted));
  };
  // Întâi se așază atomii, apoi strălucirea electronilor, care citește aceleași locuri.
  useFrame(update, -0.5);
  useLayoutEffect(update);

  /** Galbeni: dați de sodiu. Verzi: ai hidrogenilor plecați. */
  const electron = (i: number, s: number, out: Speck) => {
    const own = i >= SODIUM;
    const id = i % SODIUM;
    const p = (own ? places.shared : places.electrons)[id];
    out.x = p.x;
    out.y = p.y;
    out.z = p.z;
    out.size = (own ? 0.6 : 0.95) + 0.1 * Math.sin(s * 5 + id);
    out.alpha = (0.3 + 0.7 * lightAt(story, id >> 1, s)) * (own ? partsOf(story.pairs[id >> 1], s).parted : 1);
    [out.r, out.g, out.b] = own ? [0.16, 0.8, 0.36] : [1, 0.78, 0.1];
  };
  return (
    <>
      <primitive object={parts.sodium} />
      <primitive object={parts.oxygen} />
      <primitive object={parts.hydrogen} />
      <primitive object={parts.cloud} />
      <Particles count={SODIUM * 2} map={textures.glow} order={5} time={time} place={electron} />
      {Array.from({ length: SODIUM + WATERS * 3 + PAIRS + 5 }, (_, i) => (
        <sprite key={i} ref={(sprite) => void (names.current[i] = sprite)} renderOrder={4}>
          <spriteMaterial map={textures.na} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      ))}
    </>
  );
}
