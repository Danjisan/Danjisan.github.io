import { useMemo, useState } from "react";
import { XP_BY_DIFFICULTY, type Chapter } from "../../../../../content/circuits/chapters/types";
import { useChapterProgress } from "../hooks/useChapterProgress";
import { lessonStatuses, STATUS_WORD } from "../lessonStatus";
import { parseCircuitMetadata } from "../parseMetadata";
import type { TemplateProps } from "../../types";
import LessonPlayer from "../../circuit3d/LessonPlayer";
import { stepCount } from "../../circuit3d/lessonSteps";
import { NotesLessonContext } from "../../../notes/useLessonNotes";

interface CircuitChapterProps extends TemplateProps {
  chapter: Chapter;
}

/**
 * Harta unui capitol: mini-lecțiile în ordine, cu XP. Cele terminate se pot redeschide oricând;
 * dacă restul așteaptă sau sunt deschise hotărăște `lessonStatus.ts`.
 */
export default function CircuitChapter({ chapter, lesson, userId, onProgressChange }: CircuitChapterProps) {
  // Valorile electrice vin din lecție (dacă le are), altfel cele implicite.
  const metadata = useMemo(() => parseCircuitMetadata(lesson.metadata), [lesson.metadata]);
  const { done, loading, markDone } = useChapterProgress(lesson.id, userId, onProgressChange);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const statuses = useMemo(() => lessonStatuses(chapter.lessons.map((l) => l.id), done), [chapter.lessons, done]);

  const totalXp = chapter.lessons.reduce((s, l) => s + XP_BY_DIFFICULTY[l.difficulty], 0);
  const earnedXp = chapter.lessons.reduce((s, l) => s + (done.has(l.id) ? XP_BY_DIFFICULTY[l.difficulty] : 0), 0);
  const nextIndex = statuses.indexOf("next");

  const open = openIndex !== null ? chapter.lessons[openIndex] : null;

  return (
    <div className="template-circuit circuit-chapter">
      <header className="circuit-chapter-head">
        <div>
          {/* Titlul capitolului apare doar dacă diferă de titlul paginii */}
          {chapter.title !== lesson.title && <h2 className="circuit-chapter-title">{chapter.title}</h2>}
          <p className="circuit-chapter-intro">{chapter.intro}</p>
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
                onClick={() => setOpenIndex(i)}
                aria-label={`${i + 1}. ${l.title}, ${XP_BY_DIFFICULTY[l.difficulty]} XP, ${STATUS_WORD[status]}`}
              >
                <span className="circuit-chapter-item-dot" aria-hidden="true">
                  {status === "done" ? "✓" : status === "locked" ? "🔒" : i + 1}
                </span>
                <span className="circuit-chapter-item-text">
                  <span className="circuit-chapter-item-title">{l.title}</span>
                  <span className="circuit-chapter-item-meta">
                    {"●".repeat(l.difficulty)}
                    {"○".repeat(3 - l.difficulty)} · {stepCount(l)} pași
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

      {nextIndex === -1 && (
        <p className="circuit-chapter-done">
          🎉 Ai terminat capitolul! Piesele lui te așteaptă în atelier (vine curând). Poți relua oricând orice mini-lecție.
        </p>
      )}

      {!userId && (
        <p className="circuit-chapter-guest">
          Fără cont, progresul se păstrează doar pe acest dispozitiv și nu primești XP. Când te loghezi, ce ai terminat se adaugă în cont.
        </p>
      )}

      {open && openIndex !== null && (
        <NotesLessonContext value={open}>
          <LessonPlayer
            key={open.id}
            lesson={open}
            number={openIndex + 1}
            metadata={metadata}
            alreadyDone={done.has(open.id)}
            onFinish={() => void markDone(open.id)}
            onExit={() => setOpenIndex(null)}
            onNext={
              openIndex + 1 < chapter.lessons.length
                ? () => setOpenIndex(openIndex + 1)
                : undefined
            }
          />
        </NotesLessonContext>
      )}
    </div>
  );
}
