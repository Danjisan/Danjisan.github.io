import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { PLACES } from "../engine/environment";
import { daylightAt, lightNow, settingsAt, type PotTimeline } from "./potTimeline";

/**
 * Siguranță: ziua și noaptea care se schimbă repede fac tot ecranul să clipească, ceea ce poate declanșa
 * crize de epilepsie fotosensibilă și amețește. De aceea:
 * - când timpul trece repede (sau tragi de el), scena rămâne pe lumină de zi;
 * - orice schimbare de lumină trece lin, oricât de brusc s-ar schimba ora;
 * - noaptea e un amurg, nu negru.
 */

/** Cea mai mare viteză la care se vede noaptea: o zi ține 20 de secunde. */
const MAX_NIGHT_SPEED = 1;
/** Cât se poate schimba lumina într-o secundă; de la zi la noapte trec cel puțin două secunde. */
export const LIGHT_PER_SECOND = 0.5;
/** Cât de luminoasă rămâne scena noaptea, 0..1 */
export const NIGHT_LIGHT = 0.3;
/** După ce lași cursorul, abia peste atâta timp apare ora adevărată. */
const SCRUB_REST_MS = 700;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** Când scena trebuie să stea pe lumină de zi. */
export function isSteady(time: { playing: boolean; speed: number; scrubbing: boolean; reducedMotion?: boolean }): boolean {
  if (time.scrubbing) return true;
  return time.playing && (time.speed > MAX_NIGHT_SPEED || time.reducedMotion === true);
}

export function sceneDaylight(hour: number, steady: boolean): number {
  return steady ? 1 : NIGHT_LIGHT + (1 - NIGHT_LIGHT) * daylightAt(hour);
}

/** Lumina de la ghiveci; cât scena e ținută pe zi, lumina de zi a locului. */
export function potLight(pot: PotTimeline, hour: number, steady: boolean): number {
  return steady ? PLACES[settingsAt(pot, hour).place].light : lightNow(pot, hour);
}

/** Pasul următor spre `target`, fără să depășească viteza permisă. */
export function glide(from: number, target: number, dt: number): number {
  const step = LIGHT_PER_SECOND * Math.min(dt, 0.1);
  return Math.abs(target - from) <= step ? target : from + Math.sign(target - from) * step;
}

/** Aplică lin o valoare direct pe obiectele din scenă, fără să redeseneze React la fiecare cadru. */
export function useGlide(target: number, apply: (value: number) => void): void {
  const value = useRef<number | null>(null);
  useFrame((_, dt) => {
    const next = value.current === null ? target : glide(value.current, target, dt);
    if (next === value.current) return;
    value.current = next;
    apply(next);
  });
}

/** La fel, dar ca stare: pentru componente mici, care se redesenează ieftin. */
export function useGlideValue(target: number): number {
  const [value, setValue] = useState(target);
  useFrame((_, dt) => {
    if (value !== target) setValue(glide(value, target, dt));
  });
  return value;
}

/** `true` cât timp utilizatorul trage de cursorul de timp și puțin după. */
export function useScrubbing(): [boolean, () => void] {
  const [scrubbing, setScrubbing] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const touch = () => {
    setScrubbing(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setScrubbing(false), SCRUB_REST_MS);
  };
  return [scrubbing, touch];
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia(REDUCED_MOTION).matches;
}
