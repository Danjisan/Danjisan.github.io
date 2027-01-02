/** Unde stau Colby, bula și firul cu care arată. Totul în pixeli, față de colțul ecranului. */

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
interface Size {
  width: number;
  height: number;
}

export const COLBY: Size = { width: 60, height: 53 };
/** Spațiul firului, între țintă și Colby */
const REACH = 32;
const GAP = 8;
/** Cât rămâne liber până la marginea ecranului și în jurul țintei */
const EDGE = 8;
const RING = 5;

export interface Placing {
  ring: Rect;
  colby: { x: number; y: number };
  /** Firele lui Colby sunt în stânga; întors, în dreapta */
  flipped: boolean;
  bubble: { x: number; y: number };
  /** Vârful bulei, spre Colby */
  tail: { side: "left" | "right" | "top" | "bottom"; at: number };
  /** Firul: pleacă din spatele lui Colby și se termină la țintă, drept în sus sau în jos */
  wire: string;
  tip: { x: number; y: number; down: boolean };
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function placeColby(target: Rect, bubble: Size, screen: Size): Placing {
  const ring = {
    left: Math.max(2, target.left - RING), right: Math.min(screen.width - 2, target.right + RING),
    top: target.top - RING, bottom: target.bottom + RING,
  };
  const x = (ring.left + ring.right) / 2;
  const flipped = x > screen.width / 2;
  const colbyX = clamp(flipped ? x - 12 - COLBY.width : x + 12, EDGE, screen.width - EDGE - COLBY.width);

  // Bula stă lângă Colby dacă are loc, altfel în partea opusă țintei
  const rightX = colbyX + COLBY.width + GAP;
  const leftX = colbyX - GAP - bubble.width;
  const fitsRight = rightX + bubble.width <= screen.width - EDGE;
  const beside = fitsRight && (!flipped || leftX < EDGE) ? "right" : leftX >= EDGE ? "left" : null;
  const height = beside ? Math.max(COLBY.height, bubble.height) : COLBY.height + GAP + bubble.height;
  const under = screen.height - EDGE - ring.bottom - REACH - height;
  const below = under >= 0 || under >= ring.top - REACH - height - EDGE;
  const colbyY = below ? ring.bottom + REACH : ring.top - REACH - COLBY.height;

  let spot: Placing["bubble"];
  let tail: Placing["tail"];
  if (beside) {
    const y = below ? colbyY : colbyY + COLBY.height - bubble.height;
    spot = { x: beside === "right" ? rightX : leftX, y };
    tail = { side: beside === "right" ? "left" : "right", at: colbyY + COLBY.height / 2 - y };
  } else {
    const bx = clamp(colbyX + COLBY.width / 2 - bubble.width / 2, EDGE, screen.width - EDGE - bubble.width);
    spot = { x: bx, y: below ? colbyY + COLBY.height + GAP : colbyY - GAP - bubble.height };
    tail = { side: below ? "top" : "bottom", at: colbyX + COLBY.width / 2 - bx };
  }

  const from = { x: colbyX + COLBY.width * (flipped ? 0.69 : 0.31), y: colbyY + COLBY.height * 0.46 };
  const tip = { x, y: below ? ring.bottom + 3 : ring.top - 3, down: !below };
  const away = below ? 1 : -1;
  const wire = `M${from.x} ${from.y}C${x} ${from.y - away * 6} ${x} ${tip.y + away * 30} ${x} ${tip.y + away * 10}`;
  return { ring, colby: { x: colbyX, y: colbyY }, flipped, bubble: spot, tail, wire, tip };
}
