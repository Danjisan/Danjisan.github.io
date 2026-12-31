import { useId, type ReactNode } from "react";
import ScaleLens from "../../lessons/templates/bench/ScaleLens";
import { lensMarks } from "../../lessons/templates/bench/lensMarks";
import { ro } from "../../lessons/templates/bench/stage";
import { CYLINDER_ML, METAL_COLOR, METALS, type Metal } from "../../lessons/templates/physics/densityModel";
import { SURFACES, type SurfaceId } from "../../lessons/templates/physics/frictionModel";
import { PLACES, weightOf, type PlaceId } from "../../lessons/templates/physics/weightModel";
import { useGlide } from "../../lessons/templates/bench/useGlide";
import type { SceneProps } from "./QuizScene";
import { numberOf } from "./sceneUrl";
import "../../lessons/templates/bench/bench.css";
import "../../lessons/templates/mechanics/mechanics.css";

/**
 * Mesele de lucru din lecțiile de fizică, desenate late și fără butoane, în 480 × 300 de unități.
 * Valorile vin din întrebare, deci aceeași scenă ține oricâte întrebări.
 */

const PAINT = "#8f9aa8";
const Scene = ({ color, children }: { color: string; children: ReactNode }) => (
  <svg className="quiz-bench" viewBox="0 0 480 300" style={{ background: color }}>{children}</svg>
);
const Label = ({ x, y, size = 19, color, children }: { x: number; y: number; size?: number; color?: string; children: ReactNode }) => (
  <text x={x} y={y} dy="0.35em" className="quiz-label" style={{ fontSize: size, fill: color }}>{children}</text>
);
const Tag = ({ x, y, width, good = false, children }: { x: number; y: number; width: number; good?: boolean; children: ReactNode }) => (
  <g>
    <rect x={x - width / 2} y={y - 15} width={width} height="30" rx="15" fill={good ? "#1c7a45" : "#1f5fa8"} />
    <Label x={x} y={y} color="#fff">{children}</Label>
  </g>
);
const Mass = ({ x, y, grams, width = 66 }: { x: number; y: number; grams: string; width?: number }) => (
  <g>
    <rect x={x - width / 2} y={y} width={width} height="30" rx="5" fill="#e2b557" stroke="#7a5310" strokeWidth="1.5" />
    <Label x={x} y={y + 15}>{grams}</Label>
  </g>
);
const coil = (x: number, from: number, to: number, half: number) =>
  `M${x} ${from}V${from + 6}${Array.from({ length: 15 }, (_, i) => `L${x + (i % 2 ? half : -half)} ${from + 6 + ((to - from - 12) * (i + 0.5)) / 15}`).join("")}L${x} ${to - 6}V${to}`;

/* ── Resortul ── */

const CM = 18;
const SPRING_TOP = 30;
const cmY = (cm: number) => SPRING_TOP + cm * CM;

const RULER_CM = 12;

function RuledSpring({ x, length, grams }: { x: number; length: number; grams: number }) {
  const end = cmY(useGlide(length, 900));
  return (
    <g>
      <rect x={x + 26} y={SPRING_TOP - 8} width="46" height={RULER_CM * CM + 16} rx="4" className="mech-wood" />
      {Array.from({ length: RULER_CM + 1 }, (_, cm) => (
        <g key={cm}>
          <path d={`M${x + 26} ${cmY(cm)}h14`} className="mech-tick-cm" />
          <text x={x + 57} y={cmY(cm)} dy="0.35em" textAnchor="middle" className="mech-lens-number" style={{ fontSize: 16 }}>{cm}</text>
        </g>
      ))}
      <path d={coil(x, SPRING_TOP - 8, end, 13)} fill="none" stroke="#5a6675" strokeWidth="3" strokeLinejoin="round" />
      <path d={`M${x} ${end}H${x + 38}`} className="mech-needle" />
      {grams > 0 ? <Mass x={x} y={end + 6} grams={`${grams} g`} /> : <Label x={x - 4} y={end + 22}>gol</Label>}
    </g>
  );
}

