import { Component, lazy, Suspense, type ComponentType, type LazyExoticComponent, type ReactNode } from "react";
import CircuitEditorFrame from "../circuit/components/CircuitEditorFrame";
import MiniLessonPlayer, { type MiniLessonPlayerProps } from "../circuit/components/MiniLessonPlayer";

/** Mini-lecțiile care au variantă 3D. Celelalte, și orice dispozitiv fără 3D, folosesc MiniLessonPlayer. */
const LESSONS_3D: Record<string, LazyExoticComponent<ComponentType<MiniLessonPlayerProps>> | undefined> = {
  "c1-bateria": lazy(() => import("./lesson/BatteryLesson")),
};

let webgl: boolean | undefined;

function hasWebGL(): boolean {
  if (webgl === undefined) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      webgl = gl !== null;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

/** Dacă scena nu se descarcă sau se strică, lecția continuă în varianta 2D. */
class FallbackOnError extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function LessonPlayer(props: MiniLessonPlayerProps) {
  const Lesson3D = LESSONS_3D[props.lesson.id];
  const flat = <MiniLessonPlayer {...props} />;
  if (!Lesson3D || !hasWebGL()) return flat;
  return (
    <FallbackOnError fallback={flat}>
      <Suspense
        fallback={
          <CircuitEditorFrame fullscreen onExitFullscreen={props.onExit}>
            <p className="scene-lesson-loading">Se încarcă scena…</p>
          </CircuitEditorFrame>
        }
      >
        <Lesson3D {...props} />
      </Suspense>
    </FallbackOnError>
  );
}
