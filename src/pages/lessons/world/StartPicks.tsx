import { Link } from "react-router-dom";
import { ALL_LESSONS_URL, type StartPick } from "../../../content/lessonTree";

interface StartPicksProps {
  picks: StartPick[];
  signedIn: boolean;
}

/** Prima intrare: câteva lucruri de făcut, în loc de toate lecțiile deodată. */
export default function StartPicks({ picks, signedIn }: StartPicksProps) {
  return (
    <div className="start-picks">
      <h2 className="start-picks-title">Ce ai chef să faci?</h2>
      <ul className="start-picks-list">
        {picks.map((pick) => (
          <li key={pick.to}>
            <Link className="experience-link" to={pick.to} onClick={() => window.scrollTo(0, 0)}>
              {/* Decorativă: textul de sub ea spune același lucru */}
              <img className="experience-link-preview" src={pick.preview} alt="" width={960} height={480} />
              <span className="experience-link-text">
                <span className="start-pick-title">{pick.title}</span>
                <span className="experience-link-tagline">{pick.tagline}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="start-picks-note">
        {!signedIn && "Nu-ți trebuie cont. "}Încearcă orice: nu poți strica nimic.
      </p>
      <Link className="start-link" to={ALL_LESSONS_URL} onClick={() => window.scrollTo(0, 0)}>
        Arată-mi toate lecțiile
      </Link>
    </div>
  );
}
