import { Link } from "react-router-dom";
import type { Experience } from "../../../content/lessonTree";
import type { LessonNavState } from "../LessonPage";

const STAGE_LABELS: Record<Experience["stage"], string> = {
  available: "Disponibil",
  testing: "În teste",
};

interface ExperienceLinksProps {
  experiences: (Experience & { completed: boolean })[];
  /** Unde duce „←” din lecție */
  backTo: string;
}

/** Butoane mari, un singur click până în experiență. */
export default function ExperienceLinks({ experiences, backTo }: ExperienceLinksProps) {
  const state: LessonNavState = { backTo };
  return (
    <ul className="experience-links" aria-label="Intră direct">
      {experiences.map((e) => (
        <li key={e.slug}>
          <Link className="experience-link" to={`/lectii/${e.slug}`} state={state}>
            {/* Decorativă: titlul și rândul de sub ea spun același lucru */}
            <img className="experience-link-preview" src={e.preview} alt="" width={960} height={480} />
            <span className="experience-link-text">
              <span className="experience-link-title">
                {e.title}
                <span className="experience-link-arrow" aria-hidden="true">
                  →
                </span>
              </span>
              <span className="experience-link-tagline">{e.tagline}</span>
              <span className={`experience-link-stage ${e.stage}`}>
                {STAGE_LABELS[e.stage]}
                {e.completed && " · ✓ Terminat"}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
