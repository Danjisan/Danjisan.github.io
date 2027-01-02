import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { GRADE_LABELS, type CurriculumChapter, type CurriculumLesson } from "../../../content/curriculum";
import {
  chapterIsReady,
  countExercises,
  exerciseCount,
  nearestReady,
  openExercises,
  selectionUrl,
  type Selection,
} from "../../../content/lessonSelection";
import type { ExerciseInfo } from "./useExercises";

interface ChapterListProps {
  /** Cu materia și clasa alese */
  selection: Required<Pick<Selection, "subject" | "grade">> & Selection;
  info: ExerciseInfo;
}

/** Capitolele clasei, unul sub altul, cu lecțiile pe scurt. Cel ales se deschide pe loc. */
export default function ChapterList({ selection, info }: ChapterListProps) {
  const { subject, grade, chapter: open } = selection;
  const list = useRef<HTMLUListElement>(null);

  // Lista de dinainte se închide, deci rândul ales se poate muta sub sau peste ecran
  useEffect(() => {
    list.current?.querySelector(".chapter.open")?.scrollIntoView({ block: "nearest" });
  }, [open]);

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
  return (
    <div className="chapter-body">
      <ul className="lesson-list">
        {chapter.lessons.map((lesson) => (
          <li key={lesson.title}>
            <LessonRow lesson={lesson} to={selectionUrl({ mode: "study", subject, grade, chapter, lesson })} info={info} />
          </li>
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

function LessonRow({ lesson, to, info }: { lesson: CurriculumLesson; to: string; info: ExerciseInfo }) {
  const exercises = openExercises(lesson, info.isOpen);
  if (exercises.length === 0) return <ComingRow lesson={lesson} />;
  const done = exercises.every((e) => info.isDone(e.slug, e.parts));
  return (
    <Link className="lesson-row ready" to={to}>
      {lesson.title}
      <span className={`lesson-row-state ${done ? "done" : ""}`}>{done ? "✓ făcut" : exerciseCount(exercises.length)}</span>
    </Link>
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
