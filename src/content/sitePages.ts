import { SUBJECTS, chapterUrl, type TreeNode } from "./lessonTree.ts";

export interface SitePage {
  path: string;
  /** Titlul din Google și din tabul browserului, fără „– ColabMe” */
  title: string;
  /** Rândul de sub titlu din Google; cel mult 160 de caractere, altfel e tăiat */
  description: string;
}

/**
 * Paginile publice cu adresă fixă. La build, fiecare primește fișierul ei HTML, altfel
 * GitHub Pages le servește prin 404.html, cu codul 404, iar Google le poate ignora.
 */
export const PUBLIC_PAGES: SitePage[] = [
  {
    path: "/lectii",
    title: "Lumea Lecțiilor",
    description: "Lecții interactive de biologie, fizică și chimie, cu simulări și laboratoare virtuale pe care le încerci direct în browser.",
  },
  {
    path: "/despre",
    title: "Despre noi",
    description: "Viziunea, misiunea și obiectivele ColabMe: educație accesibilă și de calitate, care leagă teoria de practică.",
  },
  {
    path: "/roadmap",
    title: "Povestea noastră",
    description: "De unde am plecat, unde suntem și încotro mergem: drumul ColabMe de la idee la un laborator virtual folosit zi de zi.",
  },
  {
    path: "/contact",
    title: "Contact",
    description: "Datele de contact ale Asociației ColabME (Colaborare Modulară Evolutivă): adresă și email.",
  },
  {
    path: "/feedback",
    title: "Feedback",
    description: "Ești elev, părinte sau profesor? Spune-ne ce părere ai despre ColabMe. Formularul durează 8–10 minute.",
  },
  {
    path: "/privacy",
    title: "Politica de confidențialitate",
    description: "Ce date personale prelucrează ColabMe, de ce, unde sunt păstrate și ce drepturi ai.",
  },
  {
    path: "/cookies",
    title: "Cookies și stocare locală",
    description: "Ce păstrează ColabMe în browserul tău și cum controlezi. Nu folosim cookies de marketing sau de analiză.",
  },
  {
    path: "/termeni",
    title: "Termeni și condiții",
    description: "Regulile de folosire a platformei educaționale ColabMe: conturi, minori, școli, profesori și conținut.",
  },
  {
    path: "/login",
    title: "Intră în cont",
    description: "Intră în contul tău ColabMe ca să continui lecțiile și să primești XP.",
  },
  {
    path: "/register",
    title: "Cont nou",
    description: "Creează un cont ColabMe ca să-ți păstrezi progresul la lecții și să primești XP.",
  },
  {
    path: "/forgot-password",
    title: "Am uitat parola",
    description: "Ai uitat parola contului ColabMe? Îți trimitem pe email un link de resetare.",
  },
];

/** Lecțiile fără titlu sau descriere în arbore (acolo le-ar înlocui pe cele din Supabase, afișate în site). */
const LESSON_TEXTS: Record<string, { title: string; description: string }> = {
  "bacterii-morfologie": {
    title: "Morfologia bacteriilor",
    description: "Formele principale ale bacteriilor: sferică, cilindrică, spiralată, șirag și ciorchine. Lecție cu modele 3D în pregătire.",
  },
  "primul-circuit": {
    title: "Primul circuit",
    description: "Afli ce face bateria, de ce curentul are nevoie de un drum complet și cum aprinzi un LED fără să-l arzi.",
  },
  "reactii-chimice-simple": {
    title: "Reacții chimice simple",
    description: "Ce se întâmplă când amesteci soluții comune, din viața de zi cu zi. Lecție cu simulare, în pregătire.",
  },
};

/** Paginile de cont, de administrare și de joc: rămân pe 404.html, nu au ce căuta în Google. */
export const PRIVATE_PAGES = [
  "/reset-password",
  "/auth/confirm",
  "/profil",
  "/admin/intrebari",
  "/admin/profesori",
  "/lobby",
  "/joc/:sessionId",
];

function treePages(subject: { id: string; title: string }, nodes: TreeNode[], parents: string[] = []): SitePage[] {
  return nodes.flatMap((n) => {
    if (n.kind === "lesson") {
      const texts = LESSON_TEXTS[n.slug];
      return [
        {
          path: `/lectii/${n.slug}`,
          title: n.title ?? texts?.title ?? "",
          description: n.description ?? texts?.description ?? "",
        },
      ];
    }
    const ids = [...parents, n.id];
    return [
      { path: chapterUrl(subject.id, ids), title: `${n.title} · ${subject.title}`, description: n.description },
      ...treePages(subject, n.children, ids),
    ];
  });
}

/** Toate paginile care primesc fișier la build: cele fixe, capitolele și lecțiile din arbore. */
export const SITE_PAGES: SitePage[] = [...PUBLIC_PAGES, ...SUBJECTS.flatMap((s) => treePages(s, s.children))];

export function documentTitle(pathname: string): string {
  const path = pathname.replace(/\/+$/, "");
  const page = SITE_PAGES.find((p) => p.path === path);
  return page ? `${page.title} – ColabMe` : "ColabMe";
}
