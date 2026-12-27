import { useEffect, useRef, type ReactNode } from "react";
import SceneAnswer, { type GivenAnswer } from "./SceneAnswer";

/**
 * Vocea lecției. Textul prea lung se derulează; unul nou începe mereu de sus.
 * `question`: bula așteaptă un răspuns, iar partea îngroșată (întrebarea) e subliniată ca și cu markerul.
 * `answer`: răspunsul dat de elev, cu verdictul deasupra explicației.
 */
export default function SceneBubble({ question = false, answer, children }: { question?: boolean; answer?: GivenAnswer | false; children: ReactNode }) {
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
      {answer && <SceneAnswer key={answer.text} {...answer} />}
      <p ref={ref}>{children}</p>
    </div>
  );
}
