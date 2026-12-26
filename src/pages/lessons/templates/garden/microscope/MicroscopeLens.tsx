import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useBackToClose } from "../../../../../hooks/useBackToClose";
import {
  FIELD_COLOR,
  MAGNIFICATIONS,
  ZONE_LABEL,
  clampCentre,
  looksAlike,
  slideCaption,
  slideLevel,
  slideShapes,
  whoHasMore,
  zoneNote,
  type Magnification,
  type MicroZone,
  type Point,
  type Shape,
  type SlideInput,
} from "./slides";

export interface LensView {
  potId: string;
  label: string;
  input: SlideInput;
}

function Shapes({ zone, mag, input }: { zone: MicroZone; mag: Magnification; input: SlideInput }) {
  // Obiectul e nou la fiecare oră simulată, dar valorile (rotunjite) rămân de obicei aceleași.
  const key = JSON.stringify(input);
  return useMemo(
    () => <>{slideShapes(zone, mag, JSON.parse(key) as SlideInput).map((s, i) => <ShapeEl key={i} s={s} />)}</>,
    [zone, mag, key],
  );
}

function ShapeEl({ s }: { s: Shape }) {
  if (s.kind === "poly") {
    return <polygon points={s.points.map((p) => p.join(",")).join(" ")} fill={s.fill} stroke={s.stroke} strokeWidth={s.width} />;
  }
  if (s.kind === "line") {
    return (
      <polyline
        points={s.points.map((p) => p.join(",")).join(" ")}
        fill="none"
        stroke={s.stroke}
        strokeWidth={s.width}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }
  return (
    <ellipse
      cx={s.cx}
      cy={s.cy}
      rx={s.rx}
      ry={s.ry}
      transform={s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : undefined}
      fill={s.fill}
      stroke={s.stroke}
      strokeWidth={s.width}
    />
  );
}

const ARROWS: Record<string, Point> = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] };

/** Imaginea rotundă din microscop: un ghiveci sau două, jumătate-jumătate; se mișcă trăgând sau cu săgețile. */
export function LensGlass({ zone, mag, views, title, showIds = true }: {
  zone: MicroZone;
  mag: Magnification;
  views: LensView[];
  title: string;
  /** Literele ghivecelor, în lentilă, la comparație */
  showIds?: boolean;
}) {
  /** Punctul din desen aflat în mijlocul lentilei; la comparație, același pentru amândouă */
  const [wanted, setWanted] = useState<Point>([0, 0]);
  const centre = clampCentre(zone, mag, wanted);
  const grab = useRef<{ from: Point; centre: Point; scale: number } | null>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const split = views.length > 1;

  const onGrab = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = { from: [e.clientX, e.clientY], centre, scale: 200 / e.currentTarget.getBoundingClientRect().width };
  };
  const onDrag = (e: ReactPointerEvent) => {
    if (!grab.current) return;
    const { from, centre: start, scale } = grab.current;
    setWanted(clampCentre(zone, mag, [start[0] - (e.clientX - from[0]) * scale, start[1] - (e.clientY - from[1]) * scale]));
  };
  const onRelease = () => {
    grab.current = null;
  };
  const onArrow = (e: ReactKeyboardEvent) => {
    const step = ARROWS[e.key];
    if (!step) return;
    e.preventDefault();
    setWanted(clampCentre(zone, mag, [centre[0] + step[0], centre[1] + step[1]]));
  };
  const slide = (input: SlideInput) => (
    <g transform={`translate(${-centre[0]} ${-centre[1]})`}>
      <Shapes zone={zone} mag={mag} input={input} />
    </g>
  );

  return (
    <svg
      className="micro-lens-glass"
      viewBox="-100 -100 200 200"
      role="img"
      aria-label={`${title}, mărit de ${mag} de ori. Se mișcă trăgând sau cu săgețile.`}
      tabIndex={0}
      onPointerDown={onGrab}
      onPointerMove={onDrag}
      onPointerUp={onRelease}
      onPointerCancel={onRelease}
      onKeyDown={onArrow}
    >
      <defs>
        <clipPath id={`${uid}-lens`}>
          <circle r="97" />
        </clipPath>
        <clipPath id={`${uid}-left`}>
          <rect x="-100" y="-100" width="100" height="200" />
        </clipPath>
        <clipPath id={`${uid}-right`}>
          <rect x="0" y="-100" width="100" height="200" />
        </clipPath>
        <radialGradient id={`${uid}-vignette`}>
          <stop offset="0.72" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </radialGradient>
      </defs>
      <g clipPath={`url(#${uid}-lens)`}>
        <rect x="-100" y="-100" width="200" height="200" fill={FIELD_COLOR} />
        {split ? (
          <>
            <g clipPath={`url(#${uid}-left)`}>
              {slide(views[0].input)}
            </g>
            <g clipPath={`url(#${uid}-right)`}>
              {slide(views[1].input)}
            </g>
            <line x1="0" y1="-100" x2="0" y2="100" stroke="#1b1726" strokeWidth="1.6" />
            {showIds && views.map((v, i) => (
              <text key={v.potId} x={i === 0 ? -50 : 50} y="-74" className="micro-lens-side">
                {v.potId}
              </text>
            ))}
          </>
        ) : (
          views[0] && slide(views[0].input)
        )}
        <circle r="97" fill={`url(#${uid}-vignette)`} />
      </g>
      <circle r="97" fill="none" stroke="#1b1726" strokeWidth="3" />
    </svg>
  );
}

