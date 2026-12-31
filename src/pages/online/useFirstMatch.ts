import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

/** true doar când știm sigur că jucătorul nu are niciun meci încheiat; cât se încarcă sau la o eroare, false. */
export function useFirstMatch(userId: string): boolean {
  const [first, setFirst] = useState(false);
  useEffect(() => {
    let current = true;
    void supabase
      .from("quiz_sessions")
      .select("id")
      .eq("status", "finished")
      .or(`player1_id.eq.${userId},player2_id.eq.${userId}`)
      .limit(1)
      .then(({ data, error }) => {
        if (current) setFirst(!error && data?.length === 0);
      });
    return () => {
      current = false;
    };
  }, [userId]);
  return first;
}
