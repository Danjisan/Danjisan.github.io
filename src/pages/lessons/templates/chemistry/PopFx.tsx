import { useCallback, useMemo, type RefObject } from "react";
import type { Texture } from "three";
import { pick } from "./noise";
import Particles, { type Speck } from "./Particles";
import { BEAKER, G, levelAt, pieceAt, smooth, timelineOf, type Setup } from "./sodiumModel";

/** Pocniturile: o sclipire mică, scântei de sodiu topit și un rotocol de fum. */

const SPARKS = 16;
const TAIL = 3;
const TAIL_S = 0.018;
const PUFFS = 4;
const DROPS = 12;

export default function PopFx({ setup, time, drop, soft, puff }: { setup: Setup; time: RefObject<number>; drop: Texture; soft: Texture; puff: Texture }) {
  const pops = useMemo(() => timelineOf(setup).pops.map((pop) => ({ ...pop, from: pieceAt(setup, pop.at) })), [setup]);

  const sparks = useCallback((slot: number, now: number, out: Speck) => {
    const nth = Math.floor(slot / (SPARKS * TAIL));
    const { at, from } = pops[nth];
    const i = Math.floor(slot / TAIL);
    const behind = slot % TAIL;
    const age = now - behind * TAIL_S - at;
    if (age <= 0) return;
    const angle = pick(i, 31) * Math.PI * 2;
    const side = 1.5 + 6 * pick(i, 32);
    const up = 9 + 17 * pick(i, 33);
    out.x = from.x + Math.cos(angle) * side * age;
    out.z = from.z + Math.sin(angle) * side * age;
    out.y = from.y + 0.15 + up * age - (G / 2) * age * age;
    // Se sting când ating apa sau sticla.
    if (out.y < levelAt(setup, now)) return;
    if (out.y < BEAKER.height && Math.hypot(out.x, out.z) > BEAKER.inner) return;
    out.size = (0.08 + 0.1 * pick(i, 34)) * (1 - behind * 0.2);
    out.turn = 0;
    out.alpha = (1 - behind * 0.3) * (1 - smooth(0.45, 0.9, age));
    out.r = 1;
    out.g = 0.55 + 0.25 * pick(i, 35);
    out.b = 0.12;
  }, [pops, setup]);

  const flashes = useCallback((nth: number, now: number, out: Speck) => {
    const { at, from } = pops[nth];
    const age = now - at;
    if (age <= 0 || age > 0.35) return;
    out.x = from.x;
    out.y = from.y + 0.35;
    out.z = from.z;
    out.size = 1.5 + 2.2 * smooth(0, 0.16, age);
    out.turn = 0;
    out.alpha = 0.85 * smooth(0, 0.035, age) * (1 - smooth(0.07, 0.35, age));
    out.r = 1;
    out.g = 0.56;
    out.b = 0.12;
  }, [pops]);

  const puffs = useCallback((slot: number, now: number, out: Speck) => {
    const { at, from } = pops[Math.floor(slot / PUFFS)];
    const age = (now - at) / 1.1;
    if (age <= 0 || age >= 1) return;
    const angle = pick(slot, 36) * Math.PI * 2;
    const push = 1 - (1 - age) ** 2;
    out.x = from.x * (1 - 0.3 * age) + Math.cos(angle) * 0.7 * push;
    out.z = from.z * (1 - 0.3 * age) + Math.sin(angle) * 0.7 * push;
    out.y = from.y + 0.4 + push * (1 + 1.6 * pick(slot, 37));
    out.size = 0.7 + 1.6 * push;
    out.turn = angle;
    out.alpha = 0.5 * Math.min(1, age * 12) * (1 - age);
    out.r = 0.95;
    out.g = 0.94;
    out.b = 0.93;
  }, [pops]);

  // Stropii de apă cu sodă caustică: urcă peste margine și rămân pe masă.
  const spills = useMemo(() => pops.filter((pop) => pop.spills), [pops]);
  const splashes = useCallback((slot: number, now: number, out: Speck) => {
    const { at, from } = spills[Math.floor(slot / DROPS)];
    const age = now - at;
    if (age <= 0) return;
    const start = Math.min(2.4, Math.hypot(from.x, from.z));
    const angle = Math.atan2(from.z, from.x) + (pick(slot, 51) - 0.5) * 1.5;
    const above = BEAKER.height - from.y;
    const up = Math.sqrt(2 * G * (above + 0.7 + 2.4 * pick(slot, 52)));
    const swing = Math.sqrt(up * up - 2 * G * above);
    // Destul de încet cât să nu treacă prin sticlă la urcare, destul de repede cât să cadă afară.
    const slow = (BEAKER.radius + 0.6 - start) / ((up + swing) / G);
    const fast = (BEAKER.inner - 0.1 - start) / ((up - swing) / G);
    const side = slow + Math.max(0, Math.min(fast, slow * 2.2) - slow) * pick(slot, 53);
    const lands = (up + Math.sqrt(up * up + 2 * G * (from.y - 0.05))) / G;
    const flown = Math.min(age, lands);
    const away = start + side * flown;
    out.x = Math.cos(angle) * away;
    out.z = Math.sin(angle) * away;
    out.y = from.y + up * flown - (G / 2) * flown * flown;
    out.size = 0.13 + 0.2 * pick(slot, 54);
    out.turn = 0;
    out.alpha = 0.85;
    out.r = 0.93;
    out.g = 0.4;
    out.b = 0.68;
  }, [spills]);

  return (
    <>
      <Particles count={pops.length * PUFFS} map={puff} order={11} time={time} place={puffs} />
      <Particles count={pops.length * SPARKS * TAIL} map={drop} order={12} time={time} place={sparks} />
      {spills.length > 0 && <Particles count={spills.length * DROPS} map={drop} order={22} time={time} place={splashes} />}
      <Particles count={pops.length} map={soft} glow={0.4} order={13} time={time} place={flashes} />
    </>
  );
}
