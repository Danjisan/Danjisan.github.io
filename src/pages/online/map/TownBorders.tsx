import { useEffect, useMemo } from "react";
import { BufferGeometry, Float32BufferAttribute, Shape, ShapeGeometry, Vector2 } from "three";
import type { Borders } from "../../../content/romania/schools";

const TINT = "#a78bfa";
const EVEN = "#7fb4e6";

/** Conturul orașelor din județul deschis (sau al sectoarelor), ca marginea județelor, dar mai stins. */
export default function TownBorders({ borders }: { borders: Borders }) {
  const shapes = useMemo(() => Object.entries(borders).flatMap(([city, rings]) =>
    rings.map((flat, i) => {
      const ring = Array.from({ length: flat.length / 2 }, (_, k) => new Vector2(flat[k * 2], flat[k * 2 + 1]));
      const line = new BufferGeometry();
      line.setAttribute("position", new Float32BufferAttribute(ring.flatMap(({ x, y }) => [x, y, 0]), 3));
      return { key: `${city} ${i}`, color: /Sectorul [246]/.test(city) ? EVEN : TINT, line, face: new ShapeGeometry(new Shape(ring)) };
    }),
  ), [borders]);
  useEffect(() => () => shapes.forEach(({ line, face }) => { line.dispose(); face.dispose(); }), [shapes]);

  return shapes.map(({ key, color, line, face }) => (
    <group key={key}>
      <mesh geometry={face} renderOrder={3}>
        <meshBasicMaterial color={color} transparent opacity={0.13} depthTest={false} depthWrite={false} />
      </mesh>
      <lineLoop geometry={line} renderOrder={4}>
        <lineBasicMaterial color={color} transparent opacity={0.75} depthTest={false} depthWrite={false} />
      </lineLoop>
    </group>
  ));
}
