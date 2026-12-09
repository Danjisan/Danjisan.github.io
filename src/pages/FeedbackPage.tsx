import { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import {
  FEEDBACK_FORM_EMBED_URL,
  FEEDBACK_FORM_URL,
} from "../content/feedbackForm";

export default function FeedbackPage() {
  // Iframe-ul Google se încarcă doar după click (fără click nu pleacă
  // nicio cerere spre Google — la fel ca la YouTube, vezi /cookies).
  const [showEmbed, setShowEmbed] = useState(false);

  return (
    <section className="page feedback-page">
      <h1>Feedback</h1>
      <p>
        ColabMe e la început și îl construim împreună cu cei care îl folosesc:
        elevi, părinți, profesori. Părerea ta ne ajută să știm ce să facem mai
        departe și ce să schimbăm.
      </p>
      <p>
        Completarea durează aproximativ 8–10 minute. Formularul e găzduit de
        Google Forms: îl poți deschide într-un tab nou sau direct aici.
      </p>

      <div className="feedback-actions">
        <a
          className="auth-submit feedback-open-btn"
          href={FEEDBACK_FORM_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          Completează formularul
          <ExternalLink size={18} aria-hidden="true" />
        </a>
        {!showEmbed && (
          <button
            type="button"
            className="feedback-embed-btn"
            onClick={() => setShowEmbed(true)}
          >
            sau arată formularul aici, în pagină
          </button>
        )}
      </div>

      {showEmbed && (
        <div className="feedback-embed">
          <iframe
            src={FEEDBACK_FORM_EMBED_URL}
            title="Formular de feedback ColabMe"
            loading="lazy"
          >
            Se încarcă…
          </iframe>
        </div>
      )}

      <p className="feedback-note">
        Până nu deschizi formularul, pagina aceasta nu trimite nimic către
        Google. Detalii în <Link to="/privacy">Confidențialitate</Link> și{" "}
        <Link to="/cookies">Cookies</Link>. Pentru orice altceva ne găsești
        pe pagina <Link to="/contact">Contact</Link>.
      </p>
    </section>
  );
}
