import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import BenchFrame from "../bench/BenchFrame";
import { LAST_DAY, SLICES, SLICE_IDS, patchesOn, type SliceId } from "./mouldModel";
import "./biology.css";

const DAY_MS = 700;
const BREAD = "M8 34C-2 10 22 0 60 0S122 10 112 34V88Q112 100 100 100H20Q8 100 8 88Z";

/** Proba mucegaiului: patru felii, un singur lucru schimbat la fiecare, comparate zi cu zi. */
export default function MouldProba() {
  const navigate = useNavigate();
  const [day, setDay] = useState(0);
  const [running, setRunning] = useState(false);
  const playing = running && day < LAST_DAY;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setDay(day + 1), DAY_MS);
    return () => window.clearTimeout(timer);
  }, [playing, day]);

  const grown = (id: SliceId) => patchesOn(id, day).length > 0;
  const say = day === 0 ? <>Pe care felie apare întâi mucegaiul? Dă timpul înainte.</>
    : day === LAST_DAY ? <>Compară fiecare felie cu martorul. Ce s-a schimbat la ea?</>
    : !SLICE_IDS.some(grown) ? <>Încă nu se vede nimic.</>
    : grown("cold") ? <>Uită-te la frigider: frigul încetinește, nu oprește.</>
    : <>Pe unele felii a apărut mucegaiul. Pe care?</>;

  return (
    <BenchFrame
      onExit={() => navigate("/proba")}
      color="#e6dccb"
      say={say}
      head={
        <button type="button" className="bench-button" onClick={() => {
          if (day === LAST_DAY) setDay(0);
          setRunning(!playing);
        }}>{playing ? "Oprește" : day === LAST_DAY ? "Din nou" : "Pornește"}</button>
      }
    >
      {() => (
        <>
          <svg className="bench-art" aria-hidden="true">
            {SLICE_IDS.map((id, i) => (
              <g key={id} transform={`translate(${12 + (i % 2) * 166} ${4 + Math.floor(i / 2) * 192})`}>
                <g transform="scale(1.25)">
                  <path d={BREAD} fill="#f3dfb4" stroke="#b9793a" strokeWidth="6" strokeLinejoin="round" />
                  <clipPath id={`bread-${id}`}><path d={BREAD} /></clipPath>
                  <g clipPath={`url(#bread-${id})`}>
                    {patchesOn(id, day).map(({ x, y, r, ripe }) => (
                      <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
                        <circle r={r} fill="#f7f7f2" stroke="#d5d8cf" strokeWidth="1.5" strokeDasharray="1.5 1.5" />
                        <circle r={r * 0.78 * ripe} fill="#6f9a7c" />
                        <circle r={r * 0.4 * ripe} fill="#47705a" />
                      </g>
                    ))}
                  </g>
                </g>
                <text x="75" y="148" className="bench-text" style={{ fontSize: 16, fontWeight: 800 }}>{SLICES[id].name}</text>
                <text x="75" y="166" className="bench-text">{SLICES[id].how}</text>
              </g>
            ))}
            <text x="170" y="404" className="bench-text" style={{ fontSize: 19, fontWeight: 800 }}>Ziua {day}</text>
            <text x="170" y="474" className="bench-text is-small">E un model: arată tendința, nu ce pățește orice felie.</text>
          </svg>
          <input type="range" className="bench-slider" style={{ top: 410 }} min="0" max={LAST_DAY} value={day} aria-label="Ziua" onChange={(e) => { setRunning(false); setDay(Number(e.target.value)); }} />
        </>
      )}
    </BenchFrame>
  );
}
