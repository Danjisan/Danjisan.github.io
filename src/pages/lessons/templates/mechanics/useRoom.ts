import { useLayoutEffect, useRef, useState } from "react";

/** Cât loc are scena și până unde ajunge bula, măsurate de pe ecran. */
export function useRoom() {
  const rootRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ width: number; height: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const top = topRef.current;
    if (!root || !top) return;
    const measure = () => {
      const next = { width: root.clientWidth, height: root.clientHeight, top: top.offsetHeight };
      setRoom((prev) => (prev && prev.width === next.width && prev.height === next.height && prev.top === next.top ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(top);
    return () => observer.disconnect();
  }, []);
  return { rootRef, topRef, room };
}
