import type { ComponentType } from "react";
import BatteryProbaPage from "./BatteryProbaPage";
import LedProbaPage from "./LedProbaPage";
import ResistorProbaPage from "./ResistorProbaPage";
import SwitchProbaPage from "./SwitchProbaPage";

const PIECES: Record<string, ComponentType> = {
  led: LedProbaPage,
  baterie: BatteryProbaPage,
  rezistor: ResistorProbaPage,
  intrerupator: SwitchProbaPage,
};

/** Proba 2: se deschide la întrerupător, ultima piesă aleasă; celelalte se văd la `?piesa=led`, `baterie` sau `rezistor`. */
export default function PiecesProbaPage() {
  const Piece = PIECES[new URLSearchParams(window.location.search).get("piesa") ?? ""] ?? SwitchProbaPage;
  return <Piece />;
}
