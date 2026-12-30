import { MASSES, sizeOf, type LoadId } from "./springModel";

/** O masă marcată, cu tija care o leagă de cea de deasupra, sau pachetul, cu ce scrie pe el. */
export default function MassDrawing({ id, parcel }: { id: LoadId; parcel: string }) {
  if (id === "parcel") {
    const { width, height } = sizeOf(id);
    return (
      <svg width={width} height={height} aria-hidden="true" overflow="visible">
        <path d={`M${width / 2 - 14} 1L${width / 2} -7L${width / 2 + 14} 1`} className="mech-hook" />
        <rect x="0.75" y="0.75" width={width - 1.5} height={height - 1.5} rx="4" className="mech-parcel" />
        <path d={`M${width / 2} 1v7M${width / 2} ${height - 7}v6`} className="mech-parcel-tape" />
        <text x={width / 2} y={height / 2} dy="0.35em" textAnchor="middle" fontSize={parcel.length > 1 ? 15 : 22} className="mech-mass-number">{parcel}</text>
      </svg>
    );
  }
  const { grams, width, height } = MASSES[id];
  return (
    <svg width={width} height={height} aria-hidden="true" overflow="visible">
      <path d={`M${width / 2} -5V2`} className="mech-hook" />
      <rect x="0.75" y="0.75" width={width - 1.5} height={height - 1.5} rx="4" className="mech-brass" />
      <rect x="4" y="2.5" width={width - 8} height="2.5" rx="1.25" className="mech-brass-light" />
      <text x={width / 2} y={height / 2 + 1.5} dy="0.35em" textAnchor="middle" fontSize={height < 20 ? 12 : 14} className="mech-mass-number">
        {grams}
      </text>
    </svg>
  );
}
