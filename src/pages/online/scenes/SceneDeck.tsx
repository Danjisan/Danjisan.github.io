import { createContext, use, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import QuizScene from "./QuizScene";
import { parseScene } from "./sceneUrl";

/**
 * Scenele meciului: cea de acum și cea care urmează. Fiecare are cutia ei, care stă ascunsă până îi vine rândul
 * (așa 3D-ul e gata când pornește cronometrul), apoi se mută în pagină cu tot cu desen, fără să pornească din nou.
 */

interface Deck {
  /** Pune cutia scenei în locul ei din pagină; întoarce cum o iei înapoi */
  show: (key: string, slot: HTMLElement) => () => void;
}
const DeckContext = createContext<Deck | null>(null);

export interface DeckScene {
  src: string;
  alt: string;
}

export default function SceneDeck({ scenes, children }: { scenes: DeckScene[]; children: ReactNode }) {
  const parking = useRef<HTMLDivElement>(null);
  const [boxes] = useState(() => new Map<string, HTMLDivElement>());
  const boxOf = (key: string) => {
    let box = boxes.get(key);
    if (!box) {
      box = document.createElement("div");
      box.className = "quiz-scene";
      box.inert = true;
      boxes.set(key, box);
    }
    return box;
  };
  const [deck] = useState<Deck>(() => ({
    show: (key, slot) => {
      const box = boxOf(key);
      slot.append(box);
      return () => parking.current?.append(box);
    },
  }));

  // Aceeași scenă poate veni de două ori: înainte și după răspuns. Prima din listă e cea de acum.
  const wanted = new Map<string, { scene: NonNullable<ReturnType<typeof parseScene>>; alt: string }>();
  for (const { src, alt } of scenes) {
    const scene = parseScene(src);
    if (scene && !wanted.has(scene.key)) wanted.set(scene.key, { scene, alt });
  }
  const keys = [...wanted.keys()].join("\n");
  useLayoutEffect(() => {
    const live = new Set(keys.split("\n"));
    for (const [key, box] of boxes) {
      if (!live.has(key)) {
        box.remove();
        boxes.delete(key);
      } else if (!box.isConnected) parking.current?.append(box);
    }
  }, [keys, boxes]);

  return (
    <DeckContext value={deck}>
      {children}
      <div ref={parking} className="quiz-scene-parking" aria-hidden="true" />
      {[...wanted].map(([key, { scene, alt }]) => createPortal(<QuizScene name={scene.name} params={scene.params} after={scene.after} alt={alt} />, boxOf(key), key))}
    </DeckContext>
  );
}

/** Locul scenei în pagină */
export function SceneSlot({ src, alt }: DeckScene) {
  const deck = use(DeckContext);
  const slot = useRef<HTMLDivElement>(null);
  const key = parseScene(src)?.key;
  useLayoutEffect(() => (deck && key && slot.current ? deck.show(key, slot.current) : undefined), [deck, key]);
  return <div ref={slot} className="game-picture" role="img" aria-label={alt} />;
}
