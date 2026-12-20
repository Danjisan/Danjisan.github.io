import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { PlantState } from "../engine/types";
import {
  FIELD_COLOR,
  MAGNIFICATIONS,
  ZONE_LABEL,
  ZONE_NOTE,
  slideCaption,
  slideLevel,
  slideShapes,
  type Magnification,
  type MicroZone,
  type Shape,
} from "./slides";

export interface LensView {
  potId: string;
  label: string;
  plant: PlantState;
}

function Shapes({ zone, mag, plant }: { zone: MicroZone; mag: Magnification; plant: PlantState }) {
  // Rotunjit, ca desenul să nu se refacă la fiecare oră simulată pentru diferențe invizibile.
  const chlorophyll = Math.round(plant.chlorophyll * 50) / 50;
  const starchReserve = Math.round(plant.starchReserve * 50) / 50;
  const shapes = useMemo(
    () => slideShapes(zone, mag, { chlorophyll, starchReserve }),
    [zone, mag, chlorophyll, starchReserve],
  );
  return <>{shapes.map((s, i) => <ShapeEl key={i} s={s} />)}</>;
}

function ShapeEl({ s }: { s: Shape }) {
  if (s.kind === "poly") {
    return <polygon points={s.points.map((p) => p.join(",")).join(" ")} fill={s.fill} stroke={s.stroke} strokeWidth={s.width} />;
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

/** Lentila microscopului: unul sau două ghivece (jumătate-jumătate), la ×100 sau ×400. */
export default function MicroscopeLens({ zone, views, canCompare, comparing, onToggleCompare, onClose }: {
  zone: MicroZone;
  views: LensView[];
  canCompare: boolean;
  comparing: boolean;
  onToggleCompare: () => void;
  onClose: () => void;
}) {
  const [mag, setMag] = useState<Magnification>(100);
  const closeRef = useRef<HTMLButtonElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const split = views.length > 1;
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

        <svg className="micro-lens-glass" viewBox="-100 -100 200 200" role="img" aria-label={`${title}, mărit de ${mag} de ori`}>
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
                  <Shapes zone={zone} mag={mag} plant={views[0].plant} />
                </g>
                <g clipPath={`url(#${uid}-right)`}>
                  <Shapes zone={zone} mag={mag} plant={views[1].plant} />
                </g>
                <line x1="0" y1="-100" x2="0" y2="100" stroke="#1b1726" strokeWidth="1.6" />
                {views.map((v, i) => (
                  <text key={v.potId} x={i === 0 ? -50 : 50} y="-74" className="micro-lens-side">
                    {v.potId}
                  </text>
                ))}
              </>
            ) : (
              views[0] && <Shapes zone={zone} mag={mag} plant={views[0].plant} />
            )}
            <circle r="97" fill={`url(#${uid}-vignette)`} />
          </g>
          <circle r="97" fill="none" stroke="#1b1726" strokeWidth="3" />
        </svg>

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

        <p className="micro-lens-note">{ZONE_NOTE[zone]}</p>
        {split ? (
          <ul className="micro-lens-levels">
            {views.map((v) => (
              <li key={v.potId}>
                <strong>{v.label}:</strong> {slideLevel(zone, v.plant)}
              </li>
            ))}
          </ul>
        ) : (
          views[0] && <p className="micro-lens-caption">{slideCaption(zone, views[0].plant)}</p>
        )}
      </div>
    </div>
  );
}
