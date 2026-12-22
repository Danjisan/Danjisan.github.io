import { useEffect, useRef } from "react";
import { createBackStack } from "../lib/backStack";

const backStack = createBackStack(window);

/**
 * Cât timp `open` e true, Back (buton sau swipe) apelează `onClose` în loc să plece de pe pagină.
 * De pus în orice popup sau ecran care se închide cu ✕; la popup peste popup se închide cel de sus.
 */
export function useBackToClose(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const layer = { close: () => onCloseRef.current() };
    backStack.open(layer);
    return () => backStack.remove(layer);
  }, [open]);
}
