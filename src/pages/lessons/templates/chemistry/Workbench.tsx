import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CanvasTexture, Color, MathUtils, MeshStandardMaterial, Quaternion, Vector3, type Group, type Mesh, type MeshBasicMaterial, type PerspectiveCamera, type Sprite } from "three";
import { prefersReducedMotion } from "../circuit3d/calm";
import { rayAt } from "../circuit3d/view";
import { LUMP_MIDDLE, carry, lumpLoad, pieceLoad, type CarryEvent, type Load, type Tongs as TongsState } from "./carrying";
import { CUT, LUMP, clampCut, depthOf, edgeOfCut, thickAt } from "./cutting";
import Goggles from "./Goggles3D";
import { Bottle, Jar, Knife, Tap, Tile, Tongs, poseTongs } from "./LabTools";
import { BOTTLE, KNIFE_REST, KNIFE_UP, LUMP_AT, PIECE_YAW, SPOUT_Y, TAP_AT, TILE, TONGS_REST, TONGS_TILT, TONGS_TWIST } from "./labLayout";
import type { Act, Lab } from "./labSteps";
import { pick } from "./noise";
import { G, levelOf, smooth } from "./sodiumModel";
import { makeSlab, middleOf, pieceShape, type Slab } from "./sodiumShape";
import { hullOf } from "./tumble";

/** Masa cu unelte: ce faci cu degetul se scrie în `Bench`, iar obiectele se mișcă singure spre locul lor. */

export interface Bench {
  /** Unde e degetul care ține cleștele, în pixeli; null = nu-l ții */
  finger: { x: number; y: number; lift: number } | null;
  /** De la tastatură: cleștele ia bucata și o duce singur */
  auto: boolean;
  /** Unde e bucata de sodiu acum, pentru zona ei de atins */
  sodium: Vector3;
  /** Cum era întoarsă când a atins apa */
  turn: Quaternion;
  /** Unde vrea degetul cuțitul: `x` de la vârful bucății, `y` de la hârtie */
  knife: { x: number; y: number };
  /** Unde e cuțitul acum și cât a intrat, pentru eticheta de lângă el */
  cut: { x: number; depth: number };
}

export const newBench = (): Bench => ({ finger: null, auto: false, sodium: new Vector3(), turn: new Quaternion(), knife: { x: 0.75, y: KNIFE_UP }, cut: { x: 0.75, depth: 0 } });

/** Unde stă bucata tăiată, pe hârtie */
export const pieceOnTile = (cut: number) => middleOf(cut).add(LUMP_AT).add(new Vector3(-0.75, 0, 0.75));

/** Cât de lată e bucata între brațele cleștelui */
export const gripOf = (cut: number) => thickAt(cut) * 0.46 + 0.05;

/** Cât timp se mai mișcă ceva singur după începutul pasului (s) */
const BUSY: Partial<Record<Lab["phase"], number>> = { goggles: 1, water: 1.6, drops: 3, jar: 1.5, cut: 1.5, carry: 14, react: 2, burnt: 4 };

const FRESH = new Color("#f1efec");
const DULL = new Color("#a3a19b");
const SKIN = "#8f8d84";
const TAP_OVER = -Math.atan2(-TAP_AT.z, -TAP_AT.x);
const TAP_AWAY = TAP_OVER + 1.9;
const DROPS = [0.8, 1.15, 1.5];
const PUFFS = 9;

function puffTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const soft = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  soft.addColorStop(0, "rgba(244,248,249,.8)");
  soft.addColorStop(1, "rgba(244,248,249,0)");
  ctx.fillStyle = soft;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

