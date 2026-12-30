import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Numărul de variantă, în link: `?v=37`. Același număr dă mereu aceleași date, deci profesorul poate trimite aceeași temă
 * la toți. Fără număr, fiecare elev primește altul, care apare în link și pe fișă.
 */
export const MAX_VARIANT = 999;

export function readVariant(text: string | null): number | null {
  if (!text || !/^\d{1,3}$/.test(text)) return null;
  return Number(text) || null;
}

/** Alt număr decât cel de acum */
export function drawVariant(now: number | null = null, random: () => number = Math.random): number {
  const drawn = 1 + Math.floor(random() * MAX_VARIANT);
  return drawn === now ? (drawn % MAX_VARIANT) + 1 : drawn;
}

/** Zaruri care cad mereu la fel pentru același număr (mulberry32). Nu se schimbă: linkurile trimise deja ar da alte date. */
export function diceOf(variant: number) {
  let state = variant;
  const roll = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (min: number, max: number) => min + Math.floor(roll() * (max - min + 1));
  const shuffled = <T,>(items: readonly T[]): T[] => {
    const all = [...items];
    for (let i = all.length - 1; i > 0; i--) {
      const j = between(0, i);
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all;
  };
  return { between, shuffled };
}

/** `differs`: lecțiile cu puține seturi de date cer la „alte date” chiar alt set */
export function useVariant(differs: (now: number, next: number) => boolean = () => true): { variant: number; another: () => void } {
  const [params, setParams] = useSearchParams();
  const [drawn] = useState(() => drawVariant());
  const given = readVariant(params.get("v"));
  const put = (variant: number) => setParams((now) => {
    const next = new URLSearchParams(now);
    next.set("v", String(variant));
    return next;
  }, { replace: true });
  useEffect(() => {
    if (given === null) put(drawn);
  });
  const another = () => {
    let next = drawVariant(given);
    while (!differs(given ?? drawn, next)) next = drawVariant(given);
    put(next);
  };
  return { variant: given ?? drawn, another };
}
