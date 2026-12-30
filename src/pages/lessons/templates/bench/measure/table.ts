/** Tabelul de măsurători: ce scrie elevul, exact cum a scris, și ce e de verificat. Fără desen. */

export interface Column {
  key: string;
  /** „Masa” */
  name: string;
  /** Numele întreg, pentru fișă, când în rândul de jos nu încape */
  title?: string;
  /** „g”; gol la observații */
  unit: string;
  /** O observație aleasă din câteva, în loc de un număr: „aprins”, „stins” */
  choices?: string[];
  /** Se scrie o singură dată: o prezicere nu se schimbă după ce ai văzut */
  once?: boolean;
  /** Unde să se uite din nou, fără răspuns */
  help: string;
  /** Cât se acceptă diferență */
  within: number;
}
/**
 * Un rând și ce ar trebui să iasă, socotit din ce a scris elevul în celelalte coloane. Așa, o citire greșită nu le strică și
 * pe următoarele. Coloanele fără `expect` nu se verifică.
 */
export interface Row {
  id: string;
  /** Cum se vede în tabel: „A”, „Lună” */
  tag: string;
  /** „la corpul A”, „pe Lună” */
  name: string;
  expect: Record<string, (written: Numbers) => number | string>;
}
export type Numbers = Record<string, number>;
/** Pe rând, apoi pe coloană: textul scris */
export type Entries = Record<string, Record<string, string>>;
export type Key = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "," | "back";

const MAX_WHOLE = 4;
const MAX_DECIMALS = 2;

/** Textul după o apăsare. Tastele care nu au sens nu fac nimic. */
export function typed(text: string, key: Key): string {
  if (key === "back") return text.slice(0, -1);
  if (key === ",") return text.includes(",") ? text : `${text || "0"},`;
  const [whole, decimals] = text.split(",");
  if (decimals !== undefined) return decimals.length < MAX_DECIMALS ? text + key : text;
  if (whole === "0") return key;
  return whole.length < MAX_WHOLE ? text + key : text;
}

/** Tasta apăsată pe un calculator; punctul e tot virgulă */
export function keyFrom(pressed: string): Key | null {
  if (/^\d$/.test(pressed)) return pressed as Key;
  if (pressed === "," || pressed === ".") return ",";
  return pressed === "Backspace" ? "back" : null;
}

export const numberOf = (text: string | undefined): number | null => (text ? Number(text.replace(",", ".")) : null);

export const numbersOf = (written: Record<string, string> = {}): Numbers =>
  Object.fromEntries(Object.entries(written).flatMap(([key, text]) => (/^\d/.test(text) ? [[key, numberOf(text)!]] : [])));

export const isFull = (columns: Column[], rows: Row[], entries: Entries) =>
  rows.every(({ id }) => columns.every(({ key }) => entries[id]?.[key]));

/** Căsuțele completate care nu se potrivesc */
export function toCheck(columns: Column[], rows: Row[], entries: Entries): { row: Row; column: Column }[] {
  return rows.flatMap((row) => {
    const written = numbersOf(entries[row.id]);
    return columns.filter(({ key, within }) => {
      const text = entries[row.id]?.[key];
      if (!text || !row.expect[key]) return false;
      const expected = row.expect[key](written);
      if (typeof expected === "string") return text !== expected;
      // Lipsește o cifră din care se socotește: nu se poate verifica încă
      return !Number.isNaN(expected) && !(Math.abs(written[key] - expected) <= within + 1e-9);
    }).map((column) => ({ row, column }));
  });
}

/** Coloana goală care urmează pe același rând */
export const nextEmpty = (columns: Column[], written: Record<string, string> = {}): string | null =>
  columns.find(({ key }) => !written[key])?.key ?? null;
