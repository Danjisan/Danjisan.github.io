import { useState } from "react";
import { isFull, nextEmpty, typed, type Column, type Entries, type Key, type Row } from "./table";

/** Ce a scris elevul până acum și la ce rând lucrează. Se pierde când închide lecția. */
export function useMeasures(columns: Column[], rows: Row[]) {
  const [entries, setEntries] = useState<Entries>({});
  const [rowId, setRowId] = useState(rows[0].id);
  /** Căsuța în care scrie; `null` = tastele sunt închise */
  const [open, setOpen] = useState<string | null>(null);
  const [conclusion, setConclusion] = useState("");
  const row = rows.find(({ id }) => id === rowId)!;
  const after = columns.slice(columns.findIndex(({ key }) => key === open) + 1);
  return {
    columns,
    rows,
    entries,
    row,
    open,
    conclusion,
    conclude: setConclusion,
    full: isFull(columns, rows, entries),
    /** Laboratorul trece singur la rândul lucrului de pe masă */
    work: (id: string) => {
      setRowId(id);
      setOpen(null);
    },
    edit: setOpen,
    press: (key: Key) => {
      if (open) setEntries((all) => ({ ...all, [rowId]: { ...all[rowId], [open]: typed(all[rowId]?.[open] ?? "", key) } }));
    },
    /** O observație aleasă; trece singur la următoarea căsuță goală */
    choose: (text: string) => {
      if (!open) return;
      setEntries((all) => ({ ...all, [rowId]: { ...all[rowId], [open]: text } }));
      setOpen(nextEmpty(after, entries[rowId]));
    },
    /** Bifa: la următoarea căsuță goală de după cea de acum, altfel gata */
    accept: () => setOpen(entries[rowId]?.[open ?? ""] ? nextEmpty(after, entries[rowId]) : null),
  };
}
export type Measures = ReturnType<typeof useMeasures>;
