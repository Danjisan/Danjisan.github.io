import data from "./counties.json";

/** Un județ pe hartă. România are 10 unități pe lățime, cu mijlocul în (0, 0); y crește spre nord. */
export interface County {
  code: string;
  name: string;
  center: [number, number];
  /** x, y, x, y… */
  outline: number[];
  /** Ilfovul are o gaură: Bucureștiul. */
  holes: number[][];
}

/** Generat de `tools/map/build_counties.py` din Natural Earth (domeniu public). */
export const COUNTIES = data as unknown as County[];

export const countyByCode = (code: string | null) => COUNTIES.find((c) => c.code === code) ?? null;
