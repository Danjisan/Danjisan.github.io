import { memo, type ReactNode } from "react";
import { BRIDGES } from "../../../../content/bridges";
import type { SubjectId } from "../../../../content/curriculum";
import { PLACES } from "./places";
import type { Statuses } from "./statuses";
import { ease, GRADES, polar, SHAPES, SHARES, YEAR_SIZE, YEAR_START, type ChapterNode, type LessonNode, type Point, type Tree } from "./tree";

/** Copacul, fără nume. Se redesenează doar când crește sau se schimbă vederea, nu la fiecare mișcare. */

const IDS = Object.keys(SHAPES) as SubjectId[];
/** Axa anilor, de sus: între biologie și fizică */
export const AXIS = 210;
const INK = "#fde68a";
const GOLD = "#fbbf24";

/** Culori pline, nu transparente: unde două linii se ating, culoarea nu se adună. */
const BACK = [20, 24, 31];
const tone = (hex: string, strength: number) =>
  `rgb(${BACK.map((b, i) => Math.round(b + (parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) - b) * strength)).join(" ")})`;

const line = (points: Point[]) => points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");

/** Un loc din copac: unghiul, raza, poziția pe lățime */
type Spot = [angle: number, radius: number, across: number];

/** O ramură pleacă drept, se întinde și ajunge drept; din centru pleacă direct spre locul ei. */
function branch(tree: Tree, [a0, r0, f0]: Spot, [a1, r1, f1]: Spot): Point[] {
  const start = r0 === 0 ? a1 : a0;
  return Array.from({ length: 37 }, (_, i) => {
    const u = i / 36;
    return tree.at(start + (a1 - start) * ease(u), r0 + (r1 - r0) * u, f0 + (f1 - f0) * ease(u));
  });
}

function chapterBranch(tree: Tree, c: ChapterNode): Point[] {
  const shape = SHAPES[c.subject.id];
  const parent = c.from ? tree.chapters.get(c.from) : undefined;
  let spot: Spot = parent
    ? [parent.angle, parent.end, parent.across]
    : [shape.angle || c.angle, tree.split(c.subject.id), shape.across];
  const points: Point[] = [];
  for (const [grade, angle, across] of PLACES[c.key].via ?? []) {
    const year = YEAR_START[grade as keyof typeof YEAR_START];
    const into: Spot = [angle, year + 36, across];
    const out: Spot = [angle, year + 232, across];
    points.push(...branch(tree, spot, into), ...branch(tree, into, out));
    spot = out;
  }
  return [...points, ...branch(tree, spot, [c.angle, c.start, c.across])];
}

export interface BridgeShape {
  idea: string;
  ends: [LessonNode, LessonNode];
  /** Punctul spre care se curbează */
  bend: Point;
  /** Anul în care apare: al lecției mai mari */
  grade: number;
}

export function bridgeShapes(tree: Tree): BridgeShape[] {
  return BRIDGES.map(({ lessons, idea }) => {
    const [a, b] = lessons.map((key) => tree.lessons.get(key)!);
    const f = tree.front ? 1 : 1.12;
    return {
      idea,
      ends: [a, b],
      bend: { x: ((a.x + b.x) / 2) * f, y: ((a.y + b.y) / 2) * f },
      grade: Math.max(a.chapter.grade.grade, b.chapter.grade.grade),
    };
  });
}

/** De aproape, din legătură rămâne doar începutul, la fiecare capăt: câteva puncte care se sting. */
export function bridgeDots({ ends: [a, b], bend }: BridgeShape): Point[] {
  return [a, b].flatMap((end) => {
    const length = Math.hypot(bend.x - end.x, bend.y - end.y);
    return Array.from({ length: 5 }, (_, i) => {
      const d = (26 + i * 11) / length;
      return { x: end.x + (bend.x - end.x) * d, y: end.y + (bend.y - end.y) * d };
    });
  });
}

