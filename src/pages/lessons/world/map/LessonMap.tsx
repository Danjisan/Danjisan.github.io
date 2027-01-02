import { Maximize, Minus, Plus, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import ColbyGuide from "../../../../components/colby/ColbyGuide";
import { BRIDGES } from "../../../../content/bridges";
import { GRADE_LABELS, type Grade } from "../../../../content/curriculum";
import { findExercise } from "../../../../content/exercises";
import { chapterKey, lessonKey, openExercises, selectionUrl, type Selection } from "../../../../content/lessonSelection";
import "../../../../styles/lesson-map.css";
import type { ExerciseInfo } from "../useExercises";
import ViewSwitch from "../ViewSwitch";
import { dotRadius, placeLabels, type Box, type Obstacles } from "./labels";
import {
  between, cardZoom, changeView, chapterCamera, chaptersFrom, lessonCamera, NAMES_ZOOM, startView, subjectCamera, targetAt, zoomAt,
  type Camera, type MapView, type Size, type Target,
} from "./mapView";
import { readStatuses, type Statuses } from "./statuses";
import { ease, GRADES, type LessonNode, type Tree } from "./tree";
import TreeDrawing from "./TreeDrawing";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Cât poate aluneca degetul la o atingere, în pixeli */
const TAP_SLOP = 6;

/** Unde se deschide harta: la ce era ales în listă */
function openingView({ mode, subject, grade, chapter, lesson }: Selection, size: Size): MapView {
  const v = startView(size, mode === "front", grade?.grade ?? 8);
  const at = (camera: Camera, selected: string | null = null) => changeView(v, { ...camera, selected, whole: false });
  if (subject && grade && lesson) {
    const key = lessonKey(subject, grade, lesson);
    return at(lessonCamera(v, v.tree.lessons.get(key)!), key);
  }
  if (subject && grade && chapter) return at(chapterCamera(v, v.tree.chapters.get(chapterKey(subject, grade, chapter))!));
  return v;
}

/** Ce ai ales pe hartă, ca să rămână în adresă și în listă */
const selectionAt = (node: LessonNode, mode: Selection["mode"]): Selection => {
  const { subject, grade, chapter } = node.chapter;
  return { mode, subject, grade, chapter, lesson: node.lesson };
};

interface LessonMapProps {
  selection: Selection;
  info: ExerciseInfo;
}

/** Toate lecțiile, ca un copac. Ocupă tot ce rămâne sub meniul site-ului; titlul și butoanele stau peste ea, la locul lor din listă. */
export default function LessonMap({ selection, info }: LessonMapProps) {
  const [top, setTop] = useState(0);
  const [size, setSize] = useState<Size | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  /** Lecția cu fișa deschisă, ca vederea următoare să rămână la ea */
  const [here, setHere] = useState<Selection | null>(null);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    // Pe telefon, meniul deschis împinge harta în jos
    const header = document.querySelector(".site-header");
    const measure = () => setTop(Math.max(0, header?.getBoundingClientRect().bottom ?? 0));
    measure();
    const menu = new ResizeObserver(measure);
    if (header) menu.observe(header);
    window.addEventListener("scroll", measure, { passive: true });
    const room = new ResizeObserver(([{ contentRect: r }]) => r.height > 0 && setSize({ width: r.width, height: r.height }));
    room.observe(stage.current!);
    return () => {
      menu.disconnect();
      room.disconnect();
      window.removeEventListener("scroll", measure);
    };
  }, []);

  return (
    <section className="lesson-map" style={{ top }}>
      <div className="world-head">
        <h1>Lumea Lecțiilor</h1>
        <ViewSwitch selection={here ? { ...here, mode: selection.mode } : selection} />
        <ColbyGuide selection={selection} info={info} />
      </div>
      <div className="map-stage" ref={stage}>
        {size && <MapStage selection={selection} info={info} size={size} onHere={setHere} />}
      </div>
    </section>
  );
}

