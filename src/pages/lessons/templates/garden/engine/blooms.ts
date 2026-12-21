import { clamp01, trapezoid } from "./curves";
import { nitrogenOf } from "./step";
import type { Environment, PlantState, SpeciesCurves } from "./types";
import { vary } from "./variation";

/**
 * Florile și păstăile plantei pe noduri. Fiecare floare trece prin: mugure → floare → păstaie sau cade.
 * Dacă leagă și câte boabe face depinde de apă, lumină, căldură și azot din zilele ei, deci două flori
 * de pe aceeași plantă pot avea soarte diferite. Pragurile sunt orientative, ca în `fasoleCurves.ts`.
 */

export interface Bloom {
  /** Nodul de la care pornește ciorchinele și locul florii pe el */
  node: number;
  slot: number;
  /** Vârsta în zile, la temperatură bună */
  age: number;
  /** 0..1, cât de bine i-a mers în ultimele zile */
  quality: number;
  fate: "open" | "set" | "dropped";
  /** 0..1, cât a mai rămas din floarea sau păstaia căzută */
  left: number;
  /** 0..1 din lungimea unei păstăi mari */
  length: number;
  /** 0..1, cât s-au umplut boabele */
  fill: number;
  /** Boabele din păstaie, hotărâte când leagă floarea */
  seeds: number;
}

/** Vârste (zile): se deschide, leagă sau cade, păstaia e lungă, boabele sunt pline, păstaia e uscată. */
export const BLOOM = { opens: 5, sets: 7, long: 15, full: 23, dry: 32 } as const;

/** Primul nod care înflorește și `stage`-ul la care îi apar mugurii; nodurile de sus urmează pe rând. */
const FIRST_NODE = 3;
const BUDS_FROM_STAGE = 0.6;
const BUDS_PER_NODE = 0.035;
const LEAF_ENOUGH = 0.3;
/** Lumina medie de care are nevoie ca să hrănească toate păstăile */
const LIGHT_ENOUGH = 0.17;

/** Cât de bune sunt condițiile acum pentru flori, 0..1. Florile suferă de sete înaintea frunzelor. */
export function bloomQuality(plant: PlantState, env: Environment): number {
  const water = clamp01((plant.turgor - 0.4) / 0.55);
  const light = clamp01(plant.recentLight / LIGHT_ENOUGH);
  // Nopțile calde fac florile să cadă mai mult decât zilele calde.
  const night = 1 - clamp01((env.airTempC - env.tempSwingC - 21) / 7);
  const nitrogen = nitrogenOf(plant);
  return water * (0.3 + 0.7 * light) * night * (0.35 + 0.65 * nitrogen) * (0.4 + 0.6 * plant.health);
}

interface BloomNode {
  leaf: { size: number };
}

/** Avansează florile cu o oră. */
export function growBlooms(
  blooms: Bloom[],
  nodes: BloomNode[],
  seed: number,
  plant: PlantState,
  env: Environment,
  curves: SpeciesCurves,
): Bloom[] {
  if (plant.stage < BUDS_FROM_STAGE - 0.01) return blooms;
  const now = bloomQuality(plant, env);
  const days = trapezoid(env.airTempC, curves.growthAirTemp) / 24;

  const pods = blooms.filter((b) => b.fate === "set").length;
  const next = blooms.map((bloom): Bloom => {
    const b = { ...bloom, age: bloom.age + days, quality: bloom.quality + (now - bloom.quality) * 0.012 };
    if (b.fate === "dropped") return { ...b, left: Math.max(0, b.left - days / 1.5) };
    if (b.fate === "open" && b.age >= BLOOM.sets) {
      // Planta nu poate hrăni oricâte păstăi: cu cât are mai multe, cu atât cad mai multe flori târzii.
      const chance = 0.95 * b.quality ** 1.5 * Math.max(0, 1 - pods * 0.055);
      const luck = 0.5 + 0.5 * vary(seed, "podSet", b.node * 10 + b.slot);
      if (luck > chance) return { ...b, fate: "dropped" };
      const ovules = 5.5 + 1.4 * vary(seed, "ovules", b.node * 10 + b.slot);
      return { ...b, fate: "set", seeds: Math.max(1, Math.round(ovules * (0.3 + 0.7 * b.quality))) };
    }
    if (b.fate !== "set") return b;
    // Păstaia mică e lepădată la secetă mare; una crescută rămâne, dar nu se mai umple.
    if (b.length < 0.3 && b.quality < 0.2) return { ...b, fate: "dropped" };
    if (b.age < BLOOM.long + 2) b.length = Math.min(1, b.length + (days / (BLOOM.long - BLOOM.sets)) * (0.35 + 0.65 * now));
    if (b.age > BLOOM.long - 3 && b.age < BLOOM.dry) {
      b.fill = Math.min(1, b.fill + (days / (BLOOM.full - BLOOM.long + 3)) * now);
    }
    return b;
  });

  nodes.forEach((node, i) => {
    if (i < FIRST_NODE || node.leaf.size < LEAF_ENOUGH || next.some((b) => b.node === i)) return;
    if (plant.stage < BUDS_FROM_STAGE + BUDS_PER_NODE * (i - FIRST_NODE) + 0.008 * vary(seed, "buds", i)) return;
    const count = Math.round(0.6 + 3 * now + 0.8 * vary(seed, "flowers", i));
    for (let slot = 0; slot < count; slot++) {
      // Pe un ciorchine florile se deschid pe rând, de la bază spre vârf.
      next.push({ node: i, slot, age: -1.2 * slot, quality: now, fate: "open", left: 1, length: 0, fill: 0, seeds: 0 });
    }
  });
  return next;
}

/** 0..1, cât s-au copt păstăile: întâi se umplu boabele, apoi se usucă. Hrana pentru ele vine și din frunze. */
export function podRipeness(blooms: Bloom[]): number {
  const pods = blooms.filter((b) => b.fate === "set");
  if (pods.length === 0) return 0;
  const ripe = pods.reduce((sum, b) => sum + 0.6 * b.fill + 0.4 * clamp01((b.age - BLOOM.full) / (BLOOM.dry - BLOOM.full)), 0);
  return ripe / pods.length;
}

/** Ce se poate număra pe plantă; pe una moartă nu mai e nicio floare deschisă. */
export function countBlooms(blooms: Bloom[], alive = true): { flowers: number; pods: number; seeds: number; dropped: number } {
  const pods = blooms.filter((b) => b.fate === "set");
  return {
    flowers: !alive ? 0 : blooms.filter((b) => b.fate === "open" && b.age >= BLOOM.opens - 0.5).length,
    pods: pods.length,
    seeds: pods.reduce((sum, b) => sum + (b.fill > 0.25 ? b.seeds : 0), 0),
    dropped: blooms.filter((b) => b.fate === "dropped").length,
  };
}
