import { Vector3 } from "three";
import type { Bloom } from "../engine/blooms";
import type { PlantState } from "../engine/types";
import type { PlantRun } from "../lab/potTimeline";
import { plantShape, type LeafLight, type PlantPart } from "../lab/plantShape";
import type { PlantStructure } from "../engine/structure";

/** Cheia pe care o are păstaia în `plantShape` */
export const podKey = (b: Pick<Bloom, "node" | "slot">) => `p${b.node}:${b.slot}`;

const NOON = new Vector3(0, 1, 0).toArray() as LeafLight["dir"];

export interface ScreenPoint {
  x: number;
  y: number;
}

/** Drumul dintre două poziții ale degetului, cu puncte destul de dese ca o mișcare rapidă să nu sară peste păstăi (px). */
export function pathBetween(from: ScreenPoint, to: ScreenPoint, step = 15): ScreenPoint[] {
  const n = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / step));
  return Array.from({ length: n }, (_, i) => ({ x: from.x + ((to.x - from.x) * (i + 1)) / n, y: from.y + ((to.y - from.y) * (i + 1)) / n }));
}

/** Păstăile desenate acum pe plantă */
export function podsOn(structure: PlantStructure, plant: PlantState, light: LeafLight = { dir: NOON, noon: NOON, night: 0 }): PlantPart[] {
  return plantShape(structure, plant, light).parts.filter((p) => p.part === "part_pod");
}

export const podKeys = (run: PlantRun): string[] => podsOn(run.structure, run.plant).map((p) => p.key);
