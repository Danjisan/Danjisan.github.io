import { ArrowRight, Check, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { comesAlone, hasNews, tipsFor, topicOf, type Tip, type Topic } from "../../content/colbyTips";
import type { Selection } from "../../content/lessonSelection";
import type { ExerciseInfo } from "../../pages/lessons/world/useExercises";
import { Colby, ColbyFace } from "./Colby";
import { countVisit, markTold } from "./colbyMemory";
import { placeColby, type Placing } from "./placeColby";

/** Butonul cu fața lui Colby. Apăsat, Colby iese și îți arată, pe rând, ce poți face în locul în care ești. */
export default function ColbyGuide({ selection, info }: { selection: Selection; info: ExerciseInfo }) {
  const [memory, setMemory] = useState(countVisit);
  const [tips, setTips] = useState<Tip[] | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const topic = topicOf(selection);

  const call = () => setTips(tipsFor(memory, selection, info));
  const alone = comesAlone(memory, topic);
  useEffect(() => {
    // Așteaptă puțin, ca să vezi întâi pagina
    const timer = alone ? window.setTimeout(call, 700) : 0;
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- vine singur o dată pentru fiecare loc, nu la orice schimbare
  }, [topic]);

  const news = !tips && hasNews(memory, topic);
  return (
    <>
      <button
        ref={button}
        type="button"
        className="colby-button"
        data-colby="colby"
        aria-label={news ? "Colby: are ceva nou de arătat" : "Întreabă-l pe Colby"}
        title="Colby te ajută"
        aria-expanded={tips !== null}
        onClick={() => (tips ? setTips(null) : call())}
      >
        <ColbyFace />
        {news && <span className="colby-news" aria-hidden="true" />}
      </button>
      {tips && createPortal(
        <Tour tips={tips} button={button} onTold={(t) => setMemory(markTold([t]))} onClose={() => setTips(null)} />,
        document.body,
      )}
    </>
  );
}

/** Primul loc din listă care se vede pe ecran */
function findTarget(names: string[]): Element | null {
  for (const name of names) {
    for (const element of document.querySelectorAll(`[data-colby="${name}"]`)) {
      if (element.getBoundingClientRect().width > 0) return element;
    }
  }
  return null;
}

/** Cât așteaptă o țintă care nu e încă pe ecran, până trece mai departe */
const PATIENCE_MS = 300;

/** Pagina de dedesubt rămâne vie. Apeși unde arată Colby și trece la pasul următor; apeși în altă parte și pleacă. */
function Tour({ tips, button, onTold, onClose }: {
  tips: Tip[];
  button: RefObject<HTMLButtonElement | null>;
  onTold: (topic: Topic) => void;
  onClose: () => void;
}) {
  const [at, setAt] = useState(0);
  const [placing, setPlacing] = useState<Placing | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  /** Ce arăta înainte de apăsare: pagina se schimbă înaintea verificării de mai jos */
  const pointed = useRef<DOMRect | null>(null);
  const tip = tips[at];
  const last = at === tips.length - 1;

  const next = () => (last ? onClose() : setAt(at + 1));
  const act = useRef({ next, onClose, onTold });
  act.current = { next, onClose, onTold };

  // Ținta se poate mișca (harta zboară, pagina se derulează), deci locul se recitește la fiecare cadru
  useLayoutEffect(() => {
    pointed.current = null;
    let frame = 0;
    let shown = "";
    let seen = false;
    const started = performance.now();
    const follow = () => {
      const target = findTarget(tip.at ?? ["colby"]);
      if (target && bubble.current) {
        const { innerWidth: width, innerHeight: height } = window;
        const r = target.getBoundingClientRect();
        pointed.current = r;
        if (!seen) {
          seen = true;
          act.current.onTold(tip.topic);
          if (r.top < 8 || r.bottom > height - 8) {
            const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
            target.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
          }
        }
        const { offsetWidth, offsetHeight } = bubble.current;
        const place = placeColby(r, { width: offsetWidth, height: offsetHeight }, { width, height });
        const now = JSON.stringify(place);
        if (now !== shown) setPlacing(place);
        shown = now;
      } else if (!target && !seen && performance.now() - started > PATIENCE_MS) {
        return act.current.next();
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [tip]);

  useEffect(() => {
    let timer = 0;
    const click = (e: MouseEvent) => {
      const clicked = e.target as Element;
      if (!clicked.isConnected || root.current?.contains(clicked) || button.current?.contains(clicked)) return;
      // Deschizi sau închizi meniul: Colby rămâne și își caută din nou ținta
      if (clicked.closest('[data-colby="menu"]')) return;
      const r = pointed.current;
      const hit = r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      // Pagina apucă întâi să răspundă la apăsare
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        const now = tip.at && findTarget(tip.at);
        // Ai făcut pasul, poate chiar în alt loc decât cel arătat
        if (hit || (tip.at && !now)) act.current.next();
        else act.current.onClose();
      }, 120);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && act.current.onClose();
    document.addEventListener("click", click);
    document.addEventListener("keydown", key);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", click);
      document.removeEventListener("keydown", key);
    };
  }, [tip, button]);

  const leave = () => {
    button.current?.focus({ preventScroll: true });
    onClose();
  };
  const p = placing;
  return (
    <div className="colby-tour" ref={root} role="region" aria-label="Colby" style={{ visibility: p ? undefined : "hidden" }}>
      {p && (
        <>
          <span
            className="colby-ring"
            style={{ left: p.ring.left, top: p.ring.top, width: p.ring.right - p.ring.left, height: p.ring.bottom - p.ring.top }}
          />
          <svg className="colby-wire" aria-hidden="true">
            <g>
              <path d={p.wire} className="colby-wire-edge" />
              <path d={p.wire} />
              <path d="M0 0L-9 14H9Z" className="colby-tip" transform={`translate(${p.tip.x} ${p.tip.y}) rotate(${p.tip.down ? 180 : 0})`} />
            </g>
          </svg>
          <div className={`colby-body ${p.flipped ? "flipped" : ""}`} style={{ left: p.colby.x, top: p.colby.y }}><Colby /></div>
        </>
      )}
      <div className="colby-bubble" ref={bubble} style={{ left: p?.bubble.x ?? 0, top: p?.bubble.y ?? 0 }}>
        {p && <span className={`colby-tail ${p.tail.side}`} style={{ [p.tail.side === "left" || p.tail.side === "right" ? "top" : "left"]: p.tail.at - 6 }} />}
        <p aria-live="polite">
          {tip.text}
          {tip.link && <> <Link to={tip.link.to} onClick={onClose}>{tip.link.label}</Link></>}
        </p>
        <button type="button" className="colby-next" aria-label={last ? "Am înțeles" : "Mai departe"} onClick={last ? leave : next}>
          {last ? <Check size={20} aria-hidden /> : <ArrowRight size={20} aria-hidden />}
        </button>
        {!last && <button type="button" className="colby-close" aria-label="Închide" onClick={leave}><X size={14} aria-hidden /></button>}
      </div>
    </div>
  );
}
