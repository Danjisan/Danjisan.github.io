import { ro } from "./stage";

/** Gradațiile care se văd în lupă, cu distanța față de valoarea din mijloc */
export function lensMarks({ value, max, minor, perLabel, gap, reach }: { value: number; max: number; minor: number; perLabel: number; gap: number; reach: number }) {
  const middle = value / minor;
  const first = Math.max(0, Math.ceil(middle - reach / gap));
  const last = Math.min(Math.round(max / minor), Math.floor(middle + reach / gap));
  const step = perLabel * minor;
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => {
    const index = first + i;
    return { index, offset: (index - middle) * gap, label: index % perLabel === 0 ? ro(index * minor, Number.isInteger(step) ? 0 : 1) : null };
  });
}
