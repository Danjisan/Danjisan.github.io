import { useEffect, useRef, type ReactNode } from "react";
import type { ChapterDetails, RoadmapChapter } from "../data/roadmap";
import { useBackToClose } from "../hooks/useBackToClose";
import { PrinciplesSketch } from "./RoadmapArt";

interface RoadmapDetailsDialogProps {
  chapter: RoadmapChapter;
  details: ChapterDetails;
  onClose: () => void;
}

function DetailList({
  title,
  items,
  children,
}: {
  title: string;
  items?: string[];
  /** Un desen între titlu și listă */
  children?: ReactNode;
}) {
  if (!items?.length) return null;
  return (
    <section>
      <h3>{title}</h3>
      {children}
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function LinkList({
  title,
  links,
  className,
}: {
  title: string;
  links?: ChapterDetails["links"];
  className?: string;
}) {
  if (!links?.length) return null;
  return (
    <section className={className}>
      <h3>{title}</h3>
      <ul>
        {links.map((link) => (
          <li key={link.url}>
            <a href={link.url} target="_blank" rel="noopener noreferrer">
              {link.label}
            </a>
          </li>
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
  useBackToClose(true, onClose);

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
          {[chapter.level, chapter.subtitle].filter(Boolean).join(" · ")}
        </p>
        <h2 id="roadmap-dialog-title">{chapter.title}</h2>
        <section>
          <h3>Ce ne-am întrebat</h3>
          <p>{details.question}</p>
        </section>
        {details.images && (
          <div
            className={`roadmap-shots${details.images.length > 1 ? " many" : ""}`}
          >
            {details.images.map((image) => (
              <figure key={image.src}>
                <img src={image.src} alt={image.alt} />
                <figcaption>{image.caption}</figcaption>
              </figure>
            ))}
          </div>
        )}
        <DetailList title="Ce am observat" items={details.principles}>
          {details.principlesSketch && <PrinciplesSketch />}
        </DetailList>
        <DetailList title="Ce am făcut" items={details.did} />
        <DetailList title="Ce am aflat" items={details.learned} />
        <DetailList title="Ce mai avem de dovedit" items={details.toProve} />
        <LinkList title="Vezi și" links={details.links} />
        <LinkList
          title="Surse"
          links={details.sources}
          className="roadmap-sources"
        />
      </div>
    </dialog>
  );
}
