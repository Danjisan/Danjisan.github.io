export interface Point {
  x: number;
  y: number;
}
export interface Stage {
  /** Din coordonatele ferestrei în ale scenei */
  toStage: (at: Point) => Point;
  /** Câți px are o unitate a scenei */
  scale: number;
}

/** Scena, în unități: încape pe 360×640 cam la mărimea 1:1 */
export const STAGE = { width: 340, height: 490 };

/** Cât ocupă rândul de jos al măsurătorilor, cu tastele închise (px) */
export const FOOT = 58;

export function stageIn({ width, height, top }: { width: number; height: number; top: number }) {
  const free = height - top - 10;
  const scale = Math.min(width / STAGE.width, free / STAGE.height, 1.5);
  return { scale, left: (width - STAGE.width * scale) / 2, top: top + 4 + (free - STAGE.height * scale) / 2, cramped: scale < 0.7 };
}

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Numere ca în manual, cu virgulă */
export const ro = (value: number, decimals = 0) => value.toFixed(decimals).replace(".", ",");
