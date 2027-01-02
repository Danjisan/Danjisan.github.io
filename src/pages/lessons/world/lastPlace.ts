import { findExercise, LESSONS_WORLD_URL } from "../../../content/exercises";
import { lessonOf, readSelection, selectionUrl } from "../../../content/lessonSelection";

const KEY = "colabme:lumea-lectiilor";

interface LastPlace {
  /** Ultima adresă din Lumea Lecțiilor */
  url: string;
  /** Ultima alegere de la „Studiez”, păstrată și cât stai la „Experimentez” */
  study?: string;
}

/** Unde ai rămas, pe dispozitivul ăsta. Fără stocare (fereastră privată) începi de la capăt. */
export function readLastPlace(): LastPlace | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<LastPlace> | null;
    const ok = (v: unknown): v is string => typeof v === "string" && v.startsWith("/lectii?");
    return saved && ok(saved.url) ? { url: saved.url, study: ok(saved.study) ? saved.study : undefined } : null;
  } catch {
    return null;
  }
}

export function saveLastPlace(url: string, isStudy: boolean) {
  try {
    const place: LastPlace = { url, study: isStudy ? url : readLastPlace()?.study };
    localStorage.setItem(KEY, JSON.stringify(place));
  } catch {
    // Merge și fără: doar nu ține minte
  }
}

/** Unde te întorci dintr-un exercițiu: de unde ai venit sau, dintr-un link direct, la lecția lui. */
export function exerciseExitUrl(slug: string): string {
  const last = readLastPlace();
  if (last) {
    const { mode, lesson } = readSelection(new URLSearchParams(last.url.split("?")[1]));
    const fromHere = mode === "sandbox" ? findExercise(slug)?.sandbox : lesson?.exercises?.some((e) => e.slug === slug);
    if (fromHere) return last.url;
  }
  const home = lessonOf(slug);
  return home ? selectionUrl(home) : LESSONS_WORLD_URL;
}
