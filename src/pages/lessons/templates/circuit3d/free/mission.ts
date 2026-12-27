import { Color } from "three";
import type { CircuitEdge } from "../../circuit/types";
import { OWN_LED_MAX_A } from "../own/ownCircuit";
import { ledLight } from "../pieces/ledSpec";
import { LED_COLORS, type Beam, type LedColor } from "../pieces/ledMaterials";
import { NAMES, colorOf, newBox, runFree, terminalsOf, type FreePart } from "./freeTable";
import { terminalKey, type Terminal } from "../layout";

/**
 * Ce știe să facă un circuit de pe masa liberă. Nu ne uităm la cum e legat, ci la cum se poartă:
 * îl calculăm cu întrerupătoarele în toate pozițiile și cu potențiometrele la capete.
 */

export interface Circuit {
  parts: readonly FreePart[];
  edges: CircuitEdge[];
}

export type ChallengeId = "both" | "dims" | "colors" | "series";

export interface Verdict {
  /** Se aprinde în cel puțin o poziție */
  lights: boolean;
  /** Se poate stinge din întrerupătoare */
  stops: boolean;
  /** Într-o poziție se arde un LED sau e scurtcircuit */
  burns: boolean;
  /** Un LED e invers */
  reversed: boolean;
  can: Record<ChallengeId, boolean>;
}

const isLed = (p: FreePart) => colorOf(p.kind) !== null;
const placed = (circuit: Circuit, kind: "switch" | "pot" | "battery") => circuit.parts.filter((p) => p.at && !(p.burned && kind !== "switch") && p.kind === kind);

interface Shot {
  leds: { color: LedColor; current: number }[];
  total: number;
  bad: boolean;
  reversed: boolean;
}

/** Circuitul cu întrerupătoarele și potențiometrele puse cum cerem */
function shot({ parts, edges }: Circuit, on: (id: string) => boolean, amount: (id: string) => number): Shot {
  const run = runFree(parts.map((p) => (p.kind === "switch" ? { ...p, on: on(p.id) } : p.kind === "pot" ? { ...p, amount: amount(p.id) } : p)), edges);
  const leds = parts.filter((p) => isLed(p) && run.ledOn.has(p.id)).map((p) => ({ color: colorOf(p.kind)!, current: run.readings.get(p.id)?.current_a ?? 0 }));
  return {
    leds,
    total: leds.reduce((sum, l) => sum + l.current, 0),
    bad: run.shortCircuited || run.ledOvercurrent.size > 0,
    reversed: run.reversedLedIds.size > 0,
  };
}

/** Toate combinațiile de da/nu pentru piesele date */
const combos = (ids: string[]): Set<string>[] =>
  ids.reduce<Set<string>[]>((all, id) => all.flatMap((set) => [set, new Set([...set, id])]), [new Set()]);
const all = () => true;
const full = () => 1;

export function examine(circuit: Circuit): Verdict {
  const switches = placed(circuit, "switch").map((p) => p.id);
  const pots = placed(circuit, "pot").map((p) => p.id);
  const shots = combos(switches).map((on) => ({
    on,
    // La maximum e ultima: atunci drumul prin carbon e cel mai scurt.
    each: combos(pots).map((up) => shot(circuit, (id) => on.has(id), (id) => (up.has(id) ? 1 : 0))),
  }));
  const isLit = (s: (typeof shots)[number]) => s.each.some((e) => e.leds.length > 0);
  const lit = shots.filter(isLit);
  const best = shots[shots.length - 1];
  const strongest = lit.map((s) => s.each[s.each.length - 1]);

  const batteries = placed(circuit, "battery").map((p) => p.id);
  const without = (id: string): Circuit => ({
    parts: circuit.parts.filter((p) => p.id !== id),
    edges: circuit.edges.filter((e) => e.from.nodeId !== id && e.to.nodeId !== id),
  });

  return {
    lights: lit.length > 0,
    stops: lit.length > 0 && lit.length < shots.length,
    burns: shots.some((s) => s.each.some((e) => e.bad)),
    reversed: best.each[best.each.length - 1].reversed,
    can: {
      both: switches.length > 1 && lit.length === 1 && lit[0] === best,
      dims: pots.length > 0 && lit.some((s) => {
        const totals = s.each.map((e) => e.total);
        return Math.max(...totals) > Math.min(...totals) * 1.5;
      }),
      colors: strongest.some((s) => new Set(s.leds.map((l) => l.color)).size > 1),
      series: batteries.length > 1 && isLit(best) && batteries.every((id) => shot(without(id), all, full).leds.length === 0),
    },
  };
}

