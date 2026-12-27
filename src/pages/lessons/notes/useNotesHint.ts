import { useCallback, useEffect, useState } from "react";
import { useCoachMark } from "../templates/circuit/hooks/useCoachMark";

/** Cât stă fără să atingă nimic până îi arătăm butonul: poate s-a blocat */
const IDLE_MS = 45_000;
/** Pe ecranul de final, după ce a apucat să vadă ce a câștigat */
const END_MS = 2_500;
const SHOWN_MS = 10_000;

const ACTIVITY = ["pointerdown", "pointermove", "keydown", "wheel"] as const;

/**
 * Arată o singură dată pe dispozitiv că ne poți scrie: când stai mult pe loc sau, dacă nu te-ai oprit nicăieri,
 * la finalul primei lecții. Cine a deschis singur notițele nu mai are nevoie de ea.
 */
export function useNotesHint({ enabled, finished }: { enabled: boolean; finished: boolean }) {
  const { active, done } = useCoachMark("notes", 1);
  const [hint, setHint] = useState<string | null>(null);
  const waiting = enabled && active;

  useEffect(() => {
    if (!waiting) return;
    let timer: number;
    const restart = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(show, finished ? END_MS : IDLE_MS);
    };
    const show = () => {
      // E în alt tab: nu ar vedea-o
      if (document.hidden) return restart();
      setHint(finished ? "Cum a fost? Scrie-ne!" : "Ceva nu e clar? Scrie-ne!");
      done();
    };
    restart();
    // La final nu așteptăm să stea: oricum apasă repede pe următoarea
    const events = finished ? [] : ACTIVITY;
    for (const type of events) window.addEventListener(type, restart, { capture: true, passive: true });
    return () => {
      window.clearTimeout(timer);
      for (const type of events) window.removeEventListener(type, restart, { capture: true });
    };
  }, [waiting, finished, done]);

  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(null), SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [hint]);

  const dismiss = useCallback(() => {
    setHint(null);
    done();
  }, [done]);

  return { hint, dismiss };
}
