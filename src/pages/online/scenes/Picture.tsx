import type { QuizImage } from "../../../lib/live/protocol";
import { SceneSlot } from "./SceneDeck";
import { parseScene } from "./sceneUrl";

/** O scenă desenată pe loc sau o poză; amândouă au 8:5, deci locul lor e păstrat și până apar. */
export default function Picture({ image }: { image: QuizImage }) {
  if (parseScene(image.src)) return <SceneSlot {...image} />;
  return <img className="game-picture" src={image.src} alt={image.alt} width={960} height={600} />;
}
