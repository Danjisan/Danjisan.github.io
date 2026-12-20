import type { ReactNode } from "react";

/** Desenele din buline. Pe drum: caiet → schiță → LED aprins → laborator → masa cu piese. */
export type RoadmapArtId = "notebook" | "sketch" | "led" | "flask" | "real";

const ART: Record<RoadmapArtId, ReactNode> = {
  notebook: (
    <>
      <path d="M16 12h26a3 3 0 0 1 3 3v34a3 3 0 0 1-3 3H16z" />
      <path d="M12 20h7M12 28h7M12 36h7M12 44h7" />
      <path d="M26 22h12M26 30h12M26 38h7" />
      <path d="M54 18 41 43l-1 7 5-4 13-25z" />
    </>
  ),
  sketch: (
    <>
      <rect x="9" y="13" width="46" height="31" rx="3" />
      <path d="M26 52h12M32 44v8" />
      <path d="M32 18c5 4 5 11 3 16h-6c-2-5-2-12 3-16z" />
      <path d="m28 28-4 6h5M36 28l4 6h-5M32 34v5" />
      <path d="M15 20h2M16 19v2M47 23h2M48 22v2M16 36h2M17 35v2" />
    </>
  ),
  led: (
    <>
      <path
        className="roadmap-art-glow"
        d="M23 38V27a9 9 0 0 1 18 0v11z"
      />
      <path d="M20 38h24M28 38v16M36 38v12" />
      <path d="M32 7v5M14 14l4 4M50 14l-4 4M9 28h5M50 28h5" />
    </>
  ),
  flask: (
    <>
      <path d="M26 10h12M28 10v14L15 48a4 4 0 0 0 4 6h26a4 4 0 0 0 4-6L36 24V10" />
      <path className="roadmap-art-glow" d="m21 38-6 10a4 4 0 0 0 4 6h26a4 4 0 0 0 4-6l-6-10z" />
      <circle cx="28" cy="45" r="2" />
      <circle cx="36" cy="48" r="2" />
      <circle cx="34" cy="32" r="1.5" />
    </>
  ),
  real: (
    <>
      <rect x="7" y="16" width="25" height="18" rx="2" />
      <path d="M15 40h9M19.5 34v6" />
      <path d="M32 25h6c4 0 4 6 8 6" />
      <path className="roadmap-art-glow" d="M42 36v-8a5.5 5.5 0 0 1 11 0v8z" />
      <path d="M40 36h15M45 36v12M50 36v12" />
      <path d="M6 48h52M13 48v8M51 48v8" />
    </>
  ),
};

export function RoadmapArt({ id }: { id: RoadmapArtId }) {
  return (
    <svg className="roadmap-art" viewBox="0 0 64 64" aria-hidden="true">
      {ART[id]}
    </svg>
  );
}

/** Schița de la TRL 1: înveți în cerc, iar curiozitatea îl pornește. */
export function PrinciplesSketch() {
  return (
    <svg
      className="roadmap-sketch"
      viewBox="0 0 360 290"
      role="img"
      aria-label="Schiță: învățarea merge în cerc. Încerci, vezi ce se întâmplă, înțelegi de ce, apoi încerci din nou. În mijloc e curiozitatea."
    >
      {/* Încerci: balon cu lichid și bule */}
      <path className="roadmap-art-glow" d="m166 41-10 15a4 4 0 0 0 4 6h40a4 4 0 0 0 4-6l-10-15z" />
      <path d="M172 10h16M174 10v18l-18 28a4 4 0 0 0 4 6h40a4 4 0 0 0 4-6l-18-28V10" />
      <path d="M174 51h.1M186 54h.1M181 34h.1" strokeWidth="5" />
      <text x="180" y="83">Încerci</text>

      {/* Vezi ce se întâmplă: ochi */}
      <path d="M252 208c12-17 24-24 38-24s26 7 38 24c-12 17-24 24-38 24s-26-7-38-24z" />
      <circle className="roadmap-art-glow" cx="290" cy="208" r="11" />
      <path d="M290 208h.1" strokeWidth="7" />
      <text x="290" y="256">Vezi ce</text>
      <text x="290" y="277">se întâmplă</text>

      {/* Înțelegi de ce: bec */}
      <path
        className="roadmap-art-glow"
        d="M70 181a20 20 0 0 0-11 36c3 3 4 5 4 8h14c0-3 1-5 4-8a20 20 0 0 0-11-36z"
      />
      <path d="M63 231h14M66 237h8M70 168v5M41 180l4 3M99 180l-4 3M34 202h5M101 202h5" />
      <text x="70" y="263">Înțelegi de ce</text>

      {/* Curiozitatea, în mijloc */}
      <text className="roadmap-sketch-head roadmap-sketch-spark" x="180" y="163">
        ?
      </text>
      <text className="roadmap-sketch-head" x="180" y="186">
        Curiozitate
      </text>

      <path className="roadmap-sketch-arrow" d="M222 52c32 16 56 50 64 112M277 155l9 10 8-11" />
      <path className="roadmap-sketch-arrow" d="M232 222c-34 14-72 14-104 0M140 217l-13 5 8 11" />
      <path className="roadmap-sketch-arrow" d="M74 152c8-52 32-84 64-100M125 50l13 2-5 12" />
    </svg>
  );
}
