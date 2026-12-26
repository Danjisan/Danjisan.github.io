import type { VariantId } from "./PieceCompare";

/**
 * Întrerupătorul: mărimi și variante. Capătul `a` e în față, `b` în spate, ca în `layout.ts`.
 * Cu lamelă: soclu de 73 × 34 mm și 30 mm înălțime, ca Fisher S00383 (https://www.fishersci.com/shop/products/knife-switch-binding-posts-4/S00383).
 * Basculant: decupaj de 21,2 × 15 mm, ca seria KCD1 (https://www.lcsc.com/blog/kcd1-switches-rocker-switches-guide/).
 */
export const KNIFE_MM = { length: 73, width: 34, height: 30 };
export const ROCKER_MM = { length: 21.2, width: 15 };

/** Soclul are pe masă lungimea de la proba 1; basculantul e mărit până la aceeași lățime. */
const KNIFE = 0.98 / KNIFE_MM.length;
const ROCKER = 0.48 / ROCKER_MM.width;

export const KNIFE_BASE = { x: KNIFE_MM.width * KNIFE, y: 0.14, z: KNIFE_MM.length * KNIFE };
export const ROCKER_BOX = { x: 0.48, y: 0.34, z: ROCKER_MM.length * ROCKER };

/** De la mijloc la fiecare clemă de cupru */
export const JAW = 0.31;
/** Balamaua, în spate: lamela ridicată nu acoperă capătul din spate */
export const HINGE_Y = 0.29;
/** Cât se ridică lamela, respectiv cât se înclină clapeta (radiani) */
export const OPEN_ANGLE = 0.8;
export const TILT = 0.2;
/** Până unde ajunge mânerul, măsurat de la balama */
export const HANDLE_END = 0.98;

/** Ales de Dan: A. */
export const SWITCH_INFO: Record<VariantId, { name: string; text: string }> = {
  A: { name: "Cu lamelă", text: "Ca în laborator. Vezi cum lamela de cupru atinge contactul." },
  B: { name: "Basculant", text: "Ca la lampă, dar transparent: placa de cupru se leagănă pe contact." },
  C: { name: "De manual", text: "Lamelă groasă și contururi, ca un desen." },
};

export const SWITCH_STATES = [
  { on: false, label: "Deschis", text: "drumul e întrerupt, deci curentul nu trece." },
  { on: true, label: "Închis", text: "cuprul atinge contactul, deci curentul trece." },
];
