import { useEffect, useState } from "react";
import { loadBorders, loadSchools, type Borders, type School } from "../../../content/romania/schools";

const NONE: School[] = [];

/** Școlile județului deschis; se încarcă abia când intri în el. */
export function useCountySchools(inside: string | null) {
  const [loaded, setLoaded] = useState<{ county: string; schools: School[] | null; borders?: Borders }>();
  useEffect(() => {
    if (!inside) return;
    let current = true;
    // Fără contururi, harta merge mai departe.
    Promise.all([loadSchools(inside), loadBorders(inside).catch(() => undefined)]).then(
      ([schools, borders]) => current && setLoaded({ county: inside, schools, borders }),
      () => current && setLoaded({ county: inside, schools: null }),
    );
    return () => {
      current = false;
    };
  }, [inside]);
  const ready = loaded?.county === inside ? loaded : undefined;
  return {
    schools: ready?.schools ?? NONE,
    borders: ready?.borders,
    status: !ready ? "loading" : ready.schools ? "ready" : "failed",
  } as const;
}
