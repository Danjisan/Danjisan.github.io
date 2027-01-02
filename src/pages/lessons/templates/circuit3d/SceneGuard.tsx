import { Component, Suspense, type ReactNode } from "react";
import CircuitEditorFrame from "../circuit/components/CircuitEditorFrame";
import "../../../../styles/scene-lesson.css";
import "./circuit3d.css";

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

/** Un ecran cu un singur mesaj, când scena nu se poate vedea (încă). */
function Notice({ onExit, children }: { onExit: () => void; children: ReactNode }) {
  return (
    <CircuitEditorFrame fullscreen onExitFullscreen={onExit}>
      <div className="scene-lesson-loading">{children}</div>
    </CircuitEditorFrame>
  );
}

/** În jurul unei scene 3D încărcate la cerere: ce vezi cât vine, dacă nu vine sau dacă browserul nu poate 3D. */
export default function SceneGuard({ onExit, children }: { onExit: () => void; children: ReactNode }) {
  if (!hasWebGL()) {
    return (
      <Notice onExit={onExit}>
        <p className="c3d-notice" role="alert">Scena e în 3D, iar browserul ăsta nu poate afișa 3D. Încearcă alt browser sau alt dispozitiv.</p>
      </Notice>
    );
  }
  const failed = (
    <Notice onExit={onExit}>
      <div className="c3d-notice" role="alert">
        <p>Scena nu s-a încărcat. Verifică internetul, apoi reîncarcă pagina.</p>
        <button type="button" className="circuit-lesson-next" onClick={() => window.location.reload()}>Reîncarcă</button>
      </div>
    </Notice>
  );
  return (
    <CatchError fallback={failed}>
      <Suspense fallback={<Notice onExit={onExit}>Se încarcă scena…</Notice>}>{children}</Suspense>
    </CatchError>
  );
}
