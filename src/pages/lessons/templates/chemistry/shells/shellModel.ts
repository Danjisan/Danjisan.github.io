/**
 * Regulile straturilor pentru primele 20 de elemente, fără nimic despre desen.
 * Straturile sunt numerotate de la 0, de la nucleu spre exterior; pe ecran se scrie `shell + 1`.
 */

/**
 * Câți electroni ajung pe fiecare strat la primele 20 de elemente: 2, 8, 8, 2.
 * Al treilea poate ține până la 18, dar la K și Ca se oprește la 8, iar următorii trec pe al patrulea.
 */
export const SHELL_LIMITS = [2, 8, 8, 2] as const;
export const SHELL_COUNT = SHELL_LIMITS.length;
/** Stratul care e „stabil cu 8”, nu plin */
export const STABLE_SHELL = 2;
export const MAX_Z = 20;

/** Locurile desenate pe fiecare strat */
export const SEATS = [2, 8, 8, 8] as const;

export interface Element {
  symbol: string;
  z: number;
  name: string;
  /** Cum începe propoziția despre el */
  subject: string;
}

/** Primele 20, în ordinea numărului atomic */
export const ELEMENTS: Element[] = [
  { symbol: "H", z: 1, name: "Hidrogen", subject: "Hidrogenul" },
  { symbol: "He", z: 2, name: "Heliu", subject: "Heliul" },
  { symbol: "Li", z: 3, name: "Litiu", subject: "Litiul" },
  { symbol: "Be", z: 4, name: "Beriliu", subject: "Beriliul" },
  { symbol: "B", z: 5, name: "Bor", subject: "Borul" },
  { symbol: "C", z: 6, name: "Carbon", subject: "Carbonul" },
  { symbol: "N", z: 7, name: "Azot", subject: "Azotul" },
  { symbol: "O", z: 8, name: "Oxigen", subject: "Oxigenul" },
  { symbol: "F", z: 9, name: "Fluor", subject: "Fluorul" },
  { symbol: "Ne", z: 10, name: "Neon", subject: "Neonul" },
  { symbol: "Na", z: 11, name: "Sodiu", subject: "Sodiul" },
  { symbol: "Mg", z: 12, name: "Magneziu", subject: "Magneziul" },
  { symbol: "Al", z: 13, name: "Aluminiu", subject: "Aluminiul" },
  { symbol: "Si", z: 14, name: "Siliciu", subject: "Siliciul" },
  { symbol: "P", z: 15, name: "Fosfor", subject: "Fosforul" },
  { symbol: "S", z: 16, name: "Sulf", subject: "Sulful" },
  { symbol: "Cl", z: 17, name: "Clor", subject: "Clorul" },
  { symbol: "Ar", z: 18, name: "Argon", subject: "Argonul" },
  { symbol: "K", z: 19, name: "Potasiu", subject: "Potasiul" },
  { symbol: "Ca", z: 20, name: "Calciu", subject: "Calciul" },
];

export const elementAt = (z: number): Element => ELEMENTS[z - 1];

/** Configurația corectă, de exemplu 11 → [2, 8, 1] */
export function configurationOf(z: number): number[] {
  if (!Number.isInteger(z) || z < 1 || z > MAX_Z) throw new RangeError(`Doar Z de la 1 la ${MAX_Z}, nu ${z}`);
  const shells: number[] = [];
  let left = z;
  for (const limit of SHELL_LIMITS) {
    if (left === 0) break;
    shells.push(Math.min(limit, left));
    left -= shells[shells.length - 1];
  }
  return shells;
}

/** Câți electroni sunt pe fiecare din cele patru straturi, cu 0 unde nu e niciunul */
export const countsOf = (z: number): number[] => {
  const shells = configurationOf(z);
  return SHELL_LIMITS.map((_, shell) => shells[shell] ?? 0);
};

/**
 * De ce nu poate sta un electron pe strat:
 * `full` = nu mai încape; `stable` = al treilea are 8; `inner` = `shell` e un strat mai aproape de nucleu, cu loc liber.
 */
export type Refusal = { why: "full" | "stable" | "inner"; shell: number };

/** `counts` = câți electroni sunt deja pe fiecare strat */
export function refusalAt(counts: number[], shell: number): Refusal | null {
  if (counts[shell] >= SHELL_LIMITS[shell]) return { why: shell === STABLE_SHELL ? "stable" : "full", shell };
  const inner = SHELL_LIMITS.findIndex((limit, i) => i < shell && counts[i] < limit);
  return inner < 0 ? null : { why: "inner", shell: inner };
}

/** Unghiul unui loc, în radiani. Rândurile sunt decalate, iar sus rămâne loc de numere. */
export function seatAngle(shell: number, seat: number): number {
  const eighth = Math.PI / 4;
  return eighth / 4 + (shell % 2) * (eighth / 2) + (seat * 2 * Math.PI) / SEATS[shell];
}

/** Ordinea în care se ocupă locurile: întâi față în față */
const SPREAD = [0, 4, 2, 6, 1, 5, 3, 7];

/** Locurile ocupate de primii `count` electroni ai unui strat; cei puși rămân pe loc când vine altul */
export const seatsOf = (shell: number, count: number): number[] => SPREAD.filter((seat) => seat < SEATS[shell]).slice(0, count);