/**
 * Același resort cu mase diferite: `gol` cm fără masă, `intinde` cm la fiecare 100 g, `mase` = 0,200,300.
 * `cere=lungime`: ultima se vede abia după răspuns. `cere=alungire`: după răspuns apare cât s-a întins ultima.
 */
export function SpringScene({ params, after }: SceneProps) {
  const rest = numberOf(params, "gol", 5);
  const lengthAt = (grams: number) => rest + (numberOf(params, "intinde", 2) * grams) / 100;
  const masses = (params.mase ?? "0,200,300").split(",").map(Number);
  const last = masses.length - 1;
  const hides = params.cere === "lungime";
  const place = (i: number) => (480 * (i + 0.5)) / masses.length - 26;
  const [x, grams] = [place(last), masses[last]];
  const [from, to] = [cmY(rest), cmY(lengthAt(grams))];
  return (
    <Scene color="#cddce4">
      <rect x="0" y="8" width="480" height="14" fill="#566375" />
      {masses.slice(0, hides ? last : undefined).map((mass, i) => <RuledSpring key={mass} x={place(i)} length={lengthAt(mass)} grams={mass} />)}
      {hides && (
        <>
          <g className="fades" opacity={after ? 1 : 0}>
            <RuledSpring x={x} length={after ? lengthAt(grams) : rest} grams={grams} />
            <Tag x={x + 60} y={272} width={84} good>{ro(lengthAt(grams), Number.isInteger(lengthAt(grams)) ? 0 : 1)} cm</Tag>
          </g>
          <g className="fades" opacity={after ? 0 : 1}>
            <Label x={x + 26} y={120} size={90}>?</Label>
            <Mass x={x + 26} y={200} grams={`${grams} g`} />
          </g>
        </>
      )}
      {!hides && (
        <g className="fades" opacity={after ? 1 : 0}>
          <path d={`M${place(0)} ${from}H${x + 10}`} stroke="#1f5fa8" strokeWidth="2.5" strokeDasharray="6 5" />
          <path d={`M${x - 28} ${from}V${to}m-6 -8l6 8l6 -8M${x - 34} ${from + 8}l6 -8l6 8`} fill="none" stroke="#1f5fa8" strokeWidth="3.5" />
          <Tag x={x - 76} y={(from + to) / 2} width={74} good>{ro(lengthAt(grams) - rest)} cm</Tag>
        </g>
      )}
    </Scene>
  );
}

/* ── Densitatea ── */

const ML = 2.6;
const TUBE_BOTTOM = 266;
const TUBE_WIDTH = 74;
const BLOCK = 54;
const blockHeight = (volume: number) => (volume * ML * TUBE_WIDTH ** 2) / BLOCK ** 2;

function Block({ x, bottom, volume, color = PAINT, name }: { x: number; bottom: number; volume: number; color?: string; name: string }) {
  const height = blockHeight(volume);
  return (
    <g>
      <rect x={x - BLOCK / 2} y={bottom - height} width={BLOCK} height={height} rx="5" fill={color} stroke="#2f3947" strokeWidth="1.5" />
      <Label x={x} y={bottom - height / 2}>{name}</Label>
    </g>
  );
}

