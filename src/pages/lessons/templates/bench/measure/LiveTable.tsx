export interface LiveColumn {
  id: string;
  /** „100”, „A”; la un necunoscut „?” */
  head: string;
  /** Ce scrie în fiecare rând, după cheia lui */
  cells: Record<string, string | undefined>;
  /** Căsuța în care scrie acum */
  open?: string | null;
  /** Ce e acum pe masă */
  here?: boolean;
  /** Căsuța de verificat */
  off?: string;
}

/** Tabelul, mereu la vedere pe masă: se umple chiar în timp ce scrie elevul. Locul lui îl dă `className`. */
export default function LiveTable({ className, label, corner, rows, columns }: {
  className: string;
  /** Pentru cititorul de ecran */
  label: string;
  corner: string;
  rows: [key: string, name: string][];
  columns: LiveColumn[];
}) {
  return (
    <table className={`measure-live ${className}`} aria-label={label}>
      <thead>
        <tr><th scope="col">{corner}</th>{columns.map(({ id, head, here }) => <th key={id} scope="col" className={here ? "is-here" : undefined}>{head}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map(([key, name]) => (
          <tr key={key}>
            <th scope="row">{name}</th>
            {columns.map(({ id, cells, open, off }) => (
              <td key={id} className={open === key ? "is-open" : off === key ? "is-off" : undefined}>{cells[key]}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
