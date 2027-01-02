import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../hooks/useAuth";
import { LESSONS_WORLD_URL, findExercise } from "../../content/exercises";
import "../../styles/lesson-notes.css";
import NotesButton from "./notes/NotesButton";
import { NotesLessonContext } from "./notes/useLessonNotes";
import { exerciseExitUrl } from "./world/lastPlace";
import BacteriaViewerTemplate from "./templates/BacteriaViewerTemplate";
import CircuitElectricTemplate from "./templates/CircuitElectricTemplate";
import PlantTamagotchiTemplate from "./templates/PlantTamagotchiTemplate";
import ChemistrySimTemplate from "./templates/ChemistrySimTemplate";
import SpringLabTemplate from "./templates/SpringLabTemplate";
import DensityLabTemplate from "./templates/DensityLabTemplate";
import WeightLabTemplate from "./templates/WeightLabTemplate";
import DynamoLabTemplate from "./templates/DynamoLabTemplate";
import ArriveLabTemplate from "./templates/ArriveLabTemplate";
import FrictionLabTemplate from "./templates/FrictionLabTemplate";

interface Lesson {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string | null;
  template_type: string;
  metadata: Record<string, unknown>;
  min_xp_required: number;
  prerequisite_lesson_id: string | null;
}

export default function LessonPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [markingDone, setMarkingDone] = useState(false);

  useEffect(() => {
    if (slug) fetchLesson(slug);
  }, [slug]);

  useEffect(() => {
    if (user && lesson) fetchCompletion();
  }, [user, lesson]);

  async function fetchLesson(s: string) {
    const { data } = await supabase
      .from("lessons")
      .select("id, slug, title, description, category, template_type, metadata, min_xp_required, prerequisite_lesson_id")
      .eq("slug", s)
      .eq("is_published", true)
      .single();
    // Doar titlul: descrierea din Supabase apare în „Grădina mea”, care are și alte plante
    setLesson(data ? { ...data, title: findExercise(data.slug)?.title ?? data.title } : null);
    setLoading(false);
  }

  async function fetchCompletion() {
    if (!lesson || !user) return;
    const { data } = await supabase
      .from("lesson_completions")
      .select("id")
      .eq("user_id", user.id)
      .eq("lesson_id", lesson.id)
      .maybeSingle();
    setCompleted(!!data);
  }

  async function toggleComplete() {
    if (!lesson || !user) return;
    setMarkingDone(true);
    if (completed) {
      await supabase
        .from("lesson_completions")
        .delete()
        .eq("user_id", user.id)
        .eq("lesson_id", lesson.id);
      setCompleted(false);
    } else {
      await supabase
        .from("lesson_completions")
        .insert({ user_id: user.id, lesson_id: lesson.id });
      setCompleted(true);
    }
    setMarkingDone(false);
  }

  if (loading) return <section className="page"><p>Se încarcă…</p></section>;
  if (!lesson) return (
    <section className="page">
      <p>Lecția nu a fost găsită. <button className="btn-secondary" onClick={() => navigate(LESSONS_WORLD_URL)}>Înapoi</button></p>
    </section>
  );

  // Lecțiile cu capitol (mini-lecții) se finalizează singure, pe server, când termini toate mini-lecțiile.
  const autoCompleted = typeof lesson.metadata?.chapter === "string";

  const templateProps = {
    lesson,
    userId: user?.id ?? null,
    completed,
    onToggleComplete: toggleComplete,
    markingDone,
    onProgressChange: () => {
      void refreshProfile();
      void fetchCompletion();
    },
  };

  return (
    <section className="page lesson-page">
      <div className="lesson-page-nav">
        <button className="btn-back" onClick={() => navigate(exerciseExitUrl(lesson.slug))}>
          ← Înapoi
        </button>
        <div className="lesson-page-completion">
          {user && autoCompleted && completed && (
            <span className="btn-complete done" role="status">
              ✓ Completată
            </span>
          )}
          {user && !autoCompleted && (
            <button
              className={`btn-complete ${completed ? "done" : ""}`}
              onClick={toggleComplete}
              disabled={markingDone}
            >
              {completed ? "✓ Completată" : "Marchează finalizat"}
            </button>
          )}
          {/* Pentru experiențele care nu se deschid pe tot ecranul; celelalte au butonul lor */}
          <NotesLessonContext value={{ id: lesson.slug, title: lesson.title }}>
            <NotesButton className="lesson-page-notes" stepIndex={0} stepCount={0} />
          </NotesLessonContext>
        </div>
      </div>

      <h1 className="lesson-page-title">{lesson.title}</h1>
      {lesson.category && <span className="lesson-cat-tag">{lesson.category}</span>}

      <div className="lesson-template-wrap">
        {lesson.template_type === "bacteria_viewer" && <BacteriaViewerTemplate {...templateProps} />}
        {lesson.template_type === "circuit_electric" && <CircuitElectricTemplate {...templateProps} />}
        {lesson.template_type === "plant_tamagotchi" && <PlantTamagotchiTemplate {...templateProps} />}
        {lesson.template_type === "chemistry_sim" && <ChemistrySimTemplate {...templateProps} />}
        {lesson.template_type === "spring_lab" && <SpringLabTemplate {...templateProps} />}
        {lesson.template_type === "density_lab" && <DensityLabTemplate {...templateProps} />}
        {lesson.template_type === "weight_lab" && <WeightLabTemplate {...templateProps} />}
        {lesson.template_type === "dynamo_lab" && <DynamoLabTemplate {...templateProps} />}
        {lesson.template_type === "friction_lab" && <FrictionLabTemplate {...templateProps} />}
        {lesson.template_type === "arrive_lab" && <ArriveLabTemplate {...templateProps} />}
        {!["bacteria_viewer","circuit_electric","plant_tamagotchi","chemistry_sim","spring_lab","density_lab","weight_lab","dynamo_lab","friction_lab","arrive_lab"].includes(lesson.template_type) && (
          <p>Template necunoscut: <code>{lesson.template_type}</code></p>
        )}
      </div>
    </section>
  );
}
