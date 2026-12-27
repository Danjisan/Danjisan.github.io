import { Component, lazy, Suspense, type ReactNode } from "react";
import type { ToolId } from "../../../../../../content/garden/chapters/types";
import { TOOL_INTRO } from "../labSetup";
import SceneNext from "./SceneNext";
import ToolIcon from "./ToolIcon";
import "../../../../../../styles/scene-lesson.css";

const ToolStage = lazy(() => import("./ToolStage"));

/** Confetti: unde cade fiecare bucată (% din lățime) și când pornește (s) */
const CONFETTI = Array.from({ length: 22 }, (_, i) => ({ left: (i * 37 + 6) % 100, delay: 0.2 + ((i * 7) % 22) * 0.07 }));

/** Fără 3D (nu s-a descărcat, browserul nu poate) rămâne desenul: premiul nu are voie să blocheze lecția. */
class DrawingInstead extends Component<{ drawing: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.drawing : this.props.children;
  }
}

/** Instrumentul câștigat, în 3D, pe tot ecranul: cum arată și la ce folosește. */
export default function ToolAward({ tool, fresh, onTake }: {
  tool: ToolId;
  /** Tocmai câștigat: cu titlu și confetti; altfel elevul doar îl privește din nou */
  fresh: boolean;
  onTake: () => void;
}) {
  const { name, use } = TOOL_INTRO[tool];
  const drawing = (
    <div className="tool-award-drawing">
      <ToolIcon tool={tool} size={160} />
    </div>
  );
  return (
    <section className="scene-lesson tool-award" aria-labelledby="tool-award-name">
      <div className="tool-award-rays" aria-hidden="true" />
      {fresh && (
        <div className="tool-award-confetti" aria-hidden="true">
          {CONFETTI.map(({ left, delay }) => (
            <i key={left} style={{ left: `${left}%`, animationDelay: `${delay}s` }} />
          ))}
        </div>
      )}
      <div className="tool-award-head" role="status">
        {fresh && <p className="tool-award-kicker">Ai câștigat un instrument!</p>}
        <h2 id="tool-award-name">{name}</h2>
      </div>
      <div className="tool-award-stage">
        <DrawingInstead drawing={drawing}>
          <Suspense fallback={null}>
            <ToolStage tool={tool} />
          </Suspense>
        </DrawingInstead>
      </div>
      <div className="tool-award-foot">
        <p>{use}</p>
        <SceneNext label={fresh ? "Îl iau cu mine" : "Înapoi"} onClick={onTake} />
      </div>
    </section>
  );
}