function Cylinder({ x, start, volume = 0, color, name = "" }: { x: number; start: number; volume?: number; color?: string; name?: string }) {
  const y = TUBE_BOTTOM - (start + volume) * ML;
  const [left, right] = [x - TUBE_WIDTH / 2, x + TUBE_WIDTH / 2];
  return (
    <g>
      {volume > 0 && <Block x={x} bottom={TUBE_BOTTOM} volume={volume} color={color} name={name} />}
      <path d={`M${left} ${y}H${right}V${TUBE_BOTTOM}H${left}Z`} className="bench-water" />
      <path d={`M${left - 4} 44L${left} 52V${TUBE_BOTTOM + 2}H${right}V52L${right + 4} 44`} fill="none" stroke="#5f8296" strokeWidth="3" strokeLinejoin="round" />
      {Array.from({ length: CYLINDER_ML / 10 }, (_, i) => (i + 1) * 10).map((ml) => (
        <g key={ml}>
          <path d={`M${right} ${TUBE_BOTTOM - ml * ML}h-16`} className="bench-tick is-main" />
          <text x={right + 6} y={TUBE_BOTTOM - ml * ML} dy="0.35em" className="mech-lens-number" style={{ fontSize: 16 }}>{ml}</text>
        </g>
      ))}
      <Tag x={x} y={y - 20} width={76}>{start + volume} mL</Tag>
    </g>
  );
}

const KitchenScale = ({ x, y, grams, children }: { x: number; y: number; grams: number; children?: ReactNode }) => (
  <g>
    {children}
    <rect x={x - 44} y={y} width="88" height="7" rx="3" fill="#566375" />
    <rect x={x - 54} y={y + 9} width="108" height="44" rx="9" fill="#2f3947" />
    <Label x={x} y={y + 31} size={24} color="#9df0c0">{ro(grams, 0)} g</Label>
  </g>
);

/** `corp=aluminiu:20` (cu cilindrul dinainte și după) sau două de comparat, `corp=aluminiu:29,fier:10`; `apa` = mL la început */
export function DensityScene({ params, after }: SceneProps) {
  const start = numberOf(params, "apa", 50);
  const bodies = (params.corp ?? "aluminiu:20").split(",").map((text, i) => {
    const [metal, volume] = text.split(":") as [Metal, string];
    return { metal, volume: Number(volume), name: "AB"[i], color: after ? METAL_COLOR[metal] : PAINT };
  });
  const weighed = ({ metal, volume, color }: (typeof bodies)[number], x: number, name: string) => (
    <KitchenScale x={x} y={213} grams={METALS[metal] * volume}><Block x={x} bottom={213} volume={volume} name={name} color={color} /></KitchenScale>
  );
  if (bodies.length === 1) {
    const [body] = bodies;
    const { metal, volume, color } = body;
    return (
      <Scene color="#cddce4">
        {weighed(body, 76, after ? "" : "?")}
        <Cylinder x={214} start={start} />
        <path d="M292 160h34m-10 -9l10 9l-10 9" fill="none" stroke="#1d1730" strokeWidth="4" />
        <Cylinder x={386} start={start} volume={volume} color={color} name={after ? "" : "?"} />
        {after && <Tag x={86} y={30} width={150} good>{ro(METALS[metal] * volume)} : {volume} = {ro(METALS[metal], 1)}</Tag>}
      </Scene>
    );
  }
  const densest = Math.max(...bodies.map(({ metal }) => METALS[metal]));
  return (
    <Scene color="#cddce4">
      {bodies.map((body, i) => (
        <g key={body.name}>
          {weighed(body, 60 + i * 240, body.name)}
          <Cylinder x={172 + i * 240} start={start} volume={body.volume} name={body.name} color={body.color} />
          {after && <Tag x={86 + i * 244} y={24} width={136} good={METALS[body.metal] === densest}>{ro(METALS[body.metal], 1)} g/cm³</Tag>}
        </g>
      ))}
    </Scene>
  );
}

/* ── Masă și greutate ── */

const PLACE: Record<string, PlaceId> = { pamant: "earth", luna: "moon", marte: "mars" };

