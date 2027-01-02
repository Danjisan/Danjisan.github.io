import { useEffect, useMemo, useState } from "react";
import { findExercise } from "../../../content/exercises";
import { supabase } from "../../../lib/supabase";
import { guestItems } from "../templates/circuit/hooks/useChapterProgress";

export interface ExerciseInfo {
  /** Publicat. Cât se încarcă (sau fără net), le arătăm pe toate. */
  isOpen: (slug: string) => boolean;
  /** Terminat; cu `parts`, doar mini-lecțiile acelea */
  isDone: (slug: string, parts?: string[]) => boolean;
  /** 1 = ușor, 2 = mediu, 3 = greu */
  difficultyOf: (slug: string) => number | undefined;
}

const NONE: ReadonlySet<string> = new Set();

export function useExercises(userId: string | undefined): ExerciseInfo {
  const [published, setPublished] = useState<Map<string, { id: string; difficulty: number }> | null>(null);
  const [completed, setCompleted] = useState(NONE);
  /** Mini-lecțiile făcute în cont; fără cont se citesc de pe dispozitiv */
  const [items, setItems] = useState(NONE);

  useEffect(() => {
    void supabase
      .from("lessons")
      .select("id, slug, difficulty")
      .eq("is_published", true)
      .then(({ data }) => data && setPublished(new Map(data.map((l) => [l.slug, l]))));
  }, []);

  useEffect(() => {
    setCompleted(NONE);
    setItems(NONE);
    if (!userId) return;
    let current = true;
    void supabase
      .from("lesson_completions")
      .select("lesson_id")
      .then(({ data }) => current && setCompleted(new Set((data ?? []).map((r) => r.lesson_id as string))));
    void supabase
      .from("lesson_item_progress")
      .select("item_id")
      .then(({ data }) => current && setItems(new Set((data ?? []).map((r) => r.item_id as string))));
    return () => {
      current = false;
    };
  }, [userId]);

  return useMemo(() => ({
    isOpen: (slug) => !published || published.has(slug) || findExercise(slug)?.builtIn === true,
    isDone: (slug, parts) => {
      const id = published?.get(slug)?.id;
      if (!id) return false;
      const done = userId ? items : guestItems(id);
      return completed.has(id) || (parts !== undefined && parts.every((p) => done.has(p)));
    },
    difficultyOf: (slug) => published?.get(slug)?.difficulty,
  }), [published, completed, items, userId]);
}