export default function Workbench({ lab, bench, act, onCarry }: {
  lab: Lab;
  bench: RefObject<Bench>;
  act: (act: Act) => void;
  /** Ce s-a întâmplat cu bucata din clește */
  onCarry: (event: CarryEvent) => void;
}) {
  const { phase, cut, out } = lab;
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const calm = useMemo(prefersReducedMotion, []);
  const tongs = useRef<Group>(null);
  const knife = useRef<Group>(null);
  const goggles = useRef<Group>(null);
  const dropper = useRef<Group>(null);
  const tap = useRef<Group>(null);
  const stream = useRef<Mesh>(null);
  const drops = useRef<Group>(null);
  const desk = useRef<Group>(null);
  const lump = useRef<Group>(null);
  const whole = useRef<Mesh>(null);
  const tipSide = useRef<Mesh>(null);
  const restSide = useRef<Mesh>(null);
  const piece = useRef<Mesh>(null);
  const oil = useRef<MeshBasicMaterial>(null);
  const smoke = useRef<Group>(null);
  const slabs = useRef<{ cut: number; depth: number; tip: Slab; rest: Slab } | null>(null);
  const sim = useRef({ at: 0, phase, gap: 0.5, tilt: TONGS_REST.tilt, tongs: { at: TONGS_REST.at.clone(), speed: new Vector3() } as TongsState, idle: 1, lump: null as Load | null, piece: null as Load | null, fresh: false, knife: { x: 0.75, y: KNIFE_UP }, aside: 0, water: lab.waterMl, flow: 0, told: false });

  const metal = useMemo(() => {
    const skin = new MeshStandardMaterial({ color: SKIN, metalness: 0.45, roughness: 0.72, envMapIntensity: 0.9 });
    const face = new MeshStandardMaterial({ color: FRESH, metalness: 0.7, roughness: 0.2, envMapIntensity: 1.7, emissive: "#e9edf2" });
    return { skin, face, both: [skin, face] };
  }, []);
  const puffMap = useMemo(puffTexture, []);
  useEffect(() => () => puffMap.dispose(), [puffMap]);
  const block = useMemo(() => makeSlab(0, 1).geometry, []);
  const chunk = useMemo(() => pieceShape(cut), [cut]);
  useEffect(() => () => chunk.dispose(), [chunk]);
  useEffect(() => () => {
    metal.skin.dispose();
    metal.face.dispose();
    block.dispose();
    slabs.current?.tip.geometry.dispose();
    slabs.current?.rest.geometry.dispose();
    slabs.current = null;
  }, [metal, block]);

  useLayoutEffect(() => {
    const s = sim.current;
    if (phase === "carry" && s.phase === "cut") {
      s.fresh = true;
      s.piece = pieceLoad(hullOf(chunk, edgeOfCut(cut) / 10), pieceOnTile(cut), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), PIECE_YAW));
    } else s.fresh = false;
    if (!s.lump) s.lump = lumpLoad(hullOf(block, 1, LUMP_MIDDLE));
    bench.current.finger = null;
    bench.current.auto = false;
    sim.current.at = 0;
    sim.current.phase = phase;
    sim.current.told = false;
    if (phase === "cut") {
      sim.current.knife.y = KNIFE_UP;
      bench.current.knife = { ...sim.current.knife };
      bench.current.cut = { x: sim.current.knife.x, depth: 0 };
    }
    invalidate();
    // `cut` și formele se schimbă doar odată cu pasul.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, bench, invalidate]);
  useEffect(() => invalidate(), [lab, invalidate]);

  /** Trimite o singură dată, la sfârșitul mișcării */
  const tell = (next: Act) => {
    if (sim.current.told) return;
    sim.current.told = true;
    act(next);
  };

  /** Bucata mare, despicată în două la `x` */
  const split = (x: number, depth: number) => {
    const now = slabs.current;
    if (!now || now.cut !== x) {
      now?.tip.geometry.dispose();
      now?.rest.geometry.dispose();
      slabs.current = { cut: x, depth: -1, tip: makeSlab(x, -1), rest: makeSlab(x, 1) };
      if (tipSide.current) tipSide.current.geometry = slabs.current.tip.geometry;
      if (restSide.current) restSide.current.geometry = slabs.current.rest.geometry;
    }
    const slab = slabs.current!;
    if (slab.depth === depth) return;
    slab.depth = depth;
    slab.tip.press(depth);
    slab.rest.press(depth);
  };

  useFrame((_, frameDt) => {
    const s = sim.current;
    const dt = Math.min(frameDt, 0.05);
    s.at += dt;
    const t = s.at;
    const ease = (seconds: number) => 1 - Math.exp(-dt / seconds);
    const sliced = phase === "carry" || phase === "react" || (phase === "burnt" && lab.back === "carry");
    const load = phase === "jar" || (phase === "burnt" && lab.back === "jar") ? s.lump : sliced ? s.piece : null;

    /* ── Cleștele și bucata din el ── */
    const { finger, auto } = bench.current;
    const using = (phase === "jar" || phase === "carry") && load && (!s.fresh || t > 0.7);
    if (using) {
      const rayFrom = (x: number, y: number) => rayAt({ x, y }, camera as PerspectiveCamera, size).clone();
      const rays = finger && { tip: rayFrom(finger.x, finger.y - finger.lift), touch: rayFrom(finger.x, finger.y) };
      const blocks = phase === "carry" ? [{ center: new Vector3(LUMP_AT.x + (cut + LUMP.length) / 2, LUMP_AT.y + 1, TILE.z), half: new Vector3((LUMP.length - cut) / 2, 1, 1) }] : [];
      const onScreen = (at: Vector3) => {
        const seen = at.clone().project(camera);
        return Math.abs(seen.x) < 0.88 && Math.abs(seen.y) < 0.8;
      };
      const event = carry(load, s.tongs, rays, auto, dt, blocks, levelOf(lab.waterMl), onScreen);
      if (event) onCarry(event);
      if (event === "dropped") bench.current.auto = false;
      if (event === "laid") tell({ type: "laid" });
      if (event === "splash") {
        bench.current.turn.copy(load.body.turn);
        tell({ type: "splash", seed: 1 + Math.floor(Math.random() * 1_000_000), entry: { x: load.body.pos.x, z: load.body.pos.z } });
      }
    }
    if (load) bench.current.sodium.copy(load.body.pos);
    const inHand = Boolean(using && (finger || auto));
    // După ce dai drumul, cleștele mai stă o clipă deschis, apoi se întoarce pe masă.
    s.idle = inHand ? 0 : s.idle + dt;
    if (s.idle > 0.35) s.tongs.at.lerp(TONGS_REST.at, ease(0.11));
    const away = s.idle > 0.35;
    const width = phase === "jar" ? 0.32 : gripOf(cut);
    s.tilt += ((away ? TONGS_REST.tilt : TONGS_TILT) - s.tilt) * ease(0.09);
    s.gap += ((away ? 0.75 : load?.state === "held" ? width : width + 0.45) - s.gap) * ease(0.05);
    if (tongs.current) {
      tongs.current.position.copy(s.tongs.at);
      // Răsucit pe lungime, ca brațele să se deschidă în lateral și bucata să se vadă între ele
      const twist = TONGS_TWIST * MathUtils.clamp((s.tilt - TONGS_REST.tilt) / (TONGS_TILT - TONGS_REST.tilt), 0, 1);
      tongs.current.rotation.set(0, twist, s.tilt, "ZYX");
      poseTongs(tongs.current, s.gap);
    }

    // La reacție, placa cu restul de sodiu se dă la o parte.
    const aside = phase === "react" ? 1 : 0;
    s.aside += (aside - s.aside) * ease(0.2);
    if (desk.current) desk.current.position.z = 18 * s.aside;

    /* ── Cuțitul și tăiatul ── */
    if (phase === "cut") {
      const want = bench.current.knife;
      // Odată intrată în metal, lama nu mai alunecă în lateral.
      const biting = s.knife.y < thickAt(s.knife.x);
      if (!biting) s.knife.x += (clampCut(want.x) - s.knife.x) * ease(0.05);
      else want.x = s.knife.x;
      s.knife.y += (Math.max(-0.05, want.y) - s.knife.y) * ease(biting ? 0.11 : 0.05);
      const depth = depthOf(s.knife.x, s.knife.y);
      bench.current.cut = { x: s.knife.x, depth };
      if (depth > 0) split(s.knife.x, depth);
      if (depth > 0.985 && t > 0.3) tell({ type: "sliced", cut: s.knife.x });
    } else if (sliced) {
      split(cut, 1);
    }
    const depth = phase === "cut" ? bench.current.cut.depth : 0;
    if (whole.current) whole.current.visible = !sliced && depth === 0;
    if (tipSide.current) tipSide.current.visible = phase === "cut" && depth > 0;
    if (restSide.current) restSide.current.visible = sliced || depth > 0;
    if (knife.current) {
      const k = knife.current;
      const away = phase === "carry" ? smooth(0.35, 0.9, t) : phase === "cut" ? 1 - smooth(0, 0.6, t) : 1;
      const x = LUMP_AT.x + s.knife.x;
      const y = LUMP_AT.y + Math.max(0, s.knife.y);
      k.position.set(MathUtils.lerp(x, KNIFE_REST.x, away), MathUtils.lerp(y, KNIFE_REST.y, away) + Math.sin(away * Math.PI) * 2, MathUtils.lerp(LUMP_AT.z, KNIFE_REST.z, away));
      // La tăiat mânerul stă în spate, ca să se vadă metalul de lângă lamă.
      k.rotation.set(0, Math.PI * (1 - away), away * (Math.PI / 2 - 0.05));
    }

    /* ── Bucata mare: în borcan, în clește, pe hârtie ── */
    if (lump.current) {
      const g = lump.current;
      if (phase === "cut" || sliced || out || !s.lump) {
        g.position.copy(LUMP_AT);
        g.quaternion.identity();
      } else {
        const { pos, turn } = s.lump.body;
        g.quaternion.copy(turn);
        g.position.copy(LUMP_MIDDLE).applyQuaternion(turn).negate().add(pos);
      }
      if (phase === "burnt" && lab.back === "jar") g.position.y += 6 * smooth(0, 0.35, t) * (1 - smooth(1.1, 1.5, t));
    }
    if (oil.current) oil.current.opacity = out || phase === "cut" || sliced ? 0.34 : 0;

    /* ── Bucata tăiată ── */
    if (piece.current) {
      const p = piece.current;
      p.visible = sliced && phase !== "react";
      if (s.piece) {
        // Imediat după tăiere, felia se desprinde și își întoarce fața spre tine.
        const apart = s.fresh ? smooth(0.1, 0.7, t) : 1;
        p.position.copy(middleOf(cut).add(LUMP_AT)).lerp(s.piece.body.pos, apart);
        p.quaternion.identity().slerp(s.piece.body.turn, apart);
      }
      if (phase === "burnt") p.position.y += 2.6 * smooth(0, 0.35, t) * (1 - smooth(1.1, 1.4, t));
      p.scale.setScalar(edgeOfCut(cut) / 10);
    }
    // Fața proaspăt tăiată se mătuiește în aer.
    const air = phase === "cut" ? 0 : phase === "carry" ? smooth(1.5, 13, t) * 0.8 : 0.8;
    metal.face.color.lerpColors(FRESH, DULL, air);
    metal.face.roughness = 0.2 + 0.35 * air;
    metal.face.emissiveIntensity = 0.32 * (1 - air);

    /* ── Ochelarii ── */
    if (goggles.current) {
      const g = goggles.current;
      const on = phase === "goggles" ? 0 : phase === "water" && !out && !calm ? smooth(0, 0.65, t) : 1;
      g.visible = on < 1;
      g.position.set(TILE.x, TILE.y + 1.75, TILE.z + 0.4).lerp(camera.position, on * 0.93);
      g.rotation.x = -0.22 * (1 - on) - 0.4 * on;
    }

    /* ── Robinetul ── */
    if (lab.waterMl > s.water) s.flow = 0.28;
    s.water = lab.waterMl;
    s.flow = Math.max(0, s.flow - dt);
    if (tap.current) {
      const to = phase === "water" ? TAP_OVER : TAP_AWAY;
      tap.current.rotation.y += (to - tap.current.rotation.y) * ease(0.16);
    }
    if (stream.current) {
      const low = levelOf(lab.waterMl);
      stream.current.visible = phase === "water" && s.flow > 0;
      stream.current.position.set(0, (SPOUT_Y + low) / 2, 0);
      stream.current.scale.set(1, SPOUT_Y - low, 1);
    }

    /* ── Indicatorul ── */
    if (dropper.current && drops.current) {
      const go = phase === "drops" ? smooth(0, 0.65, t) * (1 - smooth(1.9, 2.5, t)) : 0;
      const up = Math.sin(Math.min(1, go * 1.6) * (Math.PI / 2));
      dropper.current.position.set(-BOTTLE.x * go, 1.1 + 9.6 * up, -BOTTLE.z * go);
      const water = levelOf(lab.waterMl);
      drops.current.children.forEach((drop, i) => {
        const age = t - DROPS[i];
        const y = 10.6 - (G / 2) * age * age;
        drop.visible = phase === "drops" && age > 0 && y > water;
        drop.position.set(0, y, 0);
      });
      if (phase === "drops" && t > 2.5) tell({ type: "dripped" });
    }

    /* ── Fumul, dacă ai pus mâna pe sodiu ── */
    if (smoke.current) {
      smoke.current.visible = phase === "burnt";
      if (phase === "burnt") {
        smoke.current.position.copy(bench.current.sodium);
        smoke.current.position.y += lab.back === "jar" ? 7 : 2.4;
        smoke.current.children.forEach((puff, i) => {
          const age = t - 0.3 - i * 0.16;
          const k = MathUtils.clamp(age / 1.5, 0, 1);
          puff.visible = age > 0 && k < 1;
          puff.position.set((pick(i, 3) - 0.5) * 1.6 * (0.3 + k), k * 4.2, (pick(i, 4) - 0.5) * 0.8);
          puff.scale.setScalar(1.2 + k * 3);
          (puff as Sprite).material.opacity = 0.7 * smooth(0, 0.15, k) * (1 - k);
        });
      }
    }

    const wanted = bench.current.knife;
    const cutting = phase === "cut" && Math.abs(wanted.y - s.knife.y) + Math.abs(clampCut(wanted.x) - s.knife.x) > 0.004;
    const moving = load && load.state !== "rest";
    if (inHand || moving || s.idle < 0.4 || cutting || s.flow > 0 || t < (BUSY[phase] ?? 0) || s.tongs.at.distanceTo(TONGS_REST.at) > 0.01 || Math.abs(aside - s.aside) > 0.002) invalidate();
  });

  return (
    <>
      <group ref={desk}>
        <Tile />
        <mesh position={[LUMP_AT.x + 1.9, TILE.y + 0.02, TILE.z]} rotation-x={-Math.PI / 2} scale={[1.5, 1, 1]}>
          <circleGeometry args={[1.75, 40]} />
          <meshBasicMaterial ref={oil} color="#9c8743" transparent opacity={0} depthWrite={false} />
        </mesh>
        <Knife ref={knife} />
        <group ref={lump}>
          <mesh ref={whole} geometry={block} material={metal.both} castShadow />
          <mesh ref={tipSide} material={metal.both} visible={false} castShadow />
          <mesh ref={restSide} material={metal.both} visible={false} castShadow />
        </group>
      </group>
      <Jar />
      <Tongs ref={tongs} />
      <Goggles ref={goggles} />
      <group position={BOTTLE}>
        <Bottle dropper={dropper} />
      </group>
      <group ref={drops}>
        {DROPS.map((at) => (
          <mesh key={at} visible={false}>
            <sphereGeometry args={[0.13, 12, 10]} />
            <meshStandardMaterial color="#eef7fa" roughness={0.1} />
          </mesh>
        ))}
      </group>
      <group position={TAP_AT}>
        <Tap ref={tap} height={SPOUT_Y} />
      </group>
      <mesh ref={stream} visible={false} renderOrder={2}>
        <cylinderGeometry args={[0.2, 0.15, 1, 16, 1, true]} />
        <meshStandardMaterial color="#d4f0f6" transparent opacity={0.6} roughness={0.05} />
      </mesh>
      <mesh ref={piece} geometry={chunk} material={metal.both} visible={false} castShadow />
      <group ref={smoke} visible={false}>
        {Array.from({ length: PUFFS }, (_, i) => (
          <sprite key={i} renderOrder={12}>
            <spriteMaterial map={puffMap} transparent opacity={0} depthWrite={false} />
          </sprite>
        ))}
      </group>
    </>
  );
}

/** Cât se poate muta cuțitul cu tastele */
export const KNIFE_STEP = (CUT.max - CUT.min) / 24;
