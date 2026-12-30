/** O noțiune scrisă chiar pe desen, lângă ce înseamnă ea */
export default function Pill({ x, y, width = 60, text, dark = false }: { x: number; y: number; width?: number; text: string; dark?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-width / 2} y="-11" width={width} height="22" rx="11" className={`bench-pill${dark ? " is-dark-pill" : ""}`} />
      <text dy="0.35em" className="bench-pill-text">{text}</text>
    </g>
  );
}
