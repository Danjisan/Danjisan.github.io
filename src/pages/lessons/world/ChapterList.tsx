import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { GRADE_LABELS, type CurriculumChapter, type CurriculumLesson } from "../../../content/curriculum";
import { findExercise } from "../../../content/exercises";
import {
  chapterIsReady,
  countExercises,
  exerciseCount,
  nearestReady,
  openExercises,
  selectionUrl,
  type Selection,
} from "../../../content/lessonSelection";
import ExercisePreview from "./ExercisePreview";
import type { ExerciseInfo } from "./useExercises";

interface ChapterListProps {
  /** Cu materia și clasa alese */
  selection: Required<Pick<Selection, "subject" | "grade">> & Selection;
  info: ExerciseInfo;
}

/** Capitolele clasei, unul sub altul, cu lecțiile pe scurt. Cel ales se deschide pe loc. */
export default function ChapterList({ selection, info }: ChapterListProps) {
  const { subject, grade, chapter: open, lesson, exercise } = selection;
  const list = useRef<HTMLUListElement>(null);

  // Lista de dinainte se închide, deci rândul ales se poate muta sub sau peste ecran
  useEffect(() => {
    const at = [".exercise-open", ".lesson-open", ".chapter.open"].map((c) => list.current?.querySelector(c)).find(Boolean);
    at?.scrollIntoView({ block: "nearest" });
  }, [open, lesson, exercise]);

  return (
    <ul className="chapters" ref={list} aria-label={`Capitole, ${GRADE_LABELS[grade.grade]}`}>
      {grade.chapters.map((chapter) => {
        const isOpen = chapter === open;
        const count = countExercises(chapter, info.isOpen);
        return (
          <li key={chapter.id} className={`chapter ${isOpen ? "open" : ""}`}>
            <Link
              className="chapter-head"
              to={selectionUrl({ mode: "study", subject, grade, chapter: isOpen ? undefined : chapter })}
              replace
              aria-expanded={isOpen}
              data-colby={count > 0 && !(open && chapterIsReady(open, info.isOpen)) ? "chapter" : undefined}
            >
              <span className="chapter-title">{chapter.title}</span>
              {count > 0 && <span className="chapter-count">{exerciseCount(count)}</span>}
              <span className="chapter-arrow" aria-hidden="true" />
              {!isOpen && <span className="chapter-preview">– {chapter.lessons.map((l) => l.title).join(" · ")}</span>}
            </Link>
            {isOpen && <Lessons selection={{ ...selection, chapter }} info={info} />}
          </li>
        );
      })}
    </ul>
  );
}

function Lessons({ selection, info }: { selection: ChapterListProps["selection"] & { chapter: CurriculumChapter }; info: ExerciseInfo }) {
  const { subject, grade, chapter } = selection;
  const nearest = chapterIsReady(chapter, info.isOpen) ? undefined : nearestReady(subject, grade, chapter, info.isOpen);
  /** Cu o lecție deschisă, derulezi pagina, nu o listă în listă */
  const inside = selection.lesson && openExercises(selection.lesson, info.isOpen).length > 0;
  return (
    <div className={`chapter-body ${inside ? "" : "scrolls"}`}>
      <ul className="lesson-list">
        {chapter.lessons.map((lesson) => (
          <LessonItem key={lesson.title} lesson={lesson} selection={selection} info={info} />
        ))}
      </ul>
      {nearest && (
        <div className="nearest">
          Aici încă nu e nimic gata. Cel mai aproape:
          <Link className="choice" to={selectionUrl({ mode: "study", subject, ...nearest })}>
            {nearest.chapter.title}, {GRADE_LABELS[nearest.grade.grade]}
          </Link>
        </div>
      )}
    </div>
  );
}

/** O lecție se deschide pe loc, cu exercițiile ei. Dacă are unul singur, îi vezi direct previzualizarea. */
function LessonItem({ lesson, selection, info }: { lesson: CurriculumLesson; selection: ChapterListProps["selection"]; info: ExerciseInfo }) {
  const exercises = openExercises(lesson, info.isOpen);
  if (exercises.length === 0) return <li><ComingRow lesson={lesson} /></li>;
  const { subject, grade, chapter } = selection;
  const isOpen = lesson === selection.lesson;
  const done = exercises.every((e) => info.isDone(e.slug, e.parts));
  const urlOf = (to: Pick<Selection, "lesson" | "exercise">) => selectionUrl({ mode: "study", subject, grade, chapter, ...to });
  const only = exercises.length === 1 ? exercises[0].slug : undefined;
  return (
    <li className={isOpen ? "lesson-open" : undefined}>
      <Link className="lesson-row ready" to={urlOf(isOpen ? {} : { lesson })} replace aria-expanded={isOpen} data-colby={selection.lesson ? undefined : "lesson"}>
        {lesson.title}
        <span className={`lesson-row-state ${done ? "done" : ""}`}>{done ? "✓ făcut" : exerciseCount(exercises.length)}</span>
        <span className="chapter-arrow" aria-hidden="true" />
      </Link>
      {isOpen && (
        <ul className="exercise-list">
          {exercises.map(({ slug, parts }) => {
            const exercise = findExercise(slug);
            const shown = slug === only || slug === selection.exercise;
            return exercise && (
              <li key={slug} className={shown ? "exercise-open" : undefined}>
                <Link className="exercise-row" to={urlOf(slug === only ? {} : { lesson, exercise: shown ? undefined : slug })} replace aria-expanded={shown} data-colby={only || selection.exercise ? undefined : "exercise"}>
                  {exercise.title}
                  {info.isDone(slug, parts) && <span className="lesson-row-state done" aria-label="făcut">✓</span>}
                  <span className="chapter-arrow" aria-hidden="true" />
                </Link>
                {shown && <ExercisePreview exercise={exercise} parts={parts} info={info} />}
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

/** Încă fără exerciții: nu duce nicăieri, dar la apăsare starea iese în evidență două secunde (durata e în CSS). */
function ComingRow({ lesson }: { lesson: CurriculumLesson }) {
  /** Cheia nouă pornește efectul de la capăt la fiecare apăsare */
  const [presses, setPresses] = useState(0);
  const state = lesson.wip ? "în lucru" : "urmează";
  return (
    <button type="button" className="lesson-row" onClick={() => setPresses(presses + 1)}>
      {presses > 0 && <span key={`glow${presses}`} className="lesson-row-glow" aria-hidden="true" />}
      {lesson.title}
      <span key={presses} className={`lesson-row-state ${presses > 0 ? "told" : ""}`}>{state}</span>
    </button>
  );
}
