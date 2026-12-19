import { useEffect, useRef } from "react";
import type { ChapterDetails, RoadmapChapter } from "../data/roadmap";

interface RoadmapDetailsDialogProps {
  chapter: RoadmapChapter;
  details: ChapterDetails;
  onClose: () => void;
}

function DetailList({ title, items }: { title: string; items?: string[] }) {
  if (!items?.length) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

export default function RoadmapDetailsDialog({
  chapter,
  details,
  onClose,
}: RoadmapDetailsDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  // showModal aduce din browser: Escape, focus ținut în fereastră și fundal inert.
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="roadmap-dialog"
      aria-labelledby="roadmap-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // Conținutul acoperă tot dialogul, deci un click direct pe el e pe fundal.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="roadmap-dialog-body">
        <button
          type="button"
          className="roadmap-dialog-close"
          aria-label="Închide"
          onClick={onClose}
        >
          ✕
        </button>
        <p className="roadmap-dialog-level">
          {chapter.mark}
          {chapter.subtitle && ` · ${chapter.subtitle}`}
        </p>
        <h2 id="roadmap-dialog-title">{chapter.title}</h2>
        <section>
          <h3>Ce ne-am întrebat</h3>
          <p>{details.question}</p>
        </section>
        <DetailList title="Ce am făcut" items={details.did} />
        <DetailList title="Ce am aflat" items={details.learned} />
        <DetailList title="Ce mai avem de dovedit" items={details.toProve} />
        {details.links && (
          <section>
            <h3>Vezi și</h3>
            <ul>
              {details.links.map((link) => (
                <li key={link.url}>
                  <a href={link.url} target="_blank" rel="noopener noreferrer">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </dialog>
  );
}
