import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import type { XpByCounty } from "./map/influence";

/** Cât XP a strâns jucătorul în fiecare județ. null = se încarcă. */
export function useCountyXp(userId: string): { xp: XpByCounty | null; failed: boolean } {
  const [state, setState] = useState<{ xp: XpByCounty | null; failed: boolean }>({ xp: null, failed: false });
  useEffect(() => {
    let current = true;
    void supabase
      .from("county_xp")
      .select("county_code, xp")
      .eq("user_id", userId)
      .then(({ data, error }) => {
        if (!current) return;
        setState({ xp: Object.fromEntries((data ?? []).map((row) => [row.county_code, row.xp])), failed: Boolean(error) });
      });
    return () => {
      current = false;
    };
  }, [userId]);
  return state;
}
