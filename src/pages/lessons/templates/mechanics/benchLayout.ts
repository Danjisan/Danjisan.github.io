import { LENS_RADIUS, RULER_CM, RULER_PAD } from "./rulerScale";
import { LOAD_IDS, MASSES, MASS_IDS, MAX_GRAMS, SPRINGS, gramsOf, reachOf, sizeOf, type LoadId } from "./springModel";

/** Unde stă fiecare lucru pe ecran, în px. Scara riglei iese din înălțimea care rămâne liberă. */

/** Locul de jos: tabelul, tava și rândul de scris. Tastele deschise acoperă tava, nu și tabelul (`.mech-notes`). */
export const KEYS_SPACE = 230;
/** De la bulă până la capătul de sus al resortului: aici stă brațul stativului */
const ARM_SPACE = 30;
/** De la ac până la prima masă */
const HOOK_DROP = 18;
const MASS_GAP = 4;
/** Sub atât, un centimetru e prea mic: telefonul e culcat */
const MIN_PX_PER_CM = 7;
/** Pe tabletă și PC masa rămâne strânsă, la mijloc */
const MAX_WIDTH = 420;
const MARGIN = 12;
/** Marginea albă și conturul lupei */
export const LENS_RIM = 4;

export const TRAY = { height: 92, bottom: 68 };

export interface Point {
  x: number;
  y: number;
}

export interface Bench {
  pxPerCm: number;
  /** Nu încape: telefonul trebuie ținut în picioare */
  cramped: boolean;
  /** Unde începe masa de lucru */
  tableY: number;
  rodX: number;
  /** Capătul de sus al resortului, unde se prinde și zeroul riglei */
  top: Point;
  /** Colțul din stânga sus al riglei prinse */
  ruler: Point;
  /** Colțul din stânga sus al riglei sprijinite în dreapta */
  parked: Point;
  rulerHeight: number;
  lensX: number;
  /** Lupa nu iese din spațiul liber */
  lensRange: [number, number];
  tray: { left: number; top: number; width: number; slot: number };
}

/** Mijlocul fiecărei mase agățate, măsurat de la ac în jos */
export function stackOffsets(hung: readonly LoadId[]): number[] {
  let y = HOOK_DROP;
  return hung.map((id) => {
    const { height } = sizeOf(id);
    const middle = y + height / 2;
    y += height + MASS_GAP;
    return middle;
  });
}

export const stackHeight = (hung: readonly LoadId[]) =>
  hung.length === 0 ? HOOK_DROP : HOOK_DROP + hung.reduce((sum, id) => sum + sizeOf(id).height + MASS_GAP, -MASS_GAP);

/** Toate combinațiile care încap pe cârlig */
export const LOADS: LoadId[][] = [
  ...Array.from({ length: 2 ** MASS_IDS.length }, (_, bits) => MASS_IDS.filter((_id, i) => bits & (1 << i)))
    .filter((ids) => ids.reduce((sum, id) => sum + MASSES[id].grams, 0) <= MAX_GRAMS),
  ["parcel"],
];

/** `top` = până unde ajunge bula, de sus. */
export function benchLayout({ width, height, top }: { width: number; height: number; top: number }): Bench {
  const inner = Math.min(width, MAX_WIDTH);
  const left = (width - inner) / 2;
  const tableY = height - KEYS_SPACE;
  const topY = top + ARM_SPACE;
  // Cât de mare poate fi un centimetru, ca nici cea mai lungă oscilație să nu atingă masa de lucru
  const pxPerCm = Math.min(...LOADS.flatMap((ids) =>
    Object.values(SPRINGS).map((spring) => (tableY - topY - stackHeight(ids)) / reachOf(spring, gramsOf(ids, spring)))));
  const rulerHeight = RULER_CM * pxPerCm + 2 * RULER_PAD;
  const lens = LENS_RADIUS + LENS_RIM;
  const trayWidth = inner - 2 * MARGIN;
  return {
    pxPerCm,
    cramped: pxPerCm < MIN_PX_PER_CM,
    tableY,
    rodX: left + 34,
    top: { x: left + 98, y: topY },
    ruler: { x: left + 140, y: topY - RULER_PAD },
    parked: { x: left + inner - 80, y: tableY + 6 - rulerHeight },
    rulerHeight,
    lensX: left + inner - MARGIN - lens,
    lensRange: [top + lens, tableY - lens],
    tray: { left: left + MARGIN, top: height - TRAY.bottom - TRAY.height, width: trayWidth, slot: trayWidth / LOAD_IDS.length },
  };
}

export const lensYAt = ({ lensRange: [min, max] }: Bench, needleY: number) => Math.max(min, Math.min(max, needleY));

export const trayPlace = ({ tray }: Bench, id: LoadId): Point => ({
  x: tray.left + tray.slot * (LOAD_IDS.indexOf(id) + 0.5),
  y: tray.top + 34,
});

/** Masa ținută în mână e destul de aproape de cârlig sau de masele agățate deja */
export function isAtHook(bench: Bench, needleY: number, hung: readonly LoadId[], at: Point): boolean {
  return Math.abs(at.x - bench.top.x) < 62 && at.y > needleY - 40 && at.y < needleY + stackHeight(hung) + 60;
}

/** Rigla e destul de aproape de resort; `at` = colțul din stânga sus. Se prinde ușor, așezarea greșită vine mai târziu. */
export const isAtSpring = ({ ruler }: Bench, at: Point) =>
  Math.abs(at.x - ruler.x) < 75 && Math.abs(at.y - ruler.y) < 130;
