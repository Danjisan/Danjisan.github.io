import { Component, lazy, Suspense, type ComponentType, type LazyExoticComponent, type ReactNode } from "react";
import CircuitEditorFrame from "../circuit/components/CircuitEditorFrame";
import MiniLessonPlayer, { type MiniLessonPlayerProps } from "../circuit/components/MiniLessonPlayer";
import "../../../../styles/scene-lesson.css";
import "./circuit3d.css";

/** Mini-lecțiile trecute în 3D. Celelalte folosesc încă MiniLessonPlayer, până le vine rândul. */
const LESSONS_3D: Record<string, LazyExoticComponent<ComponentType<MiniLessonPlayerProps>> | undefined> = {
  "c1-bateria": lazy(() => import("./lesson/BatteryLesson")),
  "c1-inchis-deschis": lazy(() => import("./lantern/LanternLesson")),
  "c1-intrerupator": lazy(() => import("./lamp/LampLesson")),
  "c1-led-sens": lazy(() => import("./bike/BikeLesson")),
  "c1-rezistor": lazy(() => import("./limit/LimitLesson")),
  "c1-singur": lazy(() => import("./own/OwnLesson")),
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

/** Scena nu s-a descărcat sau s-a stricat pe parcurs */
class CatchError extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Un ecran cu un singur mesaj, când lecția nu se poate vedea (încă). */
function Notice({ onExit, children }: { onExit: () => void; children: ReactNode }) {
  return (
    <CircuitEditorFrame fullscreen onExitFullscreen={onExit}>
      <div className="scene-lesson-loading">{children}</div>
    </CircuitEditorFrame>
  );
}

export default function LessonPlayer(props: MiniLessonPlayerProps) {
  const Lesson3D = LESSONS_3D[props.lesson.id];
  if (!Lesson3D) return <MiniLessonPlayer {...props} />;
  if (!hasWebGL()) {
    return (
      <Notice onExit={props.onExit}>
        <p className="c3d-notice" role="alert">Lecția e în 3D, iar browserul ăsta nu poate afișa 3D. Încearcă alt browser sau alt dispozitiv.</p>
      </Notice>
    );
  }
  const failed = (
    <Notice onExit={props.onExit}>
      <div className="c3d-notice" role="alert">
        <p>Lecția nu s-a încărcat. Verifică internetul, apoi reîncarcă pagina.</p>
        <button type="button" className="circuit-lesson-next" onClick={() => window.location.reload()}>Reîncarcă</button>
      </div>
    </Notice>
  );
  return (
    <CatchError fallback={failed}>
      <Suspense fallback={<Notice onExit={props.onExit}>Se încarcă scena…</Notice>}>
        <Lesson3D {...props} />
      </Suspense>
    </CatchError>
  );
}
