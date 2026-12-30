import type { Bench } from "./benchLayout";

const COILS = 11;
const COIL_WIDTH = 17;
/** Bucata dreaptă de sârmă de la fiecare capăt al spirelor */
const WIRE = 4;

/** Sârma, de la braț până la cârlig, când acul e la `needleY` */
function wirePath(x: number, topY: number, needleY: number): string {
  const step = (needleY - topY - 2 * WIRE) / COILS;
  const coils = Array.from({ length: COILS }, (_, i) => {
    const y = topY + WIRE + step * i;
    return `L${x + COIL_WIDTH} ${(y + step / 4).toFixed(1)}L${x - COIL_WIDTH} ${(y + (step * 3) / 4).toFixed(1)}`;
  });
  return `M${x} ${topY - 10}V${topY + WIRE}${coils.join("")}L${x} ${needleY - WIRE}V${needleY + 8}`;
}

/** Masa de lucru, stativul, resortul și cârligul lui. */
export default function StandDrawing({ bench, needleY, loaded, target }: {
  bench: Bench;
  needleY: number;
  loaded: boolean;
  /** Arată unde se agață masa din mână */
  target: boolean;
}) {
  const { rodX, top, tableY } = bench;
  const wire = wirePath(top.x, top.y, needleY);
  return (
    <>
      <rect y={tableY} width="100%" height="100%" className="mech-table" />
      <rect y={tableY} width="100%" height="5" className="mech-table-edge" />
      <rect x={rodX - 22} y={tableY + 6} width="118" height="11" rx="4" className="mech-iron-dark" />
      <rect x={rodX - 5} y={top.y - 28} width="10" height={tableY + 10 - top.y + 28} rx="4" className="mech-iron" />
      <rect x={rodX - 3} y={top.y - 26} width="3" height={tableY + 6 - top.y + 26} className="mech-iron-light" />
      <rect x={rodX - 11} y={top.y - 24} width="22" height="18" rx="4" className="mech-iron-dark" />
      <rect x={rodX} y={top.y - 19} width={top.x - rodX + 10} height="8" rx="4" className="mech-iron-dark" />
      <path d={wire} className="mech-wire-edge" />
      <path d={wire} className="mech-wire" />
      {target && <circle cx={top.x} cy={needleY + 18} r="24" className="mech-hook-target" />}
      {loaded
        ? <path d={`M${top.x} ${needleY + 8}v12`} className="mech-hook" />
        : <path d={`M${top.x} ${needleY + 8}v8a6 6 0 1 0 6 6`} className="mech-hook" />}
    </>
  );
}
