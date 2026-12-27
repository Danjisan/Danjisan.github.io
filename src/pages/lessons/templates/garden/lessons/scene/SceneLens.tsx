import { useEffect, useState } from "react";
import { useBackToClose } from "../../../../../../hooks/useBackToClose";
import { LensGlass, type LensView } from "../../microscope/MicroscopeLens";
import { MAGNIFICATIONS, ZONE_LABEL, type Magnification, type MicroZone } from "../../microscope/slides";
import SceneIcon from "./SceneIcon";

/** Lentila în locul scenei: aceeași parte din două plante, jumătate-jumătate. */
export default function SceneLens({ zone, views, onClose, zoom = zone !== "root" }: {
  zone: MicroZone;
  views: LensView[];
  /** Dacă lentila se poate închide: săgeata de lângă cerc */
  onClose?: () => void;
  /** Rădăcina la ×400 arată doar cum se împart celulele, nu pământul din jur: acolo se mărește doar la cerere */
  zoom?: boolean;
}) {
  // La ×400 se vede ce e în celule. Floarea și rădăcina se înțeleg întregi, la ×100; stomatele și nodozitățile a două plante se compară la ×100, unde încap mai multe celule.
  const [mag, setMag] = useState<Magnification>(["stomata", "root", "flower"].includes(zone) || (zone === "nodule" && views.length > 1) ? 100 : 400);
  return (
    <>
      <div className="scene-lens">
        <LensGlass
          key={`${zone}:${mag}`}
          zone={zone}
          mag={mag}
          views={views}
          title={`${ZONE_LABEL[zone]}: ${views.map((v) => v.label).join(" și ")}`}
          showIds={false}
        />
        {onClose && (
          <button type="button" className="scene-lens-back" aria-label="Înapoi la plante" autoFocus onClick={onClose}>
            <SceneIcon name="back" />
          </button>
        )}
        {zoom && (
          <div className={`scene-mag${views[1] ? " is-raised" : ""}`} role="group" aria-label="Mărire">
            {MAGNIFICATIONS.map((m) => (
              <button key={m} type="button" aria-pressed={mag === m} onClick={() => setMag(m)}>
                ×{m}
              </button>
            ))}
          </div>
        )}
      </div>
      {views[1] && (
        <div className="scene-lens-row">
          <strong className="scene-lens-name">{views[0].label}</strong>
          <strong className="scene-lens-name">{views[1].label}</strong>
        </div>
      )}
    </>
  );
}

/** Cu lentila deschisă, Escape și Back o închid pe ea, nu lecția. */
export function LensCloser({ onClose }: { onClose: () => void }) {
  useBackToClose(true, onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return null;
}
