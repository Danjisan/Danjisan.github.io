import { useEffect, useRef, type RefObject } from "react";
import type { Matrix4, PerspectiveCamera, Vector3 } from "three";
import type { CircuitEdge, CircuitTerminalRef } from "../circuit/types";
import { BODIES, TERMINALS, TERMINAL_Y, terminalAt, terminalKey, type Terminal } from "./layout";
import { FINGER_OFFSET, PICK_RADIUS, TAP_SLOP, WIRE_RADIUS, distanceToPath, nearest } from "./picking";
import { applyView, onPlane, rayAt, rotateView, toScreen, zoomView, type Insets, type ScreenPoint, type Size, type View } from "./view";
import { canConnect, clipsOn, otherEnd, type TerminalLookup, type WireEnd, type WireShape } from "./wires";

/**
 * Toate gesturile de pe masă. Contează unde începe gestul: pe un capăt sau clește = fir, pe piesă = piesa,
 * pe gol = camera. Cât ții un fir, camera stă. Camera merge ca la fasole: un deget sau butonul stâng rotește,
 * două degete sau butonul drept mută.
 */

/** Firul ținut acum în mână */
export interface WireDrag {
  /** Capătul care rămâne legat */
  fixed: CircuitTerminalRef;
  /** Firul existent căruia i se mută un capăt; lipsește la un fir nou */
  moving?: { id: string; end: WireEnd };
  free: Vector3;
  /** Capătul de care s-ar prinde dacă ai da drumul acum */
  target: CircuitTerminalRef | null;
}

/** Cutia în care se poate atinge o piesă; `toLocal` = de pe masă în axele piesei, când e rotită. */
export interface Body {
  min: Vector3;
  max: Vector3;
  toLocal?: Matrix4;
}

interface Options {
  surface: RefObject<HTMLElement | null>;
  camera: PerspectiveCamera;
  view: RefObject<View>;
  edges: CircuitEdge[];
  shapes: WireShape[];
  /** Fără fire și piese de atins: orice gest mișcă vederea */
  cameraOnly?: boolean;
  /** Camera nu se rotește: și un singur deget (sau butonul stâng) mută vederea */
  panOnly?: boolean;
  /** Capetele de pe masă; lipsesc = cele din proba 1 */
  terminals?: readonly Terminal[];
  /** Corpurile pieselor de pe masă; lipsesc = cele din proba 1 */
  bodies?: Record<string, Body>;
  /** Ce trebuie să încapă pe ecran la zoom 1 */
  fit?: Size["fit"];
  /** Cât se poate plimba și depărta camera */
  roam?: Size["roam"];
  /** Firele care nu se pot muta; dintr-un capăt al lor pornește un fir nou */
  locked?: ReadonlySet<string>;
  /** Cât acoperă interfața; lipsește = ca în probele 1–3 */
  insets?: RefObject<Insets>;
  /** Celelalte fire sunt fixe: se poate lua în mână doar capătul `to` al acestuia, desprins. */
  loose?: { id: string; fixed: CircuitTerminalRef };
  onView: (view: View) => void;
  onDrag: (drag: WireDrag | null) => void;
  /** Cât de departe de un capăt poate cădea degetul (px); lipsește = `PICK_RADIUS` */
  pickRadius?: number;
  onDrop: (drag: WireDrag) => void;
  onTapTerminal: (terminal: CircuitTerminalRef) => void;
  onTapWire: (id: string) => void;
  onTapPart: (part: string) => void;
  /** Piesa trasă și locul de pe masă de sub ea; `null` = gestul s-a pierdut. Lipsește = piesele stau fixe. */
  onMovePart?: (part: string, to: Vector3 | null) => void;
  onDropPart?: (part: string, to: Vector3) => void;
  onTapTable: () => void;
}

type Gesture =
  | { kind: "wire"; id: number; start: ScreenPoint; time: number; touch: boolean; moved: boolean; fixed: CircuitTerminalRef; moving?: WireDrag["moving"]; drag: WireDrag | null; tap: () => void }
  | { kind: "tap"; id: number; start: ScreenPoint; last: ScreenPoint; turns: boolean; pans?: boolean; moved: boolean; tap: () => void }
  | { kind: "part"; id: number; start: ScreenPoint; touch: boolean; moved: boolean; part: string; tap: () => void }
  | { kind: "pinch" };

