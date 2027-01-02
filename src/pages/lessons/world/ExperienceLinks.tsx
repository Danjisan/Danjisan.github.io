import { Link } from "react-router-dom";
import type { Exercise } from "../../../content/exercises";

/** Carduri mari, un singur click până în experiment. */
export default function ExperienceLinks({ exercises }: { exercises: (Exercise & { completed: boolean })[] }) {
  return (
    <ul className="experience-links">
      {exercises.map((e, i) => (
        <li key={e.slug}>
          <Link className="experience-link" data-colby={i === 0 ? "experience" : undefined} to={`/lectii/${e.slug}`}>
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
              {e.completed && <span className="experience-link-done">✓ Terminat</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
