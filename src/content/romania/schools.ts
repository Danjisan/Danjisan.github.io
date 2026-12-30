/** O școală cu clasele 1–12, în aceleași coordonate ca județele */
export interface School {
  /** Codul din registrul ministerului (SIIIR) */
  id: string;
  name: string;
  city: string;
  /** p = primar, g = gimnaziu, l = liceu */
  levels: string;
  x: number;
  y: number;
}

type Row = [id: string, name: string, city: string, levels: string, x: number, y: number];

/** Generate de `tools/map/build_schools.py`: Ministerul Educației, prin Eurostat. Fiecare județ se încarcă doar când îl deschizi. */
const files = import.meta.glob<Row[]>("./schools/*.json", { import: "default" });

export async function loadSchools(county: string): Promise<School[]> {
  const rows = await files[`./schools/${county}.json`]();
  return rows.map(([id, name, city, levels, x, y]) => ({ id, name, city, levels, x, y }));
}

/** Localitatea, dacă numele școlii nu o spune deja */
export function cityOf({ name, city }: School): string | null {
  return name.toLowerCase().includes(city.toLowerCase()) ? null : city;
}

/** „Primar, gimnaziu și liceu” */
export function levelsText(levels: string): string {
  const names = [...levels].map((level) => ({ p: "primar", g: "gimnaziu", l: "liceu" })[level]);
  const text = names.join(", ").replace(/, (?=[^,]*$)/, " și ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Un oraș de marcat pe hartă sau un sector din București */
export interface Town {
  /** Localitatea, ca la școli */
  city: string;
  label: string;
  /** Numărul sectorului, la București */
  sector?: number;
  /** Mijlocul școlilor și raza în care stau cele mai multe */
  x: number;
  y: number;
  radius: number;
}

const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** Localitățile mai mari (cel puțin trei școli, dintre care una cu liceu), de la cea cu cele mai multe școli. */
export function townsOf(schools: School[]): Town[] {
  const cities = new Map<string, School[]>();
  for (const school of schools) cities.set(school.city, [...(cities.get(school.city) ?? []), school]);
  return [...cities]
    .filter(([, list]) => list.length >= 3 && list.some((s) => s.levels.includes("l")))
    .sort(([, a], [, b]) => b.length - a.length)
    .map(([city, list]) => {
      const [x, y] = [middle(list.map((s) => s.x)), middle(list.map((s) => s.y))];
      // Câteva școli au poziția greșită; raza le lasă pe dinafară.
      const far = list.map((s) => Math.hypot(s.x - x, s.y - y)).sort((a, b) => a - b);
      const sector = Number(/Sectorul (\d)/.exec(city)?.[1]) || undefined;
      return { city, label: sector ? `Sector ${sector}` : city, sector, x, y, radius: Math.max(0.012, far[Math.floor(far.length * 0.8)]) };
    });
}

/** Conturul fiecărui oraș marcat: una sau mai multe margini, [x0, y0, x1, y1, …] */
export type Borders = Record<string, number[][]>;

/** Generate de `tools/map/build_towns.py`: ANCPI, unitățile administrative. */
const borderFiles = import.meta.glob<Borders>("./towns/*.json", { import: "default" });

export const loadBorders = (county: string): Promise<Borders> => borderFiles[`./towns/${county}.json`]();
