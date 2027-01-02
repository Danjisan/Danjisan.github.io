import { Link } from "react-router-dom";
import { findExercise, type Exercise } from "../../../content/exercises";
import { lessonOf, selectionUrl } from "../../../content/lessonSelection";
import type { ExerciseInfo } from "./useExercises";

const DIFFICULTY = ["", "ușor", "mediu", "greu"];

/** Ce e exercițiul, sub numele lui din listă, și butonul cu care îl începi */
export default function ExercisePreview({ exercise, parts, info }: { exercise: Exercise; parts?: string[]; info: ExerciseInfo }) {
  const { slug, tagline, preview } = exercise;
  const done = info.isDone(slug, parts);
  const difficulty = DIFFICULTY[info.difficultyOf(slug) ?? 0];
  const helps = (exercise.helps ?? []).filter(info.isOpen).flatMap((s) => {
    const lesson = lessonOf(s);
    return lesson ? [{ slug: s, title: findExercise(s)?.title, to: selectionUrl(lesson) }] : [];
  });
  return (
    <div className="exercise-card">
      {/* Imaginea e decorativă: textul de sub ea spune același lucru */}
      <div className="exercise-preview">
        <img src={preview} alt="" width={960} height={480} />
        <Link className="exercise-card-go" data-colby="go" to={`/lectii/${slug}`}>
          {done ? "Fă-l din nou" : "Fă exercițiul"}
        </Link>
      </div>
      <div className="exercise-card-text">
        <p>{tagline}.</p>
        {difficulty && <p className="exercise-card-meta">Nivel: {difficulty}</p>}
        {parts && (
          <p>
            Pentru lecția asta: <strong>{parts.map((p) => exercise.parts?.[p]).join(", ")}</strong>
          </p>
        )}
        {helps.length > 0 && (
          <p>
            Ajută să știi:{" "}
            {helps.map((h, i) => (
              <span key={h.slug}>
                {i > 0 && ", "}
                <Link to={h.to}>{h.title}</Link>
              </span>
            ))}
          </p>
        )}
      </div>
    </div>
  );
}