/** Lentila microscopului: unul sau două ghivece (jumătate-jumătate), la ×100 sau ×400. */
export default function MicroscopeLens({ zone, views, canCompare, comparing, lookFor, onToggleCompare, onClose }: {
  zone: MicroZone;
  views: LensView[];
  canCompare: boolean;
  comparing: boolean;
  /** Dacă există, apare în locul explicației */
  lookFor?: string;
  onToggleCompare: () => void;
  onClose: () => void;
}) {
  const [mag, setMag] = useState<Magnification>(100);
  const closeRef = useRef<HTMLButtonElement>(null);
  useBackToClose(true, onClose);
  const split = views.length > 1;
  const more = split ? whoHasMore(zone, views[0].input, views[1].input) : null;
  const alike = split && looksAlike(zone, views[0].input, views[1].input);
  const title = split
    ? `${ZONE_LABEL[zone]} · ghivecele ${views.map((v) => v.potId).join(" și ")}`
    : `${ZONE_LABEL[zone]} · ghiveciul ${views[0]?.potId ?? ""}`;

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    // În lecție, Escape închide tot ecranul; aici închide doar lentila.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <div className="micro-lens-backdrop" onClick={onClose}>
      <div className="micro-lens" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="micro-lens-head">
          <p className="micro-lens-title">
            <span aria-hidden>🔬</span> {title}
          </p>
          <button ref={closeRef} type="button" className="micro-lens-close" onClick={onClose} aria-label="Închide microscopul">
            ✕
          </button>
        </div>

        <LensGlass key={mag} zone={zone} mag={mag} views={views} title={title} />

        <div className="micro-lens-tools" role="group" aria-label="Mărire">
          {MAGNIFICATIONS.map((m) => (
            <button key={m} type="button" className="bean-lab-chip" aria-pressed={mag === m} onClick={() => setMag(m)}>
              ×{m}
            </button>
          ))}
          {canCompare && (
            <button type="button" className="bean-lab-chip" aria-pressed={comparing} onClick={onToggleCompare}>
              Compară
            </button>
          )}
        </div>

        <p className="micro-lens-note">{zoneNote(zone, mag)} Trage de imagine ca să vezi și alte celule.</p>
        {lookFor ? (
          <p className="micro-lens-caption">{lookFor}</p>
        ) : alike ? (
          <p className="micro-lens-caption">
            <strong>Aproape la fel:</strong> {slideLevel(zone, views[0].input)}. Celulele sunt așezate altfel la fiecare plantă; contează câte sunt și cum arată.
          </p>
        ) : split ? (
          <ul className="micro-lens-levels">
            {views.map((v, i) => (
              <li key={v.potId}>
                <strong>{v.label}:</strong> {slideLevel(zone, v.input)}
                {more?.index === i && `, ${more.what}`}
              </li>
            ))}
          </ul>
        ) : (
          views[0] && <p className="micro-lens-caption">{slideCaption(zone, views[0].input)}</p>
        )}
      </div>
    </div>
  );
}
