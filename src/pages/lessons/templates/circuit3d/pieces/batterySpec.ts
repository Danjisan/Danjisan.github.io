import { CatmullRomCurve3, Vector3 } from "three";
import { BATTERY_AT, BATTERY_LEAD_Z, BATTERY_REACH, BATTERY_SIZE, TERMINAL_Y } from "../layout";
import type { VariantId } from "./PieceCompare";

/**
 * Bateria de 9 V: mărimi, variante și firele capacului.
 * Mărimile vin din desenul Duracell MN1604 (6LR61), cotele maxime IEC/ANSI:
 * https://hallaweb.jlab.org/tech/Detectors/public_html/manuals/data_sheets-manuals/D-F/D/duracell/MN1604.pdf
 */
export const BATTERY_MM = {
  /** Fără borne; cu ele, 48,5 */
  length: 46.4,
  total: 48.5,
  width: 26.5,
  thickness: 17.5,
  /** Între centrele bornelor (12,45–12,95) */
  pitch: 12.7,
  /** Una dintre cele 6 celule LR61: cu 3,5 mm mai scurtă decât AAAA (8,3 × 42,5) */
  cell: 8.3,
  cellLength: 39,
};

/** Bateria e mult mai mare decât LED-ul, deci pe masă e mărită mai puțin decât el. */
export const MM = 0.0395;

/** Culcată pe masă, cu bornele spre stânga: x = lungimea, y = grosimea, z = lățimea. */
export const BATTERY_BOX = {
  x: BATTERY_MM.length * MM,
  y: BATTERY_MM.thickness * MM,
  z: BATTERY_MM.width * MM,
};
/** Mijlocul corpului față de `BATTERY_AT`: marginea din dreapta rămâne unde era la proba 1 */
export const BODY_X = BATTERY_SIZE.x / 2 - BATTERY_BOX.x / 2;
/** Capătul cu borne */
export const FACE_X = BODY_X - BATTERY_BOX.x / 2;
/** Capacul: plăcuța de plastic prinsă pe borne */
export const CAP = { from: FACE_X - 0.02, thickness: 0.16, width: 12.5 * MM, length: 25.5 * MM };

/** Borna + e spre spate, − spre elev */
export const SNAP_Z = { plus: (-BATTERY_MM.pitch / 2) * MM, minus: (BATTERY_MM.pitch / 2) * MM };

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const capX = CAP.from - CAP.thickness / 2;
const capTop = BATTERY_BOX.y / 2 + CAP.width / 2;
const leadZ = BATTERY_LEAD_Z - BATTERY_AT.z;

/** Ambele fire ies din mijlocul capacului, ca la cel adevărat, și se termină exact în capetele din `layout.ts`. */
export const MINUS_LEAD = new CatmullRomCurve3([
  v(capX, capTop - 0.08, -0.07),
  v(capX - 0.06, capTop + 0.09, -0.24),
  v(-BATTERY_REACH - 0.2, 0.42, leadZ + 0.26),
  v(-BATTERY_REACH, TERMINAL_Y, leadZ),
]);
/** Cel roșu stă pe marginea din spate a bateriei: nu acoperă nici semnele tipărite, nici capătul −. */
export const PLUS_LEAD = new CatmullRomCurve3([
  v(capX, capTop - 0.08, 0.07),
  v(capX + 0.05, capTop + 0.12, -0.12),
  v(-0.72, 0.76, -0.38),
  v(-0.2, 0.75, -0.43),
  v(0.36, 0.74, -0.47),
  v(BATTERY_REACH - 0.06, 0.48, leadZ + 0.24),
  v(BATTERY_REACH, TERMINAL_Y, leadZ),
]);

/** Aleasă de Dan: B. */
export const BATTERY_INFO: Record<VariantId, { name: string; text: string }> = {
  A: { name: "Adevărată", text: "Înveliș de metal, ca în magazin. + e borna mică, − e cea mare." },
  B: { name: "Cu fereastră", text: "6LR61 înseamnă 6 celule LR61: 6 × 1,5 V = 9 V." },
  C: { name: "De manual", text: "Conturată, ca un desen. Jumătatea roșie e +, cea neagră e −." },
};
