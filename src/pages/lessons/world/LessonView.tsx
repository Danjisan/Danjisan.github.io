import { useEffect } from "react";
import { Link } from "react-router-dom";
import { GRADE_LABELS } from "../../../content/curriculum";
import { findExercise, type Exercise } from "../../../content/exercises";
import { chapterIsReady, lessonOf, nearestReady, openExercises, selectionUrl, type Selection } from "../../../content/lessonSelection";
import ViewSwitch from "./ViewSwitch";
import WorldNote from "./WorldNote";
import type { ExerciseInfo } from "./useExercises";

const DIFFICULTY = ["", "ușor", "mediu", "greu"];

/** Pagina unei lecții: drumul până la ea și exercițiile ei. */
export default function LessonView({ selection, info }: { selection: Required<Selection>; info: ExerciseInfo }) {
  const { subject, grade, chapter, lesson } = selection;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [lesson]);

  const exercises = openExercises(lesson, info.isOpen);
  const nearest =
    exercises.length > 0 ? undefined : chapterIsReady(chapter, info.isOpen) ? { grade, chapter } : nearestReady(subject, grade, chapter, info.isOpen);
  /** Din același capitol, direct lecția; din altul, capitolul cu lecțiile lui */
  const neighbour = nearest?.chapter === chapter ? chapter.lessons.find((l) => openExercises(l, info.isOpen).length > 0) : undefined;
  const path = [
    { label: "Lumea Lecțiilor", to: selectionUrl({ mode: "study" }) },
    { label: subject.title, to: selectionUrl({ mode: "study", subject }) },
    { label: GRADE_LABELS[grade.grade], to: selectionUrl({ mode: "study", subject, grade }) },
    { label: chapter.title, to: selectionUrl({ mode: "study", subject, grade, chapter }) },
  ];

  return (
    <section className="page lessons-page">
      <nav aria-label="Unde ești">
        <ol className="lesson-path">
          {path.map((p) => (
            <li key={p.to}>
              <Link to={p.to}>{p.label}</Link>
            </li>
          ))}
        </ol>
      </nav>
      <div className="world-head">
        <h1>{lesson.title}</h1>
        <ViewSwitch selection={selection} />
      </div>

      {exercises.map(({ slug, parts }) => {
        const exercise = findExercise(slug);
        return exercise && <ExerciseCard key={slug} exercise={exercise} parts={parts} info={info} />;
      })}

      {exercises.length === 0 && (
        <div className="nearest">
          {lesson.wip ? "Lucrăm acum la exercițiul acestei lecții." : "Lecția asta urmează."}
          {nearest && (
            <>
              {" "}Până atunci, {neighbour ? "din același capitol" : "cel mai aproape"}:
              <Link className="choice" to={selectionUrl({ mode: "study", subject, ...nearest, lesson: neighbour })}>
                {neighbour?.title ?? `${nearest.chapter.title}, ${GRADE_LABELS[nearest.grade.grade]}`}
              </Link>
            </>
          )}
        </div>
      )}
      <WorldNote selection={selection} />
    </section>
  );
}

function ExerciseCard({ exercise, parts, info }: { exercise: Exercise; parts?: string[]; info: ExerciseInfo }) {
  const { slug, title, tagline, preview } = exercise;
  const done = info.isDone(slug, parts);
  const difficulty = DIFFICULTY[info.difficultyOf(slug) ?? 0];
  const helps = (exercise.helps ?? []).filter(info.isOpen).flatMap((s) => {
    const lesson = lessonOf(s);
    return lesson ? [{ slug: s, title: findExercise(s)?.title, to: selectionUrl(lesson) }] : [];
  });
  return (
    <article className="exercise-card">
      {/* Decorativă: textul de lângă ea spune același lucru */}
      <img src={preview} alt="" width={960} height={480} />
      <div className="exercise-card-text">
        <h2>{title}</h2>
        {(difficulty || done) && (
          <p className="exercise-card-meta">
            {difficulty}
            {done && <span className="exercise-card-done">✓ făcut</span>}
          </p>
        )}
        <p>{tagline}.</p>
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
        <Link className="exercise-card-go" to={`/lectii/${slug}`}>
          {done ? "Fă-l din nou" : "Fă exercițiul"}
        </Link>
      </div>
    </article>
  );
}
