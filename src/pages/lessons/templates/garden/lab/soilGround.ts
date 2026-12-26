/**
 * Gropița din ghiveci, în secțiune (x, y; solul la y = 0), și ce se întâmplă când ceva se lovește de pământ.
 * Doar calcule: o folosesc desenul ghiveciului, degetul și bobul.
 */

/** Sub tulpina care va crește; bobul ajunge puțin în stânga sau în dreapta, după sămânță */
export const HOLE_X = 0;
export const HOLE_RADIUS = 0.019;
export const HOLE_DEPTH = 0.035;
/** Pământul scos stă în două grămăjoare, de o parte și de alta a gropiței */
export const HEAP = { from: HOLE_RADIUS, radius: 0.014, height: 0.009 };
/** Până unde ține pământul în lateral și cât urcă buza peste el */
export const SOIL_EDGE = 0.072;
const RIM = 0.012;

export interface Point {
  x: number;
  y: number;
}

/** Suprafața de care se lovește bobul: buza, pământul, grămăjoarele și gropița, de la stânga la dreapta. */
export const GROUND: Point[] = (() => {
  const heap = (centre: number) =>
    Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI * (1 - i / 8);
      return { x: centre + HEAP.radius * Math.cos(a), y: HEAP.height * Math.sin(a) };
    });
  const hole = Array.from({ length: 21 }, (_, i) => {
    const a = Math.PI * (1 + i / 20);
    return { x: HOLE_X + HOLE_RADIUS * Math.cos(a), y: HOLE_DEPTH * Math.sin(a) };
  });
  const away = HEAP.from + HEAP.radius;
  return [
    { x: -SOIL_EDGE - 0.01, y: RIM },
    { x: -SOIL_EDGE, y: RIM },
    { x: -SOIL_EDGE, y: 0 },
    ...heap(HOLE_X - away),
    ...hole,
    ...heap(HOLE_X + away),
    { x: SOIL_EDGE, y: 0 },
    { x: SOIL_EDGE, y: RIM },
    { x: SOIL_EDGE + 0.01, y: RIM },
  ];
})();

/** Bobul, privit ca un cerc */
export const BEAN_RADIUS = 0.0062;

/** Scoate cercul din pământ; `normal` = încotro a fost împins, dacă a atins ceva. */
export function pushOut(p: Point, radius = BEAN_RADIUS): { at: Point; normal: Point | null } {
  let at = p;
  let normal: Point | null = null;
  // De câteva ori: într-un colț atinge două fețe odată
  for (let round = 0; round < 4; round++) {
    let nearest = Infinity;
    let push: Point | null = null;
    for (let i = 1; i < GROUND.length; i++) {
      const a = GROUND[i - 1];
      const b = GROUND[i];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const t = Math.min(1, Math.max(0, ((at.x - a.x) * dx + (at.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const away = { x: at.x - a.x - dx * t, y: at.y - a.y - dy * t };
      const d = Math.hypot(away.x, away.y);
      if (d < radius && d < nearest && d > 0) {
        nearest = d;
        push = { x: away.x / d, y: away.y / d };
      }
    }
    if (!push) break;
    at = { x: at.x + push.x * (radius - nearest), y: at.y + push.y * (radius - nearest) };
    normal = push;
  }
  return { at, normal };
}

/** Pasul maxim: mai mic decât raza, altfel bobul ar sări prin pământ */
const STRIDE = BEAN_RADIUS / 3;

/** Duce bobul ținut în mână spre deget; pământul îl oprește, iar el alunecă pe lângă. */
export function slideTo(from: Point, to: Point): Point {
  let at = from;
  for (let i = 0; i < 80; i++) {
    const [dx, dy] = [to.x - at.x, to.y - at.y];
    const d = Math.hypot(dx, dy);
    if (d < 1e-5) break;
    const k = Math.min(1, STRIDE / d);
    const next = pushOut({ x: at.x + dx * k, y: at.y + dy * k }).at;
    if (Math.hypot(next.x - at.x, next.y - at.y) < STRIDE / 50) break;
    at = next;
  }
  return at;
}

export interface FallingBean extends Point {
  vx: number;
  vy: number;
}

/** Mai puțin decât în realitate: la scara asta, căderea adevărată nu s-ar vedea */
const GRAVITY = 2.4;
const BOUNCE = 0.32;
const GRIP = 0.9;
const MAX_SPEED = 0.8;
const STEP = 1 / 400;

/** Bobul lăsat din mână: cade, saltă puțin și se rostogolește. */
export function fall(bean: FallingBean, seconds: number): FallingBean {
  let { x, y, vx, vy } = bean;
  for (let left = seconds; left > 0; left -= STEP) {
    const dt = Math.min(STEP, left);
    vy -= GRAVITY * dt;
    const speed = Math.hypot(vx, vy);
    if (speed > MAX_SPEED) {
      vx *= MAX_SPEED / speed;
      vy *= MAX_SPEED / speed;
    }
    const { at, normal } = pushOut({ x: x + vx * dt, y: y + vy * dt });
    x = at.x;
    y = at.y;
    if (!normal) continue;
    const into = vx * normal.x + vy * normal.y;
    if (into >= 0) continue;
    // Loviturile mici nu mai saltă, altfel bobul ar tremura la nesfârșit
    const back = into < -0.06 ? 1 + BOUNCE : 1;
    vx -= back * into * normal.x;
    vy -= back * into * normal.y;
    const grip = into < -0.06 ? GRIP : Math.exp(-7 * dt);
    vx *= grip;
    vy *= grip;
  }
  return { x, y, vx, vy };
}

export const inHole = (p: Point) => Math.abs(p.x - HOLE_X) < HOLE_RADIUS && p.y < -0.012;
