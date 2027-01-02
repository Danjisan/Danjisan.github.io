import { configurationOf } from "./shellModel";

/** Locul primelor 20 de elemente în tabelul periodic. */

/** Grupele principale: numărul de acum și cel vechi, care încă apare în unele manuale */
export const GROUPS = [
  { group: 1, old: "IA" },
  { group: 2, old: "IIA" },
  { group: 13, old: "IIIA" },
  { group: 14, old: "IVA" },
  { group: 15, old: "VA" },
  { group: 16, old: "VIA" },
  { group: 17, old: "VIIA" },
  { group: 18, old: "VIIIA" },
];

/** „17 (VIIA)” */
export const groupText = (group: number) => `${group} (${GROUPS.find((g) => g.group === group)!.old})`;

export const outerOf = (z: number) => configurationOf(z).at(-1)!;

/** Perioada = câte straturi au electroni. Grupa = electronii de pe ultimul, plus 10 de la trei în sus. Heliul face excepție. */
export function placeOf(z: number): { group: number; period: number } {
  const outer = outerOf(z);
  return { group: z === 2 ? 18 : outer >= 3 ? outer + 10 : outer, period: configurationOf(z).length };
}