const TreeDrawing = memo(function TreeDrawing({ tree, statuses }: { tree: Tree; statuses: Statuses }) {
  const bridges = bridgeShapes(tree);
  return (
    <>
      <Ground tree={tree} />
      {IDS.filter((id) => SHAPES[id].from > 5).map((id) => <Thread key={id} tree={tree} id={id} />)}
      {[...GRADES].reverse().filter((g) => tree.shown(g) > 0).map((g) => (
        <g key={g} opacity={tree.shown(g)}>
          <g className="map-bridges">
            {bridges.filter((b) => b.grade === g).map((b) => <BridgeLine key={b.idea} bridge={b} />)}
          </g>
          <Year nodes={[...tree.chapters.values()].filter((c) => c.grade.grade === g)} tree={tree} statuses={statuses} />
        </g>
      ))}
      <circle r="26" fill={INK} />
    </>
  );
});
export default TreeDrawing;

/** Fundalul: cât spațiu are fiecare materie în fiecare an și hotarele dintre ani */
function Ground({ tree }: { tree: Tree }) {
  const washes: ReactNode[] = [];
  const edges: ReactNode[] = [];
  for (const g of GRADES) {
    const shown = tree.shown(g);
    if (!shown) continue;
    const middle = YEAR_START[g] + YEAR_SIZE / 2;
    for (const id of IDS) {
      const share = SHARES[g][id];
      if (!share) continue;
      const [a0, a1, f0, f1] = share;
      // Trei fâșii una peste alta, tot mai late, ca marginea să nu fie tăiată
      for (const soft of [1, 0.5, 0]) {
        let d: string;
        if (tree.front) d = line([tree.at(0, middle, f0 + soft * 0.03), tree.at(0, middle, f1 - soft * 0.03)]);
        else if (a1 - a0 === 360) d = `M${middle} 0A${middle} ${middle} 0 1 1 ${-middle} 0A${middle} ${middle} 0 1 1 ${middle} 0`;
        else {
          const [p, q] = [polar(a0 + soft * 9, middle), polar(a1 - soft * 9, middle)];
          d = `M${p.x} ${p.y}A${middle} ${middle} 0 ${a1 - a0 - soft * 18 > 180 ? 1 : 0} 1 ${q.x} ${q.y}`;
        }
        washes.push(
          <path key={`${g}${id}${soft}`} d={d} fill="none" stroke={SHAPES[id].color} strokeWidth={YEAR_SIZE * (tree.front ? tree.stretch : 1)} opacity={shown * 0.03} />,
        );
      }
    }
    const radius = YEAR_START[g] + YEAR_SIZE;
    const right = tree.at(0, radius, 0.5);
    const border = tree.front
      ? line([{ x: -right.x - 40, y: right.y }, { x: right.x + 40, y: right.y }])
      : `${line(Array.from({ length: 60 }, (_, i) => {
          const a = i * 6;
          const t = (a * Math.PI) / 180;
          return polar(a, radius + 7 * Math.sin(t * 5 + g) + 5 * Math.sin(t * 3 + g * 2));
        }))}Z`;
    edges.push(<path key={g} d={border} fill="none" stroke={INK} strokeOpacity={0.16 * shown} strokeWidth="3" />);
    if (!tree.front) {
      edges.push(<path key={`axis${g}`} d={line([polar(AXIS, g === 5 ? 60 : YEAR_START[g]), polar(AXIS, radius)])} stroke={INK} strokeOpacity={0.3 * shown} strokeWidth="4" />);
    }
  }
  const [from, base, head, wing] = [polar(AXIS, tree.edge), polar(AXIS, tree.edge + 16), polar(AXIS, tree.edge + 52), polar(AXIS + 90, 20)];
  return (
    <>
      {washes}
      {edges}
      {!tree.front && (
        <>
          <path d={line([from, base])} stroke={INK} strokeOpacity=".5" strokeWidth="5" />
          <path d={`${line([head, { x: base.x + wing.x, y: base.y + wing.y }, { x: base.x - wing.x, y: base.y - wing.y }])}Z`} fill={INK} opacity=".7" />
        </>
      )}
    </>
  );
}