/** Dacă al doilea deget vine imediat, primul nu voia un fir, ci să apropie masa. */
const PINCH_GRACE_MS = 220;
/** Pe corpul unei piese care se poate muta, capetele câștigă doar de foarte aproape: altfel piesele mici nu s-ar mai putea apuca. */
const ON_BODY_RADIUS = 14;
/** Înălțimea la care stă cleștele purtat prin aer */
const CARRY_Y = 0.3;

export function useTableGestures(options: Options) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  const { surface } = options;
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const pointers = new Map<number, ScreenPoint>();
    let gesture: Gesture | null = null;

    const size = (): Size => ({ width: element.clientWidth, height: element.clientHeight, insets: latest.current.insets?.current, fit: latest.current.fit, roam: latest.current.roam });
    const pointOf = (e: MouseEvent): ScreenPoint => {
      const rect = element.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const project = (p: Vector3) => toScreen(p, latest.current.camera, size());

    const cancel = () => {
      if (gesture?.kind === "wire" && gesture.drag) latest.current.onDrag(null);
      if (gesture?.kind === "part" && gesture.moved) latest.current.onMovePart?.(gesture.part, null);
      gesture = null;
    };

    const partUnder = (at: ScreenPoint): string | null => {
      const ray = rayAt(at, latest.current.camera, size());
      let best: string | null = null;
      let bestDistance = Infinity;
      for (const [id, { min, max, toLocal }] of Object.entries<Body>(latest.current.bodies ?? BODIES)) {
        const seen = toLocal ? ray.clone().applyMatrix4(toLocal) : ray;
        const hit = seen.intersectBox({ min, max } as Parameters<typeof ray.intersectBox>[0], min.clone());
        const d = hit?.distanceTo(seen.origin) ?? Infinity;
        if (d < bestDistance) {
          best = id;
          bestDistance = d;
        }
      }
      return best;
    };

    const start = (e: PointerEvent, at: ScreenPoint): Gesture => {
      const { edges, shapes, onTapTerminal, onTapWire, onTapPart, onTapTable, onMovePart, cameraOnly, loose, locked, terminals = TERMINALS, pickRadius = PICK_RADIUS } = latest.current;
      const tap = { kind: "tap", id: e.pointerId, start: at, last: at, moved: false } as const;
      if (cameraOnly) return { ...tap, turns: true, pans: latest.current.panOnly, tap: onTapTable };
      const grips = shapes.filter((s) => (loose ? s.id === loose.id : !locked?.has(s.id))).flatMap((shape) =>
        (loose ? (["to"] as const) : (["from", "to"] as const)).map((end) => ({ screen: project(shape[end].grip), id: shape.id, end })),
      );
      const ends = terminals.map((terminal) => ({ screen: project(terminal.position), terminal }));
      const hit = nearest<(typeof grips)[number] | (typeof ends)[number]>([...ends, ...grips], [at], onMovePart && partUnder(at) ? ON_BODY_RADIUS : pickRadius);
      const wire = { kind: "wire", id: e.pointerId, start: at, time: e.timeStamp, touch: e.pointerType !== "mouse", moved: false, drag: null } as const;
      const lift = (id: string, end: WireEnd) => {
        if (loose) return { fixed: loose.fixed };
        const edge = edges.find((e) => e.id === id);
        return edge && { fixed: edge[otherEnd(end)], moving: { id, end } };
      };
      if (hit && "terminal" in hit) {
        if (loose) return { ...tap, turns: true, tap: () => onTapTerminal(hit.terminal) };
        // Capătul are deja un clește: tragerea îl ia pe el (cel mai apropiat de deget), nu pornește un fir nou.
        // Ramificațiile se fac cu două atingeri sau trăgând dinspre capătul liber.
        const clips = clipsOn(edges, hit.terminal);
        const own = grips.filter((g) => clips.some((c) => c.id === g.id && c.end === g.end));
        const clip = nearest(own, [at], Infinity);
        return {
          ...wire,
          ...((clip && lift(clip.id, clip.end)) ?? { fixed: hit.terminal }),
          tap: () => onTapTerminal(hit.terminal),
        };
      }
      const lifted = hit && lift(hit.id, hit.end);
      if (hit && lifted) return { ...wire, ...lifted, tap: () => onTapWire(hit.id) };

      const part = loose ? null : partUnder(at);
      if (part && onMovePart) return { kind: "part", id: e.pointerId, start: at, touch: e.pointerType !== "mouse", moved: false, part, tap: () => onTapPart(part) };
      let closest: { id: string; distance: number } | null = null;
      for (const shape of shapes) {
        const distance = distanceToPath(shape.curve.getPoints(24).map(project), at);
        if (distance <= WIRE_RADIUS && distance < (closest?.distance ?? Infinity)) closest = { id: shape.id, distance };
      }
      const wireId = closest?.id;
      // Firul desprins se ia de oriunde.
      if (loose && wireId === loose.id) return { ...wire, fixed: loose.fixed, tap: () => onTapWire(loose.id) };
      // Întrerupătorul câștigă în fața unui fir care trece pe deasupra lui; restul pieselor nu fac nimic la atingere.
      if (wireId && part !== "sw") return { ...tap, turns: part === null, tap: () => onTapWire(wireId) };
      if (part) return { ...tap, turns: false, tap: () => onTapPart(part) };
      return { ...tap, turns: true, tap: onTapTable };
    };

    const carry = (g: Extract<Gesture, { kind: "wire" }>, at: ScreenPoint): WireDrag | null => {
      const { camera, edges, terminals = TERMINALS, pickRadius = PICK_RADIUS } = latest.current;
      const travelled = Math.hypot(at.x - g.start.x, at.y - g.start.y);
      const clip = { x: at.x, y: at.y - (g.touch ? Math.min(FINGER_OFFSET, travelled) : 0) };
      const free = onPlane(clip, CARRY_Y, camera, size());
      if (!free) return g.drag;
      const candidates = terminals.filter((t) => canConnect(edges, g.fixed, t, g.moving?.id)).map((terminal) => ({
        terminal,
        screen: project(terminal.position),
      }));
      const target = nearest(candidates, [at, clip], pickRadius)?.terminal ?? null;
      return { fixed: g.fixed, moving: g.moving, free, target };
    };

    /** Locul de pe masă al piesei trase; pe telefon stă puțin deasupra degetului, ca să se vadă. */
    const carryPart = (g: Extract<Gesture, { kind: "part" }>, at: ScreenPoint): Vector3 | null => {
      const travelled = Math.hypot(at.x - g.start.x, at.y - g.start.y);
      return onPlane({ x: at.x, y: at.y - (g.touch ? Math.min(FINGER_OFFSET, travelled) : 0) }, TERMINAL_Y, latest.current.camera, size());
    };

    const onDown = (e: PointerEvent) => {
      const side = e.pointerType === "mouse" && e.button !== 0;
      // Alegem după vederea de acum, nu după ultimul cadru desenat: pe un telefon lent, cadrul poate fi în urmă.
      applyView(latest.current.camera, latest.current.view.current, size());
      const at = pointOf(e);
      if (e.isPrimary) {
        // Un gest nou începe curat, chiar dacă s-a pierdut un „pointerup” mai devreme.
        pointers.clear();
        cancel();
      }
      pointers.set(e.pointerId, at);
      try {
        element.setPointerCapture(e.pointerId);
      } catch {
        // Evenimentele sintetice din teste nu au un pointer activ de capturat.
      }
      if (pointers.size === 1) {
        gesture = side ? { kind: "tap", id: e.pointerId, start: at, last: at, turns: true, pans: true, moved: false, tap: () => {} } : start(e, at);
      } else if (pointers.size === 2) {
        if (gesture?.kind === "wire" && gesture.moved && e.timeStamp - gesture.time > PINCH_GRACE_MS) return;
        cancel();
        gesture = { kind: "pinch" };
      }
    };

    const onMove = (e: PointerEvent) => {
      const before = pointers.get(e.pointerId);
      if (!before) return;
      const at = pointOf(e);
      const { view, onView, onDrag } = latest.current;

      if (gesture?.kind === "pinch") {
        const pair = [...pointers.keys()].slice(0, 2);
        const measure = () => {
          const [a, b] = pair.map((id) => pointers.get(id)!);
          return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, spread: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
        };
        const was = measure();
        pointers.set(e.pointerId, at);
        const now = measure();
        onView(zoomView(view.current, was.mid, now.mid, was.spread / now.spread, size()));
        return;
      }

      pointers.set(e.pointerId, at);
      if (!gesture || gesture.id !== e.pointerId) return;
      if (Math.hypot(at.x - gesture.start.x, at.y - gesture.start.y) > TAP_SLOP) gesture.moved = true;
      if (!gesture.moved) return;
      if (gesture.kind === "wire") {
        gesture.drag = carry(gesture, at);
        onDrag(gesture.drag);
      } else if (gesture.kind === "part") {
        const to = carryPart(gesture, at);
        if (to) latest.current.onMovePart?.(gesture.part, to);
      } else {
        if (gesture.turns) {
          onView(gesture.pans
            ? zoomView(view.current, gesture.last, at, 1, size())
            : rotateView(view.current, at.x - gesture.last.x, at.y - gesture.last.y, size()));
        }
        gesture.last = at;
      }
    };

    const onUp = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      const at = pointOf(e);
      pointers.delete(e.pointerId);
      if (gesture?.kind === "pinch") {
        const [rest] = pointers;
        if (pointers.size >= 2) return;
        // Degetul rămas rotește (sau mută) mai departe, fără salt; ridicarea lui nu mai e o atingere.
        gesture = rest
          ? { kind: "tap", id: rest[0], start: rest[1], last: rest[1], turns: true, pans: latest.current.panOnly, moved: true, tap: () => {} }
          : null;
        return;
      }
      if (!gesture || gesture.id !== e.pointerId) return;
      const ended = gesture;
      gesture = null;
      if (!ended.moved) {
        ended.tap();
      } else if (ended.kind === "wire") {
        const drag = carry(ended, at);
        latest.current.onDrag(null);
        if (drag) latest.current.onDrop(drag);
      } else if (ended.kind === "part") {
        const to = carryPart(ended, at);
        if (to) latest.current.onDropPart?.(ended.part, to);
        else latest.current.onMovePart?.(ended.part, null);
      }
    };

    /** Sistemul a preluat gestul (ex. „înapoi” de la marginea ecranului): totul rămâne cum era. */
    const onCancel = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return;
      if (gesture?.kind === "pinch" || (gesture && gesture.id === e.pointerId)) cancel();
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (gesture?.kind === "wire" || gesture?.kind === "part") return;
      const at = pointOf(e);
      const step = e.deltaY * (e.deltaMode === 1 ? 33 : 1) * (e.ctrlKey ? 0.01 : 0.0014);
      const factor = Math.exp(Math.min(0.3, Math.max(-0.3, step)));
      latest.current.onView(zoomView(latest.current.view.current, at, at, factor, size()));
    };
    const block = (e: Event) => e.preventDefault();

    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerup", onUp);
    element.addEventListener("pointercancel", onCancel);
    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("contextmenu", block);
    return () => {
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", onUp);
      element.removeEventListener("pointercancel", onCancel);
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("contextmenu", block);
    };
  }, [surface]);
}

/** Capetele care pot primi firul pornit din `from`. */
export function openTerminals(edges: CircuitEdge[], from: CircuitTerminalRef, movingId?: string): Set<string> {
  return new Set(TERMINALS.filter((t) => canConnect(edges, from, t, movingId)).map(terminalKey));
}

/** Unde e cleștele purtat: pe capătul vizat sau în aer. */
export function carriedPoint(drag: WireDrag, lookup: TerminalLookup = terminalAt): Vector3 {
  return drag.target ? lookup(drag.target).position : drag.free.clone().setY(Math.max(TERMINAL_Y, drag.free.y));
}
