import { useEffect, useRef, type ReactNode } from "react";

/** Vocea lecției. Textul prea lung se derulează; unul nou începe mereu de sus. */
export default function SceneBubble({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const shown = useRef("");
  useEffect(() => {
    const el = ref.current;
    const text = el?.textContent ?? "";
    if (!el || text === shown.current) return;
    shown.current = text;
    el.scrollTop = 0;
  });
  return (
    <div className="scene-bubble" role="status">
      <p ref={ref}>{children}</p>
    </div>
  );
}
