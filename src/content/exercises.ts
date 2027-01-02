import type { SubjectId } from "./curriculum.ts";

/**
 * Exercițiile care chiar se pot face. Se leagă prin `slug` de tabelul `lessons` din Supabase,
 * iar lecțiile la care folosesc sunt în `curriculum.ts`.
 */
export interface Exercise {
  slug: string;
  title: string;
  /** Un rând scurt, sub titlu */
  tagline: string;
  /** Pentru Google; cel mult 160 de caractere */
  description: string;
  /** Imaginea (2:1), din public/experiences */
  preview: string;
  subject: SubjectId;
  /** Mini-lecțiile lui: id → titlu, ca în capitolul din `src/content/garden` */
  parts?: Record<string, string>;
  /** Exercițiile care ajută dacă le știi deja: un sfat, nu blochează nimic */
  helps?: string[];
  /** Apare la „Experimentez”: laborator sau ceva de crescut, în care încerci orice */
  sandbox?: true;
  /** Pagină din site, fără rând în tabelul `lessons`: mereu deschisă și fără „terminat” */
  builtIn?: true;
}

export const EXERCISES: Exercise[] = [
  {
    slug: "planta-tamagotchi",
    title: "Fasolea",
    tagline: "Crește o plantă, de la sămânță la păstăi",
    description:
      "Crești o plantă de fasole de la sămânță la păstăi: mini-lecții despre lumină, apă și sol, un laborator cu timp accelerat și microscop.",
    preview: "/experiences/fasolea.webp",
    subject: "biologie",
    sandbox: true,
    parts: {
      "fasole-samanta": "Sămânța",
      "fasole-germinarea": "Germinarea",
      "fasole-lumina": "Lumina",
      "fasole-apa": "Apa",
      "fasole-solul": "Solul",
      "fasole-flori": "Flori și păstăi",
      "fasole-detectiv": "Detectivul de plante",
    },
  },
  {
    slug: "primul-circuit",
    title: "Primul circuit",
    tagline: "Aprinde un LED fără să-l arzi",
    description:
      "Afli ce face bateria, de ce curentul are nevoie de un drum complet și cum aprinzi un LED fără să-l arzi.",
    preview: "/experiences/primul-circuit.webp",
    subject: "fizica",
  },
  {
    slug: "reactii-chimice-simple",
    title: "Sodiu și apă",
    tagline: "Vezi de ce arde și explodează, până la atomi",
    description:
      "Pui o bucată de sodiu în apă, vezi când arde și când explodează, apoi derulezi reacția atom cu atom.",
    preview: "/experiences/sodiu.webp",
    subject: "chimie",
    sandbox: true,
  },
  {
    slug: "resortul",
    title: "Cât cântărește pachetul?",
    tagline: "Află fără cântar, doar cu un resort",
    description:
      "Agăți mase de un resort, citești rigla prin lupă și faci graficul, apoi afli cât cântărește un pachet, fără cântar.",
    preview: "/experiences/resort.webp",
    subject: "fizica",
  },
  {
    slug: "densitatea",
    title: "Din ce metal e fiecare corp?",
    tagline: "Trei corpuri la fel, un cântar și un cilindru cu apă",
    description:
      "Cântărești trei corpuri vopsite la fel, le scufunzi în apă ca să le afli volumul, apoi găsești metalul fiecăruia după densitate.",
    preview: "/experiences/densitate.webp",
    subject: "fizica",
  },
  {
    slug: "masa-si-greutatea",
    title: "Masă și greutate",
    tagline: "Același corp, pe Pământ, pe Lună și pe Marte",
    description:
      "Pui același corp pe balanță și pe dinamometru, pe Pământ, pe Lună și pe Marte, și afli ce se schimbă și ce rămâne la fel.",
    preview: "/experiences/greutate.webp",
    subject: "fizica",
    helps: ["dinamometrul"],
  },
  {
    slug: "dinamometrul",
    title: "Construiește un dinamometru",
    tagline: "Dintr-un resort fără numere, un instrument",
    description:
      "Pui numere pe un resort care nu are niciunul, apoi cântărești un corp cu instrumentul făcut de tine.",
    preview: "/experiences/dinamometru.webp",
    subject: "fizica",
    helps: ["resortul"],
  },
  {
    slug: "frecarea",
    title: "Frecarea",
    tagline: "Același corp, pe lemn, pe gheață și pe cauciuc",
    description: "Tragi același corp pe lemn, gheață și cauciuc și afli ce schimbă frecarea și ce nu.",
    preview: "/experiences/frecare.webp",
    subject: "fizica",
  },
  {
    slug: "cand-ajunge",
    title: "Când ajunge?",
    tagline: "Vezi doar începutul drumului și prezici sosirea",
    description:
      "Notezi unde e o mașinuță la fiecare două secunde, tragi dreapta pe grafic și prezici când ajunge. Apoi faci exerciții.",
    preview: "/experiences/cand-ajunge.webp",
    subject: "fizica",
  },
  {
    slug: "circuitul-tau",
    title: "Circuitul tău",
    tagline: "Baterii, LED-uri și fire: leagă-le cum vrei",
    description:
      "O masă liberă cu baterii, LED-uri, rezistoare și întrerupătoare. Le legi cum vrei și vezi ce se aprinde și ce se arde.",
    preview: "/experiences/circuitul-tau.webp",
    subject: "fizica",
    sandbox: true,
    builtIn: true,
  },
];

export function findExercise(slug: string): Exercise | undefined {
  return EXERCISES.find((e) => e.slug === slug);
}

/** Pagina principală a Lumii Lecțiilor. Își amintește ce ai ales. */
export const LESSONS_WORLD_URL = "/lectii";