/** Gata de strâns: se aprinde, se stinge din buton și nu arde nimic în nicio poziție */
export const isLantern = (v: Verdict) => v.lights && v.stops && !v.burns;

/** Un capăt de care nu e prins niciun fir: acolo se oprește drumul. */
export function looseEnd({ parts, edges }: Circuit): { terminal: Terminal; name: string } | null {
  const used = new Set(edges.flatMap((e) => [terminalKey(e.from), terminalKey(e.to)]));
  for (const part of parts) {
    const ends = terminalsOf(part);
    const loose = ends.find((t) => !used.has(terminalKey(t)));
    // Întâi piesele legate la un singur capăt; cele nelegate deloc poate doar stau pe masă.
    if (loose && ends.some((t) => used.has(terminalKey(t)))) return { terminal: loose, name: NAMES[part.kind] };
  }
  const part = parts.find((p) => p.at && terminalsOf(p).every((t) => !used.has(terminalKey(t))));
  return part ? { terminal: terminalsOf(part)[0], name: NAMES[part.kind] } : null;
}

/* ── Lanterna strânsă din circuitul de pe masă ─────────────────────── */

export interface Lamp {
  circuit: Circuit;
  /** Întrerupătoarele care schimbă ceva; fiecare devine un buton pe lanternă */
  buttons: string[];
  /** Are buton rotund */
  dims: boolean;
  /** Culoarea LED-ului care se vede prin sticlă */
  color: LedColor;
  /** Lumina cea mai puternică, față de care se măsoară restul */
  full: number;
}

const brightness = (s: Shot) => s.leds.reduce((sum, l) => sum + ledLight(l.current, OWN_LED_MAX_A).level, 0);

export function makeLamp(circuit: Circuit): Lamp {
  const switches = placed(circuit, "switch").map((p) => p.id);
  const buttons = switches.filter((id) => combos(switches.filter((other) => other !== id)).some((on) => {
    const [off, lit] = [false, true].map((mine) => shot(circuit, (s) => (s === id ? mine : on.has(s)), full).total);
    return Math.abs(lit - off) > 1e-4;
  }));
  const best = shot(circuit, all, full);
  return { circuit, buttons, dims: examine(circuit).can.dims, color: best.leds[0]?.color ?? "red", full: brightness(best) || 1 };
}

/** Culorile LED-urilor se adună, ca luminile adevărate: roșu și verde dau galben. */
export function mixBeam(leds: Shot["leds"]): Beam {
  const mix = (which: keyof Beam) => {
    const sum = new Color(0, 0, 0);
    for (const { color, current } of leds) sum.add(new Color(LED_COLORS[color].beam[which]).multiplyScalar(ledLight(current, OWN_LED_MAX_A).level));
    return `#${sum.multiplyScalar(1 / Math.max(sum.r, sum.g, sum.b)).getHexString()}`;
  };
  return { light: mix("light"), glass: mix("glass") };
}

export interface LampLight {
  /** 0…1 */
  level: number;
  beam: Beam;
}

/** Lumina lanternei tale, din circuitul tău: `on` = butoanele apăsate */
export function lampLight(lamp: Lamp, on: readonly string[], amount: number): LampLight {
  const now = shot(lamp.circuit, (id) => on.includes(id) || !lamp.buttons.includes(id), () => amount);
  return now.leds.length > 0
    ? { level: Math.min(1, brightness(now) / lamp.full), beam: mixBeam(now.leds) }
    : { level: 0, beam: LED_COLORS[lamp.color].beam };
}

/** Pentru cine sare direct la pasul 2 sau 3: o lanternă simplă, cu buton rotund */
export function readyMade(): Circuit {
  const ids = ["battery-1", "switch-1", "pot-1", "resistor-1", "led-red-1"];
  const ends: [string, "+" | "-" | "a" | "b" | "wiper", string, "+" | "-" | "a" | "b" | "wiper"][] = [
    ["battery-1", "+", "switch-1", "a"], ["switch-1", "b", "pot-1", "a"], ["pot-1", "wiper", "resistor-1", "a"],
    ["resistor-1", "b", "led-red-1", "+"], ["led-red-1", "-", "battery-1", "-"],
  ];
  return {
    parts: newBox().filter((p) => ids.includes(p.id)).map((p, i) => ({ ...p, at: { x: 0, z: -i } })),
    edges: ends.map(([a, ta, b, tb], i) => ({ id: `w${i + 1}`, from: { nodeId: a, terminal: ta }, to: { nodeId: b, terminal: tb } })),
  };
}
