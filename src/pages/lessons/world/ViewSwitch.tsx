import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { selectionUrl, type Selection } from "../../../content/lessonSelection";

type View = "study" | "map" | "front";

const icon = (children: ReactNode) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    {children}
  </svg>
);
const VIEWS: { id: View; name: string; icon: ReactNode }[] = [
  { id: "study", name: "Listă", icon: icon(
      <>
        <path d="M10 6h10M10 12h10M10 18h10" />
        <g fill="currentColor" stroke="none">
          <circle cx="5" cy="6" r="1.7" />
          <circle cx="5" cy="12" r="1.7" />
          <circle cx="5" cy="18" r="1.7" />
        </g>
      </>,
    ) },
  {
    id: "map",
    name: "Harta de sus",
    icon: icon(<path strokeLinejoin="round" d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20" />),
  },
  {
    id: "front",
    name: "Harta din lateral",
    icon: icon(
      <>
        <path d="M12 22V4M12 16C6 16 5 13 5 8M12 13c6 0 7-3 7-7" />
        <g fill="currentColor">
          <circle cx="12" cy="3.5" r="1.6" />
          <circle cx="5" cy="7" r="1.6" />
          <circle cx="19" cy="5" r="1.6" />
        </g>
      </>,
    ),
  },
];
/** Cât ții apăsat până apar toate vederile */
const HOLD_MS = 400;

/**
 * Listă, harta de sus, harta din lateral, pe un singur buton. Simbolul arată unde ajungi la o atingere;
 * ținut apăsat, butonul le arată pe toate trei.
 */
export default function ViewSwitch({ selection }: { selection: Selection }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  /** Apăsarea lungă se termină tot cu un click, care nu trebuie să schimbe vederea */
  const held = useRef(false);

  const at = Math.max(0, VIEWS.findIndex((v) => v.id === selection.mode));
  const next = VIEWS[(at + 1) % VIEWS.length];
  const go = (mode: View) => {
    setOpen(false);
    // Din hartă, lista se deschide la capitolul lecției, nu direct în ea
    const lesson = mode === "study" ? undefined : selection.lesson;
    if (mode !== selection.mode) navigate(selectionUrl({ ...selection, mode, lesson }), { replace: selection.mode !== "study" });
  };

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div className="view-switch" ref={root}>
      <button
        type="button"
        className="view-switch-button"
        aria-label={`Vezi: ${next.name}`}
        title={`${next.name}. Ține apăsat pentru toate vederile`}
        aria-expanded={open}
        onPointerDown={() => {
          held.current = false;
          timer.current = window.setTimeout(() => {
            held.current = true;
            setOpen(true);
          }, HOLD_MS);
        }}
        onPointerUp={() => clearTimeout(timer.current)}
        onPointerLeave={() => clearTimeout(timer.current)}
        onPointerCancel={() => clearTimeout(timer.current)}
        onContextMenu={(e) => {
          e.preventDefault();
          setOpen(true);
        }}
        onKeyDown={(e) => {
          held.current = false;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        onClick={() => {
          if (held.current) held.current = false;
          else if (open) setOpen(false);
          else go(next.id);
        }}
      >
        {next.icon}
      </button>
      {open && (
        <div className="view-switch-menu" role="group" aria-label="Cum vezi lecțiile">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" aria-pressed={v === VIEWS[at]} onClick={() => go(v.id)}>
              {v.icon}
              {v.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
