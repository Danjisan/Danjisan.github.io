import { nextEmpty } from "./table";
import type { Measures } from "./useMeasures";

/** Culoarea bulei și a rândului de jos: bine, de verificat, sau o prezicere care nu a ieșit */
export type Tone = "good" | "bad" | "note";

/** Aceleași măsurători, dar în rândul de jos apar doar unele căsuțe. `flow` = și cele care se deschid pe rând, după bifă. */
export function pick(measures: Measures, keys: string[], flow = keys): Measures {
  const { columns, open, entries, row, edit } = measures;
  const shown = columns.filter(({ key }) => keys.includes(key));
  const written = entries[row.id];
  const all = columns.filter(({ key }) => flow.includes(key));
  const after = all.slice(all.findIndex(({ key }) => key === open) + 1);
  return { ...measures, columns: shown, accept: () => edit(written?.[open ?? ""] ? nextEmpty(after, written) : null) };
}