/** Până în anul în care începe, materia e doar un fir subțire, ca să nu ia ochii de la ce înveți. */
function Thread({ tree, id }: { tree: Tree; id: SubjectId }) {
  const { angle, across, color, from } = SHAPES[id];
  const end = tree.tip(id);
  const shown = tree.shown(from);
  const points = [
    ...branch(tree, [angle, 0, 0], [angle, Math.min(end, 240), across]),
    ...(end > 240 ? branch(tree, [angle, 240, across], [angle, end, across]) : []),
  ];
  const tip = tree.at(angle, end, across);
  return (
    <>
      <path d={line(points)} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" opacity={0.1 + 0.1 * shown} />
      <circle cx={tip.x} cy={tip.y} r={6 + 5 * shown} fill={color} opacity={0.25 + 0.55 * shown} />
    </>
  );
}

function BridgeLine({ bridge }: { bridge: BridgeShape }) {
  const { ends: [a, b], bend } = bridge;
  return (
    <>
      <path
        className="map-bridge-whole"
        d={`M${a.x} ${a.y}Q${bend.x} ${bend.y} ${b.x} ${b.y}`}
        fill="none" stroke={GOLD} strokeWidth="4" strokeDasharray="1 11" strokeLinecap="round" opacity=".5"
      />
      <g className="map-bridge-ends" fill={GOLD}>
        {bridgeDots(bridge).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="2.3" opacity={0.85 - (i % 5) * 0.17} />)}
      </g>
    </>
  );
}

/** Capitolele unui an: întâi ramurile care vin spre ele, apoi lecțiile, ca punctele să stea deasupra */
function Year({ nodes, tree, statuses }: { nodes: ChapterNode[]; tree: Tree; statuses: Statuses }) {
  const started = (c: ChapterNode) => c.lessons.some((l) => statuses.get(l.key) === "done");
  const ordered = [...nodes].sort((a, b) => Number(started(a)) - Number(started(b)));
  return (
    <>
      {ordered.map((c) => (
        <path
          key={c.key}
          d={line(chapterBranch(tree, c))}
          fill="none" stroke={tone(SHAPES[c.subject.id].color, started(c) ? 0.9 : 0.3)} strokeWidth={c.from ? 6 : 9} strokeLinecap="round" strokeLinejoin="round"
        />
      ))}
      {ordered.map((c) => {
        const { color } = SHAPES[c.subject.id];
        return (
          <g key={c.key}>
            <path d={line([c, tree.at(c.angle, c.end, c.across)])} stroke={tone(color, started(c) ? 0.9 : 0.45)} strokeWidth="6" strokeLinecap="round" />
            {c.lessons.map((l) => <Leaf key={l.key} node={l} tree={tree} color={color} status={statuses.get(l.key)} />)}
            <circle cx={c.x} cy={c.y} r="13" fill={tone(color, started(c) ? 1 : 0.62)} />
          </g>
        );
      })}
    </>
  );
}

function Leaf({ node, tree, color, status }: { node: LessonNode; tree: Tree; color: string; status: string | undefined }) {
  const { x, y, joint, chapter } = node;
  const ahead = tree.front ? { x: 0, y: -6 } : polar(chapter.angle, 6);
  const done = status === "done";
  const usable = done || status === "ready";
  return (
    <>
      <path
        d={`M${joint.x} ${joint.y}Q${(joint.x + x) / 2 + ahead.x} ${(joint.y + y) / 2 + ahead.y} ${x} ${y}`}
        fill="none" stroke={tone(color, done ? 1 : usable ? 0.9 : 0.38)} strokeWidth="2.5"
      />
      {done && <circle cx={x} cy={y} r="19" fill={color} opacity=".25" />}
      <circle
        cx={x} cy={y} r={done ? 10 : usable ? 9 : 6}
        fill={done ? color : "#14181f"} stroke={tone(color, usable ? 1 : 0.55)} strokeWidth="3" strokeDasharray={status === "wip" ? "4 3" : undefined}
      />
    </>
  );
}
