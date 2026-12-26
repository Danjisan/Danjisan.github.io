import { useRef, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { pathBetween, type ScreenPoint } from "./picking";

/** Prinde degetul peste scenă și ține minte pe unde a trecut, până citește scena drumul. */
export default function Sweep({ path }: { path: RefObject<ScreenPoint[]> }) {
  const last = useRef<ScreenPoint | null>(null);
  const follow = (e: ReactPointerEvent) => {
    if (e.type === "pointermove" && !last.current) return;
    const at = { x: e.clientX, y: e.clientY };
    path.current.push(...pathBetween(last.current ?? at, at));
    last.current = at;
  };
  const stop = () => {
    last.current = null;
  };
  return <div className="home-sweep" onPointerDown={follow} onPointerMove={follow} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop} />;
}
