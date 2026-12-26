import { HOME_PLACES, HOME_SOILS, LAST_HOUR, type HomeGame } from "./homeGame";

/** Planta stă doar pe dispozitivul ăsta până hotărâm cum o salvăm pe cont. */
const KEY = "colabme:home-bean-1";

export interface SavedHome {
  game: HomeGame;
  /** Ora la care se uită elevul (cu fracțiune) și până unde a ajuns */
  hour: number;
  reached: number;
}

const isHour = (h: unknown): h is number => typeof h === "number" && h >= 0 && h <= LAST_HOUR;

function isGame(g: Partial<HomeGame> | undefined): g is HomeGame {
  return (
    typeof g?.seed === "number" &&
    typeof g.generation === "number" &&
    HOME_PLACES.some((p) => p === g.place) &&
    HOME_SOILS.some((s) => s === g.soil) &&
    Array.isArray(g.actions) &&
    g.actions.every((a) => isHour(a.at) && ["water", "move", "drain", "soil"].includes(a.kind))
  );
}

export function parseHome(text: string | null): SavedHome | null {
  try {
    const saved = JSON.parse(text ?? "null") as Partial<SavedHome> | null;
    // Plantele de dinainte să se aleagă pământul erau toate în pământ de grădină.
    if (saved?.game) saved.game.soil ??= "neutru";
    if (!saved || !isGame(saved.game) || !isHour(saved.hour) || !isHour(saved.reached)) return null;
    return { game: saved.game, hour: saved.hour, reached: Math.max(saved.reached, Math.floor(saved.hour)) };
  } catch {
    return null;
  }
}

export function loadHome(): SavedHome | null {
  try {
    return parseHome(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function saveHome(saved: SavedHome): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // fără localStorage planta ține doar cât e pagina deschisă
  }
}
