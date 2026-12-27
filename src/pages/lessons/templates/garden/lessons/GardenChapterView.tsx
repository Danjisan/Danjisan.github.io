import { Suspense, lazy, useMemo, useState } from "react";
import { XP_BY_DIFFICULTY } from "../../../../../content/circuits/chapters/types";
import type { GardenChapter } from "../../../../../content/garden/chapters/types";
import { useChapterProgress } from "../../circuit/hooks/useChapterProgress";
import { lessonStatuses, STATUS_WORD } from "../../circuit/lessonStatus";
import { loadHome } from "../home/homeStorage";
import { NotesLessonContext } from "../../../notes/useLessonNotes";
import GardenLessonPlayer from "./GardenLessonPlayer";

// Animația vine separat: cine nu o deschide nu o descarcă
const FasoleIntro = lazy(() => import("../intro/FasoleIntro"));

const INTRO_NOTES = { id: "fasole-intro", title: "De la un bob la o grădină", film: true };

interface GardenChapterViewProps {
  chapter: GardenChapter;
  /** Lecția din baza de date sub care se salvează progresul */
  lessonId: string;
  userId: string | null;
  onProgressChange?: () => void;
  /** Duce la plantatul din „Grădina mea” */
  onPlant: () => void;
}

/** Harta capitolului din grădină: aceeași logică și același aspect ca la circuite. */
export default function GardenChapterView({ chapter, lessonId, userId, onProgressChange, onPlant }: GardenChapterViewProps) {
  const { done, loading, markDone } = useChapterProgress(lessonId, userId, onProgressChange);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  // Cine are deja o plantă acasă a trecut prin intro
  const [planted] = useState(() => loadHome() !== null);
  const [intro, setIntro] = useState<"unseen" | "open" | "seen">(planted ? "seen" : "unseen");

  const statuses = useMemo(() => lessonStatuses(chapter.lessons.map((l) => l.id), done), [chapter.lessons, done]);

  const totalXp = chapter.lessons.reduce((s, l) => s + XP_BY_DIFFICULTY[l.difficulty], 0);
  const earnedXp = chapter.lessons.reduce((s, l) => s + (done.has(l.id) ? XP_BY_DIFFICULTY[l.difficulty] : 0), 0);
  /** Lecția de făcut acum; după ce le-a terminat pe toate, prima */
  const nextIndex = Math.max(0, chapter.lessons.findIndex((l) => !done.has(l.id)));
  const beginner = !loading && done.size === 0 && !planted;
  // Cine abia începe vede întâi intro-ul, o singură dată
  const openLesson = (i: number) => (beginner && intro === "unseen" ? setIntro("open") : setOpenIndex(i));
  const open = openIndex !== null ? chapter.lessons[openIndex] : null;

  return (
    <div className="circuit-chapter">
      <header className="circuit-chapter-head">
        <div>
          <h2 className="circuit-chapter-title">{chapter.title}</h2>
          <p className="circuit-chapter-intro">{chapter.intro}</p>
          <button type="button" className="bean-lab-chip garden-intro-open" onClick={() => setIntro("open")}>
            ▶ De la un bob la o grădină
          </button>
        </div>
        <div className="circuit-chapter-xp" aria-label={`${earnedXp} din ${totalXp} XP`}>
          <span>
            <span className="circuit-chapter-xp-num">{earnedXp}</span> / {totalXp} XP
          </span>
          <span className="circuit-chapter-xp-bar" aria-hidden="true">
            <span style={{ width: `${(earnedXp / totalXp) * 100}%` }} />
          </span>
        </div>
      </header>

      <ol className="circuit-chapter-list" aria-busy={loading}>
        {chapter.lessons.map((l, i) => {
          const status = statuses[i];
          return (
            <li key={l.id}>
              <button
                type="button"
                className={`circuit-chapter-item circuit-chapter-item--${status}`}
                disabled={status === "locked"}
                onClick={() => openLesson(i)}
                aria-label={`${i + 1}. ${l.title}, ${XP_BY_DIFFICULTY[l.difficulty]} XP, ${STATUS_WORD[status]}`}
              >
                <span className="circuit-chapter-item-dot" aria-hidden="true">
                  {status === "done" ? "✓" : status === "locked" ? "🔒" : i + 1}
                </span>
                <span className="circuit-chapter-item-text">
                  <span className="circuit-chapter-item-title">{l.title}</span>
                  <span className="circuit-chapter-item-meta">
                    {"●".repeat(l.difficulty)}
                    {"○".repeat(3 - l.difficulty)} · {l.steps.length} pași
                  </span>
                </span>
                <span className="circuit-chapter-item-xp">{XP_BY_DIFFICULTY[l.difficulty]} XP</span>
                {(status === "next" || status === "open") && <span className="circuit-chapter-item-go">Începe →</span>}
                {status === "done" && <span className="circuit-chapter-item-again">Reia</span>}
              </button>
            </li>
          );
        })}
      </ol>

      {!userId && (
        <p className="circuit-chapter-guest">
          Fără cont, progresul se păstrează doar pe acest dispozitiv și nu primești XP. Când te loghezi, ce ai terminat se adaugă în cont.
        </p>
      )}

      {intro === "open" && (
        <Suspense fallback={null}>
          <NotesLessonContext value={INTRO_NOTES}>
            <FasoleIntro
              onExit={() => setIntro("seen")}
              onPlant={onPlant}
              planted={planted}
              learning={done.size > 0}
              onStart={() => {
                setIntro("seen");
                setOpenIndex(nextIndex);
              }}
            />
          </NotesLessonContext>
        </Suspense>
      )}

      {open && openIndex !== null && (
        <NotesLessonContext value={open}>
          <GardenLessonPlayer
            key={open.id}
            lesson={open}
            alreadyDone={done.has(open.id)}
            onFinish={() => void markDone(open.id)}
            onExit={() => setOpenIndex(null)}
            onNext={openIndex + 1 < chapter.lessons.length ? () => setOpenIndex(openIndex + 1) : undefined}
          />
        </NotesLessonContext>
      )}
    </div>
  );
}