/** Harta propriu-zisă. Toate pozițiile sunt față de colțul ei, nu al ecranului. */
function MapStage({ selection, info, size, onHere }: LessonMapProps & { size: Size; onHere: (here: Selection | null) => void }) {
  const navigate = useNavigate();
  const front = selection.mode === "front";
  const [view, setView] = useState(() => openingView(selection, size));
  const latest = useRef(view);
  latest.current = view;
  const motion = useRef(0);
  const svg = useRef<SVGSVGElement>(null);
  const card = useRef<HTMLElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const [obstacles, setObstacles] = useState<Obstacles>({ card: null, controls: [] });

  /* ── Mișcarea ── */
  const animate = useCallback((ms: number, step: (t: number) => void) => {
    cancelAnimationFrame(motion.current);
    if (calm()) return step(1);
    const started = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - started) / ms));
      step(t);
      if (t < 1) motion.current = requestAnimationFrame(tick);
    };
    motion.current = requestAnimationFrame(tick);
  }, []);
  useEffect(() => () => cancelAnimationFrame(motion.current), []);

  const fly = useCallback((to: Camera, whole = false) => {
    const { x, y, k, size } = latest.current;
    const from = { x, y, k };
    setView((v) => changeView(v, { whole: false }));
    animate(650, (t) => setView((v) => changeView(v, { ...between(from, to, size, t), whole: whole && t === 1 })));
  }, [animate]);

  const go = useCallback((target: Target) => {
    const v = latest.current;
    if ("lesson" in target) {
      setView((now) => changeView(now, { selected: target.lesson.key }));
      fly(lessonCamera(v, target.lesson));
      navigate(selectionUrl(selectionAt(target.lesson, v.tree.front ? "front" : "map")), { replace: true });
    } else {
      setView((now) => changeView(now, { selected: null }));
      fly("chapter" in target ? chapterCamera(v, target.chapter) : subjectCamera(v, target.subject));
    }
  }, [fly, navigate]);

  const showAll = () => {
    setView((v) => changeView(v, { selected: null }));
    const { tree, size, year } = latest.current;
    const whole = startView(size, tree.front, year);
    fly({ x: whole.x, y: whole.y, k: whole.k }, true);
  };

  /** Copacul crește sau se strânge până la clasa aleasă */
  const setYear = (year: Grade, then?: () => void) => {
    const from = latest.current;
    const camera = { x: from.x, y: from.y, k: from.k };
    setView((v) => changeView(v, { year, selected: null }));
    animate(600, (t) => {
      const u = ease(t);
      const years = from.tree.years + (year - from.tree.years) * u;
      setView((v) => {
        const grown = changeView(v, { years, whole: true });
        if (from.whole) return grown;
        const mix = (a: number, b: number) => a + (b - a) * u;
        return changeView(grown, { x: mix(camera.x, grown.x), y: mix(camera.y, grown.y), k: mix(camera.k, grown.k), whole: t === 1 });
      });
      if (t === 1 && then) requestAnimationFrame(then);
    });
  };

  /** O punte poate duce într-o clasă încă ascunsă: întâi crește copacul */
  const cross = (key: string) => {
    const { tree, year } = latest.current;
    const grade = tree.lessons.get(key)!.chapter.grade.grade;
    const arrive = () => go({ lesson: latest.current.tree.lessons.get(key)! });
    if (grade > year) setYear(grade, arrive);
    else arrive();
  };

  // De sus ↔ din lateral: rămâi la lecția la care erai
  useEffect(() => {
    cancelAnimationFrame(motion.current);
    setView((v) => {
      if (v.tree.front === front) return v;
      const turned = changeView(v, { front, whole: true });
      const lesson = v.current ? turned.tree.lessons.get(v.current) : undefined;
      return lesson ? changeView(turned, { ...lessonCamera(turned, lesson), selected: lesson.key, whole: false }) : turned;
    });
  }, [front]);

  useEffect(() => setView((v) => (v.size === size ? v : changeView(v, { size }))), [size]);

  /* ── Degetele și rotița ── */
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const travelled = useRef(0);
  const spot = (e: { clientX: number; clientY: number }) => {
    const { left, top } = svg.current!.getBoundingClientRect();
    return { x: e.clientX - left, y: e.clientY - top };
  };
  const press = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    cancelAnimationFrame(motion.current);
    if (fingers.current.size === 0) travelled.current = 0;
    fingers.current.set(e.pointerId, spot(e));
  };
  const move = (e: PointerEvent) => {
    if (!fingers.current.has(e.pointerId)) return;
    const before = pinch([...fingers.current.values()]);
    const last = fingers.current.get(e.pointerId)!;
    const now = spot(e);
    travelled.current += Math.hypot(now.x - last.x, now.y - last.y);
    fingers.current.set(e.pointerId, now);
    const after = pinch([...fingers.current.values()]);
    if (fingers.current.size > 1) travelled.current = Infinity;
    if (travelled.current <= TAP_SLOP) return;
    setView((v) => {
      const moved = changeView(v, { x: v.x + after.x - before.x, y: v.y + after.y - before.y, whole: false, selected: null });
      return before.spread ? changeView(moved, zoomAt(moved, after.x, after.y, after.spread / before.spread)) : moved;
    });
  };
  const release = (e: PointerEvent) => {
    if (!fingers.current.delete(e.pointerId) || fingers.current.size > 0) return;
    if (e.type === "pointerup" && travelled.current <= TAP_SLOP) {
      const { x, y } = spot(e);
      const named = labels.find(({ box: b, target }) => target && x >= b[0] - 4 && x <= b[2] + 4 && y >= b[1] - 6 && y <= b[3] + 6);
      const target = named?.target ?? targetAt(latest.current, x, y);
      if (target) go(target);
    }
  };
  useEffect(() => {
    const host = svg.current!;
    // React ascultă rotița pasiv, deci `preventDefault` n-ar opri pagina
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelAnimationFrame(motion.current);
      const { x, y } = spot(e);
      setView((v) => changeView(v, zoomAt(v, x, y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)))));
    };
    host.addEventListener("wheel", wheel, { passive: false });
    return () => host.removeEventListener("wheel", wheel);
  }, []);
  const zoom = (factor: number) => {
    cancelAnimationFrame(motion.current);
    setView((v) => changeView(v, zoomAt(v, v.size.width / 2, v.size.height / 2, factor)));
  };

  /* ── Numele și linia până la fișă, după ce se știe unde e fișa ── */
  const statuses = useMemo(() => readStatuses(view.tree, info), [view.tree, info]);
  const current = view.current ? view.tree.lessons.get(view.current) : undefined;
  useLayoutEffect(() => {
    const { left, top } = svg.current!.getBoundingClientRect();
    const boxOf = (e: Element): Box => {
      const r = e.getBoundingClientRect();
      return [r.left - left, r.top - top, r.right - left, r.bottom - top];
    };
    setObstacles({
      card: card.current ? boxOf(card.current) : null,
      controls: controls.current ? [...controls.current.children].map(boxOf) : [],
    });
  }, [view.current, view.size]);
  const labels = placeLabels(view, statuses, obstacles);
  useEffect(() => {
    const node = view.current ? latest.current.tree.lessons.get(view.current) : undefined;
    onHere(node ? selectionAt(node, "study") : null);
  }, [view.current, onHere]);

  const closeCard = () => {
    const v = latest.current;
    setView((now) => changeView(now, { selected: null }));
    if (v.k > cardZoom(v.size)) {
      const mid = { x: v.size.width / 2, y: v.size.height / 2 };
      const k = cardZoom(v.size) * 0.85;
      fly({ x: mid.x - ((mid.x - v.x) / v.k) * k, y: mid.y - ((mid.y - v.y) / v.k) * k, k });
    }
  };

  const distance = view.k < chaptersFrom(view.fit) ? "far" : view.k > NAMES_ZOOM ? "near" : "middle";
  return (
    <>
      <svg
        ref={svg}
        role="img"
        aria-label="Harta lecțiilor: biologie, chimie și fizică, ca ramurile unui copac. Pentru lista lor, schimbă vederea."
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
      >
        {current && obstacles.card && <Lead view={view} node={current} statuses={statuses} card={obstacles.card} />}
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`} data-distance={distance}>
          <TreeDrawing tree={view.tree} statuses={statuses} />
        </g>
        {current && (
          <circle
            cx={current.x * view.k + view.x} cy={current.y * view.k + view.y} r={dotRadius(view, statuses, current.key) + 5}
            className="map-ring"
          />
        )}
        {labels.map((l) => (
          <text key={l.key} data-colby={l.target ? "map-name" : undefined} x={l.x} y={l.y} fontSize={l.size} textAnchor={l.anchor} fontWeight={l.weight} opacity={l.opacity} style={{ fill: l.color }}>
            {l.lines.map((text, i) => (
              <tspan key={i} x={l.x} dy={i ? l.size * 1.15 : 0}>{text}</tspan>
            ))}
          </text>
        ))}
      </svg>

      <div className="map-controls" ref={controls}>
        <div className="map-zoom">
          <button type="button" className="map-zoom-step" aria-label="Apropie" onClick={() => zoom(1.5)}><Plus size={20} aria-hidden /></button>
          <button type="button" className="map-zoom-step" aria-label="Depărtează" onClick={() => zoom(1 / 1.5)}><Minus size={20} aria-hidden /></button>
          <button type="button" aria-label="Toată harta" onClick={showAll}><Maximize size={18} aria-hidden /></button>
        </div>
      </div>

      {current && <Card ref={card} key={current.key} node={current} first={selection.exercise} tree={view.tree} info={info} onClose={closeCard} onCross={cross} />}

      <div className="map-years" data-colby="years">
        <input
          type="range" min={5} max={8} step={1} value={view.year}
          aria-label="Până în clasa" aria-valuetext={GRADE_LABELS[view.year]}
          onChange={(e) => setYear(Number(e.target.value) as Grade)}
        />
        <div aria-hidden="true">
          {GRADES.map((g) => <span key={g} className={g === view.year ? "on" : undefined}>{GRADE_LABELS[g]}</span>)}
        </div>
      </div>
    </>
  );
}

/** Mijlocul degetelor și cât de depărtate sunt (0 = un singur deget) */
function pinch([a, b]: { x: number; y: number }[]) {
  return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) } : { x: a.x, y: a.y, spread: 0 };
}

/** Linia de la lecție la fișa ei: numele e scris o singură dată, pe ramură */
function Lead({ view, node, statuses, card: [left, top, right, bottom] }: { view: MapView; node: LessonNode; statuses: Statuses; card: Box }) {
  const x = node.x * view.k + view.x;
  const y = node.y * view.k + view.y;
  const r = dotRadius(view, statuses, node.key) + 5;
  const within = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  let path: string;
  let end: { x: number; y: number };
  if (y + r < top - 6) {
    end = { x: within(x, left + 26, right - 26), y: top };
    const middle = (y + r + end.y) / 2;
    path = `M${x} ${y + r}C${x} ${middle} ${end.x} ${middle} ${end.x} ${end.y}`;
  } else if (x - r > right + 6) {
    end = { x: right, y: within(y, top + 26, bottom - 26) };
    const middle = (x - r + end.x) / 2;
    path = `M${x - r} ${y}C${middle} ${y} ${middle} ${end.y} ${end.x} ${end.y}`;
  } else return null;
  return (
    <>
      <path d={path} className="map-lead" />
      <circle cx={end.x} cy={end.y} r="5" className="map-lead-end" />
    </>
  );
}

function Card({ ref, node, first, tree, info, onClose, onCross }: {
  ref: React.Ref<HTMLElement>;
  node: LessonNode;
  /** Exercițiul la care erai în listă */
  first?: string;
  tree: Tree;
  info: ExerciseInfo;
  onClose: () => void;
  onCross: (key: string) => void;
}) {
  const { lesson, chapter: { subject, grade, chapter } } = node;
  const exercises = openExercises(lesson, info.isOpen).flatMap(({ slug, parts }) => {
    const exercise = findExercise(slug);
    return exercise ? [{ ...exercise, done: info.isDone(slug, parts) }] : [];
  });
  /** La mai multe exerciții, cel ales din card */
  const [at, setAt] = useState(() => Math.max(0, exercises.findIndex((e) => e.slug === first)));
  const exercise = exercises[at];
  const bridges = BRIDGES.flatMap(({ lessons: [a, b], idea }) => (a === node.key ? [{ to: b, idea }] : b === node.key ? [{ to: a, idea }] : []));
  return (
    <section className="map-card-lesson" ref={ref} aria-live="polite">
      {exercise && (
        <div className="exercise-preview">
          <img src={exercise.preview} alt="" width={960} height={480} />
          <Link className="exercise-card-go" to={`/lectii/${exercise.slug}`}>{exercise.done ? "Fă-l din nou" : "Fă exercițiul"}</Link>
        </div>
      )}
      <button type="button" className="map-card-close" aria-label="Închide" onClick={onClose}><X size={20} aria-hidden /></button>
      <div className="map-card-text">
        <p className="map-card-path">{subject.title} › {GRADE_LABELS[grade.grade]} › {chapter.title}</p>
        {/* La vedere, numele e pe ramură */}
        <h2 className="world-hidden">{lesson.title}</h2>
        {exercises.length > 1 && (
          <div className="map-card-picks" role="group" aria-label="Exercițiile lecției">
            {exercises.map((e, i) => <button key={e.slug} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>{e.title}</button>)}
          </div>
        )}
        {exercise ? (
          <p>{exercises.length === 1 && <><strong>{exercise.title}</strong><br /></>}{exercise.tagline}.</p>
        ) : <p>{lesson.wip ? "În lucru." : "Urmează."}</p>}
        {bridges.map((b) => {
          const other = tree.lessons.get(b.to)!;
          return (
            <button key={b.to} type="button" className="map-card-bridge" onClick={() => onCross(b.to)}>
              {b.idea} → {other.lesson.title}, {other.chapter.subject.title.toLowerCase()}
            </button>
          );
        })}
      </div>
    </section>
  );
}
