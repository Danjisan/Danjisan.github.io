import type { RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import type { Town } from "../../../content/romania/schools";
import { onMap } from "./mapView";

/** Peste atât din lățimea hărții, orașul e deja deschis: numele lui se stinge și nu mai prinde atingeri. */
const OPENED = 0.2;

/**
 * Așază numele orașelor (sau ale sectoarelor) peste hartă, la fiecare cadru. Elementele stau în `layer`, în ordinea din
 * `towns`, de la cel mai mare; unde nu încap două, rămâne cel mai mare.
 */
export default function TownMarks({ towns, layer }: { towns: Town[]; layer: RefObject<HTMLDivElement | null> }) {
  useFrame(({ camera, size }) => {
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    towns.forEach((town, i) => {
      const mark = layer.current?.children[i] as HTMLElement | undefined;
      if (!mark) return;
      const at = onMap(town.x, town.y, camera as PerspectiveCamera, size);
      const reach = onMap(town.x + town.radius, town.y, camera as PerspectiveCamera, size).x - at.x;
      // Numele orașului stă deasupra școlilor lui; sectoarele se ating între ele, așa că stau la mijloc.
      const y = town.sector ? at.y : at.y - Math.min(Math.abs(reach), 34) - 14;
      const [w, h] = [mark.offsetWidth + 6, mark.offsetHeight + 2];
      const free = placed.every((p) => Math.abs(p.x - at.x) * 2 >= p.w + w || Math.abs(p.y - y) * 2 >= p.h + h);
      if (free) placed.push({ x: at.x, y, w, h });
      const opened = Math.abs(reach) > size.width * OPENED;
      mark.style.transform = `translate(${at.x}px, ${y}px) translate(-50%, -50%)`;
      mark.style.opacity = !free ? "0" : opened ? "0.4" : "1";
      mark.dataset.tap = free && !opened ? "yes" : "no";
    });
  });
  return null;
}
