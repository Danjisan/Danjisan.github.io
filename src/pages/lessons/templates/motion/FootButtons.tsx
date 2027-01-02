import type { ReactNode } from "react";

/** Rândul de jos cu un îndemn sau cu unul-două butoane */
export const Tell = ({ children }: { children: ReactNode }) => <div className="measure-foot"><p>{children}</p></div>;

export const FootButtons = ({ actions }: { actions: [text: string, onClick: () => void][] }) => (
  <div className="measure-foot">
    <div className="measure-picks">{actions.map(([text, onClick]) => <button key={text} type="button" onClick={onClick}>{text}</button>)}</div>
  </div>
);
