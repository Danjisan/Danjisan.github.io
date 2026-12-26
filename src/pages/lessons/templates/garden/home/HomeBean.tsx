import { useState } from "react";
import HomePlant from "./HomePlant";
import { loadHome, type SavedHome } from "./homeStorage";
import Planting from "./Planting";

/** Planta salvată sau, dacă nu e niciuna, plantatul. */
export default function HomeBean({ replant, onExit }: {
  /** Plantezi alt bob; planta salvată rămâne până îl pui în pământ */
  replant: boolean;
  onExit: () => void;
}) {
  const [saved, setSaved] = useState<SavedHome | null>(() => (replant ? null : loadHome()));
  /** A câta plantă urmează */
  const [generation, setGeneration] = useState(1);
  if (!saved) {
    return <Planting generation={generation} onExit={onExit} onPlant={(game) => setSaved({ game, hour: 0, reached: 0 })} />;
  }
  return (
    <HomePlant
      key={saved.game.seed}
      saved={saved}
      onExit={onExit}
      onReplant={(next) => {
        setGeneration(next);
        setSaved(null);
      }}
    />
  );
}
