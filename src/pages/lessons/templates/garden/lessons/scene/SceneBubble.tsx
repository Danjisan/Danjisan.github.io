import { useEffect, useRef, type ReactNode } from "react";

/**
 * Vocea lecției. Textul prea lung se derulează; unul nou începe mereu de sus.
 * `question`: bula așteaptă un răspuns, iar partea îngroșată (întrebarea) e subliniată ca și cu markerul.
 */
export default function SceneBubble({ question = false, children }: { question?: boolean; children: ReactNode }) {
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
    <div className={`scene-bubble${question ? " is-question" : ""}`} role="status">
      <p ref={ref}>{children}</p>
    </div>
  );
}
