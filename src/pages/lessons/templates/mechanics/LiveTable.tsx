export interface LiveColumn {
  id: string;
  /** „100”, iar la pachet „?”, apoi masa lui */
  head: string;
  length?: string;
  stretch?: string;
  /** Căsuța în care scrie acum */
  open?: string | null;
  /** Căsuța de verificat */
  off?: string;
}

const ROWS = [["length", "Lungime"], ["stretch", "Alungire"]] as const;

/** Tabelul, mereu la vedere pe masă: se umple chiar în timp ce scrie elevul. */
export default function LiveTable({ columns }: { columns: LiveColumn[] }) {
  return (
    <table className="mech-notes" aria-label="Tabelul tău: masa în grame, lungimea și alungirea în centimetri">
      <thead>
        <tr><th scope="col">Masa, g</th>{columns.map(({ id, head }) => <th key={id} scope="col">{head}</th>)}</tr>
      </thead>
      <tbody>
        {ROWS.map(([key, name]) => (
          <tr key={key}>
            <th scope="row">{name}, cm</th>
            {columns.map((column) => (
              <td key={column.id} className={column.open === key ? "is-open" : column.off === key ? "is-off" : undefined}>{column[key]}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
