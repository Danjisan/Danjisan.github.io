import { useSyncExternalStore } from "react";

const query = () => window.matchMedia("(prefers-reduced-motion: reduce)");
const subscribe = (changed: () => void) => {
  const media = query();
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
};

/** Are animațiile reduse în telefon; se schimbă și cât pagina e deschisă. */
export const usePrefersCalm = () => useSyncExternalStore(subscribe, () => query().matches);