function Balance({ x, grams }: { x: number; grams: number }) {
  return (
    <g>
      <path d={`M${x} 70V268M${x - 50} 270h100`} stroke="#566375" strokeWidth="8" strokeLinecap="round" />
      <path d={`M${x - 120} 70H${x + 120}`} stroke="#2f3947" strokeWidth="8" strokeLinecap="round" />
      {([-1, 1] as const).map((side) => (
        <g key={side} transform={`translate(${x + side * 120} 70)`}>
          <path d="M0 0L-46 140M0 0L46 140" stroke="#566375" strokeWidth="2" />
          <path d="M-52 140h104q-8 14 -52 14t-52 -14Z" fill="#d9a441" stroke="#7a5310" />
          {side < 0 ? <Body x={0} top={84} size={56} /> : <Mass x={0} y={110} grams={`${grams} g`} />}
        </g>
      ))}
      <circle cx={x} cy="70" r="8" fill="#d9a441" />
    </g>
  );
}
const Body = ({ x, top, size, name = "corp" }: { x: number; top: number; size: number; name?: string }) => (
  <g>
    <rect x={x - size / 2} y={top} width={size} height={size} rx="9" fill="#4f7d5c" stroke="#23402c" strokeWidth="1.5" />
    <Label x={x} y={top + size / 2} size={17} color="#fff">{name}</Label>
  </g>
);

/** Balanța dreaptă, cu `masa` g pe un taler, dusă după răspuns din `loc` în `apoi` */
export function BalanceScene({ params, after }: SceneProps) {
  const place = PLACE[(after ? params.apoi : params.loc) ?? "pamant"];
  return (
    <Scene color={PLACES[place].sky}>
      <Balance x={250} grams={numberOf(params, "masa", 200)} />
      <Tag x={78} y={28} width={122} good={after}>Pe {PLACES[place].name}</Tag>
    </Scene>
  );
}

