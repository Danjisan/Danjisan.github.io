import { useState } from "react";
import type { ChapterStatus, RoadmapChapter } from "../data/roadmap";
import { RoadmapArt } from "./RoadmapArt";
import RoadmapDetailsDialog from "./RoadmapDetailsDialog";

// Sistem de coordonate al SVG-ului. Rândurile au înălțimi egale (grid-auto-rows: 1fr),
// deci drumul trece prin mijlocul fiecărui capitol, oricât de lung e textul.
const VIEW_W = 100;
const ROW_H = 30;

const STATUS_LABEL: Record<ChapterStatus, string> = {
  documenting: "Îl documentăm acum",
  current: "Suntem aici",
  planned: "Urmează",
};

interface RoadmapStoryProps {
  chapters: RoadmapChapter[];
}

export default function RoadmapStory({ chapters }: RoadmapStoryProps) {
  const [open, setOpen] = useState<RoadmapChapter | null>(null);

  // Capitolele alternează stânga/dreapta → drumul șerpuiește (pe mobil e o linie dreaptă, din CSS).
  const points = chapters.map((_, i) => ({
    x: i % 2 === 0 ? 22 : 78,
    y: ROW_H / 2 + i * ROW_H,
  }));

  const pathD = points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const midY = (prev.y + p.y) / 2;
      return `C ${prev.x} ${midY}, ${p.x} ${midY}, ${p.x} ${p.y}`;
    })
    .join(" ");

  return (
    <div className="roadmap-track">
      <svg
        className="roadmap-svg"
        viewBox={`0 0 ${VIEW_W} ${chapters.length * ROW_H}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d={pathD}
          className="roadmap-line"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <ol className="roadmap-chapters">
        {chapters.map((chapter) => {
          const mark = <RoadmapArt id={chapter.art} />;
          return (
            <li
              key={chapter.id}
              className={`roadmap-chapter status-${chapter.status}`}
              aria-current={chapter.status === "current" ? "step" : undefined}
            >
              {chapter.details ? (
                <button
                  type="button"
                  className="roadmap-mark"
                  aria-label={`${chapter.title}: detalii`}
                  onClick={() => setOpen(chapter)}
                >
                  {mark}
                </button>
              ) : (
                <div className="roadmap-mark">{mark}</div>
              )}
              <div className="roadmap-text">
                <span className="roadmap-status">
                  {STATUS_LABEL[chapter.status]}
                </span>
                <h2>{chapter.title}</h2>
                <p className="roadmap-subtitle">
                  {chapter.level && <strong>{chapter.level}</strong>}
                  {chapter.level && chapter.subtitle && " · "}
                  {chapter.subtitle}
                </p>
                <p>{chapter.summary}</p>
                {chapter.details && (
                  <button
                    type="button"
                    className="roadmap-more"
                    onClick={() => setOpen(chapter)}
                  >
                    Vezi ce am făcut
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {open?.details && (
        <RoadmapDetailsDialog
          chapter={open}
          details={open.details}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
