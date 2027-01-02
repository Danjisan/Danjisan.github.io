import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import "../../../../styles/scene-lesson.css";
import "./bench.css";

const TRIALS: { subject: string; items: [path: string, name: string, tryThis: string][] }[] = [
  { subject: "Fizică, clasa a VI-a", items: [
    ["ajunge", "Când ajunge?", "Înțelegi din prima ce ai de aflat? Merge ușor lupa și dreapta?"],
    ["ajunge?nivel=1", "Când ajunge? Exerciții", "Te ajută indiciul când greșești? Faci mai multe la rând?"],
    ["resort", "Cât cântărește pachetul?", "Știi tot timpul ce ai de aflat și ce faci acum?"],
    ["densitate", "Din ce metal e fiecare corp?", "Știi tot timpul ce ai de aflat și ce faci acum?"],
    ["greutate", "Masă și greutate", "Știi tot timpul ce ai de aflat și ce faci acum?"],
    ["dinamometru", "Construiește un dinamometru", "Pui ușor semnele la ac, cu degetul?"],
    ["frecare", "Frecarea", "Înțelegi ce schimbi și ce rămâne la fel?"],
  ] },
  { subject: "Chimie, clasa a VII-a", items: [
    ["electroni", "Electronii pe straturi", "Tragi ușor electronii? Găsești locul în tabel?"],
    ["sare", "Cum se naște sarea", "Muți electronul și așezi ușor ionii în cristal?"],
    ["curent", "Ce conduce curentul?", "Prezici, pui electrozii și scrii ce vezi. Afli ce e praful alb?"],
  ] },
  { subject: "Biologie, clasa a V-a", items: [
    ["balta", "Picătura de baltă", "Merge fluent? Le prinzi din mers și vezi cum se mișcă?"],
    ["mucegai", "Mucegaiul de pe pâine", "Se vede diferența dintre felii, zi cu zi?"],
    ["delta", "Delta", "Tragi ușor săgețile între viețuitoare?"],
  ] },
];

/** Toate probele într-un loc, de deschis pe telefon. Doar la `npm run dev`, la /proba. */
export default function ProbaIndexPage() {
  return createPortal(
    <div className="circuit-editor-frame fullscreen">
      <div className="scene-lesson">
        <main className="bench-list">
          <h1>Probele lecțiilor</h1>
          {TRIALS.map(({ subject, items }) => (
            <section key={subject}>
              <h2>{subject}</h2>
              {items.map(([path, name, tryThis]) => (
                <Link key={path} to={`/proba/${path}`}>{name}<small>{tryThis}</small></Link>
              ))}
            </section>
          ))}
        </main>
      </div>
    </div>,
    document.body,
  );
}