const PER_N = 24;
/** Dinamometrul în picioare, cu lupa lângă el */
function Meter({ x, newtons, name, lens }: { x: number; newtons: number; name: string; lens: number }) {
  const [zero, needle] = [42, 42 + newtons * PER_N];
  return (
    <g>
      <circle cx={x} cy="14" r="8" fill="none" stroke="#3b4654" strokeWidth="4" />
      <path d={`M${x} 40V${206 + newtons * 6}`} stroke="#3b4654" strokeWidth="4" />
      <rect x={x - 34} y="22" width="68" height="164" rx="10" fill="#fff" stroke="#3b4654" strokeWidth="2.5" />
      {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${x - 33} ${zero + (i * PER_N) / 2}h${i % 2 ? 11 : 22}`} className={`bench-tick${i % 2 ? "" : " is-main"}`} />)}
      {Array.from({ length: 6 }, (_, n) => <Label key={n} x={x + 8} y={zero + n * PER_N} size={17}>{n}{n === 0 ? " N" : ""}</Label>)}
      <path d={`M${x - 34} ${needle}h40`} className="bench-needle" />
      <Body x={x} top={206 + newtons * 6} size={56} name={name} />
      <path d={`M${x + 34} ${needle}L${x + lens + 36} 100`} stroke="#fff" strokeWidth="2.5" />
      <ScaleLens at={{ x: x + 34 + lens, y: 104 }} r={lens - 12} value={newtons} max={5} minor={0.1} perLabel={5} gap={lens / 6.2} />
    </g>
  );
}

/** `forta=2.4`: ce arată? Sau `masa=500&loc=luna`: unde e? După răspuns, alături de Pământ. */
export function MeterScene({ params, after }: SceneProps) {
  const mass = params.masa;
  if (!mass) {
    const newtons = numberOf(params, "forta", 2.4);
    return (
      <Scene color="#cfe4ee">
        <Meter x={130} newtons={newtons} name="corp" lens={100} />
        {after && <Tag x={268} y={250} width={96} good>{ro(newtons, 1)} N</Tag>}
      </Scene>
    );
  }
  const place = PLACE[params.loc ?? "luna"];
  const shown = (at: PlaceId, x: number, lens: number) => <Meter x={x} newtons={weightOf(Number(mass), at)} name={`${mass} g`} lens={lens} />;
  if (!after) return <Scene color="#d9dbe0">{shown(place, 130, 100)}</Scene>;
  return (
    <Scene color={PLACES[place].sky}>
      <rect x="240" width="240" height="300" fill={PLACES.earth.sky} />
      {shown(place, 50, 70)}
      {shown("earth", 290, 70)}
      <Tag x={164} y={252} width={104} good>Pe {PLACES[place].name}</Tag>
      <Tag x={404} y={252} width={120}>Pe Pământ</Tag>
    </Scene>
  );
}

/* ── Dinamometrul făcut de tine ── */

const STEP = 46;
const markY = (n: number) => 44 + n * STEP;
const CHOICES = ["A", "B", "C", "D"];

/** Semnele 0, 1 și 2 N sunt puse; `bun` = litera la care vine cel de 3 N */
export function MarksScene({ params, after }: SceneProps) {
  const right = Math.max(0, CHOICES.indexOf((params.bun ?? "b").toUpperCase()));
  // Toate variantele stau sub semnul de 2 N; când sunt înghesuite, literele merg pe două coloane.
  const apart = Math.min(0.5, 0.75 / Math.max(1, right));
  const crowded = apart < 0.4;
  const choices = CHOICES.map((name, i) => ({ name, n: 3 + (i - right) * apart, x: crowded && !after && i % 2 ? 328 : 304 }));
  const needle = useGlide(markY(after ? 3 : 2), 800);
  const masses = after ? 3 : 2;
  return (
    <Scene color="#dfe5d3">
      <path d="M60 292V10H190" fill="none" stroke="#566375" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <path d={coil(150, 10, needle, 16)} fill="none" stroke="#5a6675" strokeWidth="3.4" strokeLinejoin="round" />
      <rect x="196" y="24" width="92" height="232" rx="6" fill="#fff" stroke="#8a93a1" strokeWidth="2" />
      {[0, 1, 2].map((n) => (
        <g key={n}>
          <path d={`M196 ${markY(n)}h36`} stroke="#1d1730" strokeWidth="3" />
          <Label x={260} y={markY(n)}>{n} N</Label>
        </g>
      ))}
      {choices.map(({ name, n, x }) => (after && n !== 3 ? null : (
        <g key={name}>
          <path d={`M196 ${markY(n)}H${x - 12}`} stroke={after ? "#1c7a45" : "#1f5fa8"} strokeWidth="3" strokeDasharray={after ? undefined : "7 5"} />
          <circle cx={x} cy={markY(n)} r="10.5" fill={after ? "#1c7a45" : "#1f5fa8"} />
          <Label x={x} y={markY(n)} size={16} color="#fff">{name}</Label>
        </g>
      )))}
      <path d={`M150 ${needle}H210`} className="bench-needle" style={{ strokeWidth: 3.5 }} />
      {Array.from({ length: masses }, (_, i) => (
        <g key={i}>
          <rect x="121" y={needle + 5 + i * 25} width="58" height="23" rx="4" fill="#e2b557" stroke="#7a5310" strokeWidth="1.5" />
          <Label x={150} y={needle + 16.5 + i * 25} size={15}>100 g</Label>
        </g>
      ))}
      {after && <Tag x={394} y={markY(3)} width={120} good>300 g: 3 N</Tag>}
    </Scene>
  );
}

/* ── Frecarea ── */

const TRACK = 224;
const CASE_X = 222;
const NEWTON = 24;

type Change = "fata" | "greutate" | "gheata" | "cauciuc";
const CHANGED: Partial<Record<Change, SurfaceId>> = { gheata: "ice", cauciuc: "rubber" };

/** Un corp de `greutate` N tras pe lemn, unde frecarea e `prinde` din apăsare; după răspuns se schimbă doar `apoi`. */
export function FrictionScene({ params, after }: SceneProps) {
  const weight = numberOf(params, "greutate", 4);
  const change = after ? (params.apoi as Change) : undefined;
  const surface = SURFACES[(change && CHANGED[change]) ?? "wood"];
  const grip = change === "gheata" ? 0.05 : change === "cauciuc" ? 0.65 : numberOf(params, "prinde", 0.3);
  const exact = Math.round(weight * (change === "greutate" ? 2 : 1) * grip * 100) / 100;
  const force = useGlide(exact, 800);
  const clip = useId();
  const turned = change === "fata";
  const [wide, tall] = turned ? [62, 118] : [118, 62];
  const [middle, line] = [170 - wide / 2, TRACK - 31];
  const needle = CASE_X + 18 + force * NEWTON;
  return (
    <Scene color="#e6e0d6">
      <rect x="0" y={TRACK} width="480" height="22" fill={surface.side} />
      <rect x="0" y={TRACK} width="480" height="7" fill={surface.top} />
      <g className="quiz-turns" style={{ transform: `translate(${middle}px, ${TRACK - tall / 2}px) rotate(${turned ? 90 : 0}deg)` }}>
        <rect x="-59" y="-31" width="118" height="62" rx="6" fill="#4f7d5c" stroke="#23402c" strokeWidth="1.5" />
      </g>
      <path d={`M${middle - wide / 2 + 3} ${TRACK - 2}h${wide - 6}`} stroke="#ffcc3d" strokeWidth="6" strokeLinecap="round" />
      <Label x={middle} y={TRACK - tall / 2} color="#fff">{weight} N</Label>
      {change === "greutate" && <Mass x={middle} y={TRACK - tall - 30} grams={`${weight} N`} />}
      <Label x={432} y={TRACK + 48} size={17}>{surface.name.toLowerCase()}</Label>
      <path d={`M170 ${line}H${CASE_X}M${needle} ${line}H${needle + 150}`} stroke="#3b4654" strokeWidth="4" />
      <rect x={CASE_X} y={line - 24} width="132" height="48" rx="9" fill="#fff" stroke="#3b4654" strokeWidth="2.5" />
      {[0, 1, 2, 3, 4].map((n) => (
        <g key={n}>
          <path d={`M${CASE_X + 18 + n * NEWTON} ${line - 23}v16`} className="bench-tick is-main" />
          <Label x={CASE_X + 18 + n * NEWTON} y={line + 10} size={17}>{n}</Label>
        </g>
      ))}
      <path d={`M${needle} ${line - 23}v28`} className="bench-needle" />
      <circle cx={needle + 162} cy={line} r="13" fill="#ffcc3d" stroke="#1d1730" strokeWidth="4" />
      <path d={`M${needle} ${line - 24}L300 90`} stroke="#fff" strokeWidth="2.5" />
      <g transform="translate(300 82)">
        <clipPath id={clip}><circle r="70" /></clipPath>
        <g clipPath={`url(#${clip})`}>
          <circle r="70" fill="#fff" />
          {lensMarks({ value: force, max: 6, minor: 0.1, perLabel: 5, gap: 16, reach: 70 }).map(({ index, offset, label }) => (
            <g key={index} transform={`translate(${offset} 0)`}>
              <path d={`M0 -70v${label ? 80 : 52}`} className={label ? "bench-tick is-main" : "bench-tick"} />
              {label && Math.abs(offset) < 52 && <text y="26" dy="0.35em" className="bench-lens-number">{label}</text>}
            </g>
          ))}
          <path d="M0 -70v72" className="bench-needle" style={{ strokeWidth: 3.5 }} />
        </g>
        <circle r="70" className="bench-lens-rim" />
      </g>
      <path d={`M${middle + 10} ${TRACK + 48}h${-force * 34}m9 -8l-9 8l9 8`} fill="none" stroke="#b3321f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <Label x={middle + 58} y={TRACK + 48} color="#8c2415">frecare</Label>
      <Tag x={426} y={28} width={90} good={after}>{ro(exact, 1)} N</Tag>
    </Scene>
  );
}
