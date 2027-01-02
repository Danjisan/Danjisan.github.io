import { lazy, Suspense, useEffect } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { CURRICULUM, GRADE_LABELS, type Grade } from "../content/curriculum";
import { EXERCISES } from "../content/exercises";
import { chapterIsReady, oldChapterUrl, readSelection, selectionUrl, withSubject, type Selection } from "../content/lessonSelection";
import { useAuth } from "../hooks/useAuth";
import "../styles/lessons-world.css";
import ChapterList from "./lessons/world/ChapterList";
import ChoiceRow from "./lessons/world/ChoiceRow";
import ExperienceLinks from "./lessons/world/ExperienceLinks";
import { readLastPlace, saveLastPlace } from "./lessons/world/lastPlace";
import LessonView from "./lessons/world/LessonView";
import ViewSwitch from "./lessons/world/ViewSwitch";
import WorldNote from "./lessons/world/WorldNote";
import { useExercises, type ExerciseInfo } from "./lessons/world/useExercises";

const LessonMap = lazy(() => import("./lessons/world/map/LessonMap"));

const ROMAN: Record<Grade, string> = { 5: "V", 6: "VI", 7: "VII", 8: "VIII" };

/** /lectii/capitol/… sunt adresele vechi; /lectii simplu te duce unde ai rămas. */
export default function LessonsWorldPage() {
  const oldChapter = useParams()["*"];
  const [params] = useSearchParams();
  if (oldChapter !== undefined) return <Navigate to={oldChapterUrl(oldChapter)} replace />;
  const last = params.size === 0 ? readLastPlace() : null;
  if (last) return <Navigate to={last.url} replace />;
  return <LessonsWorld selection={readSelection(params)} />;
}

function LessonsWorld({ selection }: { selection: Selection }) {
  const { user } = useAuth();
  const info = useExercises(user?.id);
  const { mode, subject, grade, chapter, lesson } = selection;
  const url = selectionUrl(selection);

  useEffect(() => {
    saveLastPlace(url, mode !== "sandbox");
  }, [url, mode]);

  if (mode === "map" || mode === "front") {
    return (
      <Suspense fallback={<section className="page"><p>Se desenează harta…</p></section>}>
        <LessonMap selection={selection} info={info} />
      </Suspense>
    );
  }
  if (mode === "study" && subject && grade && chapter && lesson) {
    return <LessonView selection={{ mode, subject, grade, chapter, lesson }} info={info} />;
  }
  return <Selector selection={selection} info={info} />;
}

function Selector({ selection, info }: { selection: Selection; info: ExerciseInfo }) {
  const { mode, subject, grade } = selection;
  const url = selectionUrl(selection);
  /** Din „Experimentez”, înapoi la capitolul la care erai */
  const studied = readSelection(new URLSearchParams(readLastPlace()?.study?.split("?")[1]));
  const studyUrl = mode === "study" ? url : selectionUrl({ ...studied, mode: "study", lesson: undefined });
  return (
    <section className="page lessons-page">
      <div className="world-head">
        <h1>Lumea Lecțiilor</h1>
        <ViewSwitch selection={selection} />
      </div>

      <div className="choices">
        <ChoiceRow
          label="Ce vrei să faci?"
          question
          choices={[
            { key: "study", label: "Studiez", to: studyUrl, active: mode === "study" },
            { key: "sandbox", label: "Experimentez", to: selectionUrl({ mode: "sandbox" }), active: mode === "sandbox" },
          ]}
        />
        {mode === "sandbox" ? (
          <ChoiceRow
            label="Materia"
            choices={[
              { key: "all", label: "Toate", to: selectionUrl({ mode: "sandbox" }), active: !subject },
              ...CURRICULUM.map((s) => ({
                key: s.id,
                label: s.title,
                to: selectionUrl({ mode: "sandbox", subject: s }),
                active: s === subject,
              })),
            ]}
          />
        ) : (
          <ChoiceRow
            label="Materia"
            choices={CURRICULUM.map((s) => ({
              key: s.id,
              label: s.title,
              to: s === subject ? url : selectionUrl(withSubject(selection, s)),
              active: s === subject,
            }))}
          />
        )}
        {mode === "study" && subject && (
          <ChoiceRow
            label="Clasa"
            choices={subject.grades.map((g) => ({
              key: String(g.grade),
              label: ROMAN[g.grade],
              name: GRADE_LABELS[g.grade],
              to: g === grade ? url : selectionUrl({ mode, subject, grade: g }),
              active: g === grade,
              ready: g.chapters.some((c) => chapterIsReady(c, info.isOpen)),
            }))}
          />
        )}
        {mode === "study" && subject && !grade && (
          <p className="choices-legend" aria-hidden="true">
            <span className="choice-dot" /> are deja exerciții
          </p>
        )}
      </div>

      {mode === "study" && subject && grade && <ChapterList selection={{ ...selection, subject, grade }} info={info} />}

      {mode === "sandbox" && (
        <ExperienceLinks
          exercises={EXERCISES.filter((e) => e.sandbox && info.isOpen(e.slug) && (!subject || e.subject === subject.id)).map(
            (e) => ({ ...e, completed: info.isDone(e.slug) }),
          )}
        />
      )}

      <WorldNote selection={selection} />
    </section>
  );
}
