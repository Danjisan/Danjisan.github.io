import { Link } from "react-router-dom";
import type { Experience } from "../../../content/lessonTree";

interface ExperienceLinksProps {
  experiences: (Experience & { completed: boolean })[];
}

/** Butoane mari, un singur click până în experiență. */
export default function ExperienceLinks({ experiences }: ExperienceLinksProps) {
  return (
    <ul className="experience-links" aria-label="Intră direct">
      {experiences.map((e) => (
        <li key={e.slug}>
          <Link className="experience-link" to={`/lectii/${e.slug}`}>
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
