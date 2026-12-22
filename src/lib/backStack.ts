/**
 * Leagă popup-urile de butonul Back al browserului.
 *
 * Fiecare popup deschis adaugă un pas în istoric, cu aceeași adresă. Back consumă pasul
 * și închide popup-ul de deasupra, în loc să plece de pe pagină. Adâncimea stă în
 * `history.state`, lângă datele lui React Router, deci știm mereu pe ce pas suntem.
 */
const DEPTH_KEY = "popupDepth";

/** Dacă browserul nu anunță un `history.go`, nu rămânem blocați. */
const REWIND_TIMEOUT_MS = 1000;

export interface BackLayer {
  close: () => void;
}

export type BackStackWindow = Pick<Window, "history" | "addEventListener"> & {
  setTimeout: (fn: () => void, ms: number) => number;
  clearTimeout: (id: number) => void;
};

export function createBackStack(win: BackStackWindow) {
  /** Popup-urile deschise, de jos în sus */
  const layers: BackLayer[] = [];
  /** Cronometrul unui `history.go` pornit de noi și încă neterminat */
  let rewinding: number | null = null;
  let scheduled = false;

  const currentDepth = () => Number(win.history.state?.[DEPTH_KEY] ?? 0);

  /** Aduce istoricul la numărul de popup-uri deschise. */
  function sync() {
    if (rewinding !== null) return;
    const depth = currentDepth();
    for (let d = depth + 1; d <= layers.length; d++) {
      win.history.pushState({ ...win.history.state, [DEPTH_KEY]: d }, "");
    }
    if (depth > layers.length) {
      rewinding = win.setTimeout(() => {
        rewinding = null;
        sync();
      }, REWIND_TIMEOUT_MS);
      win.history.go(layers.length - depth);
    }
  }

  // Amânat: în StrictMode efectele rulează de două ori, iar la click pe un link popup-ul
  // dispare odată cu navigarea. Contează doar starea de la final.
  function scheduleSync() {
    if (scheduled) return;
    scheduled = true;
    win.setTimeout(() => {
      scheduled = false;
      sync();
    }, 0);
  }

  win.addEventListener("popstate", () => {
    if (rewinding !== null) {
      win.clearTimeout(rewinding);
      rewinding = null;
    } else {
      const depth = currentDepth();
      while (layers.length > depth) layers.pop()?.close();
    }
    // Un pas rămas fără popup (Forward, sau Back de pe altă pagină) se sare.
    sync();
  });

  // Reload cu un popup deschis: popup-ul a dispărut, pasul lui a rămas.
  sync();

  return {
    open(layer: BackLayer) {
      layers.push(layer);
      scheduleSync();
    },
    remove(layer: BackLayer) {
      const index = layers.indexOf(layer);
      if (index < 0) return; // închis deja prin Back
      layers.splice(index, 1);
      scheduleSync();
    },
  };
}
