import { useCallback, useMemo, useState } from "react";
import { Vector3 } from "three";
import { useSimulationBurn } from "../../circuit/hooks/useSimulationBurn";
import type { CircuitEdge, CircuitTerminalRef } from "../../circuit/types";
import { connect, moveEnd, type WireEnd } from "../wires";
import { METADATA, freeSpot, heating, heldAt, startTable, nodesOf, overBox, runFree, takeFrom, type FreeKind, type FreePart } from "./freeTable";
import { useHeating } from "./useHeating";

interface Table {
  parts: FreePart[];
  edges: CircuitEdge[];
}

/** Starea mesei libere: ce e pe masă, ce e în cutie, firele și ce s-a ars. Ce s-a ars rămâne ars până la o cutie nouă. */

const nothing = () => {};
const NONE: ReadonlySet<string> = new Set();

export function useFreeTable() {
  const [parts, setParts] = useState<FreePart[]>(() => startTable());
  const [edges, setEdges] = useState<CircuitEdge[]>([]);
  /** Piesele stricate de când sunt pe masă, pentru fum */
  const [smoking, setSmoking] = useState<ReadonlySet<string>>(NONE);
  const [full, setFull] = useState(false);
  /** Piesa aleasă, cu iconița de rotire lângă ea */
  const [chosen, setChosen] = useState<string | null>(null);
  /** Masa dinainte de „Golește masa”, cât timp nu s-a mai schimbat nimic */
  const [cleared, setCleared] = useState<{ before: Table; after: Table } | null>(null);
  const nodes = useMemo(() => nodesOf(parts), [parts]);
  const run = useMemo(() => runFree(parts, edges), [parts, edges]);

  const change = useCallback((id: string, next: Partial<FreePart>) => setParts((prev) => prev.map((p) => (p.id === id ? { ...p, ...next } : p))), []);
  const burn = useCallback((id: string) => {
    change(id, { burned: true });
    setSmoking((prev) => new Set([...prev, id]));
  }, [change]);
  useSimulationBurn(run, nodes, METADATA.models, burn, nothing, METADATA.simulation);
  const hot = useMemo(() => heating(parts, edges, run.wireCurrents), [parts, edges, run]);
  useHeating(hot, burn);

  const putBack = (id: string) => {
    change(id, { at: null, turn: 0, on: false });
    setEdges((prev) => prev.filter((e) => e.from.nodeId !== id && e.to.nodeId !== id));
    setSmoking((prev) => new Set([...prev].filter((other) => other !== id)));
    setChosen((prev) => (prev === id ? null : prev));
    setFull(false);
  };
  const show = (table: Table) => {
    setParts(table.parts);
    setEdges(table.edges);
    setChosen(null);
    setFull(false);
  };

  /** Așază piesa în cel mai apropiat loc liber; dacă nu mai e loc, se întoarce în cutie. Dă înapoi piesa așezată. */
  const place = (part: FreePart, at: { x: number; z: number }): FreePart | null => {
    const spot = freeSpot(part, at, parts);
    if (!spot) {
      putBack(part.id);
      setFull(true);
      return null;
    }
    setFull(false);
    change(part.id, { at: spot });
    return { ...part, at: spot };
  };

  return {
    parts, edges, run, hot, smoking, full, chosen, setChosen,
    /** `near` = locul spre care iese piesa */
    take: (kind: FreeKind, near: { x: number; z: number }): FreePart | null => {
      const part = takeFrom(parts, kind);
      return part ? place(part, near) : null;
    },
    drop: (id: string, to: Vector3): FreePart | null => {
      const part = parts.find((p) => p.id === id)!;
      const at = heldAt(to);
      if (!overBox(at)) {
        return place(part, at);
      }
      putBack(id);
      return null;
    },
    putBack,
    /** Rotește piesa cât mai aproape de `home`: dacă a trebuit să se ferească de alta, revine când are loc. */
    turn: (id: string, turn: number, home: { x: number; z: number }) => {
      const part = parts.find((p) => p.id === id);
      const at = part && freeSpot({ ...part, turn }, home, parts);
      setFull(!at);
      if (at) change(id, { at, turn });
    },
    press: (id: string) => setParts((prev) => prev.map((p) => (p.id === id ? { ...p, on: !p.on } : p))),
    dial: (id: string, amount: number) => change(id, { amount }),
    link: (from: CircuitTerminalRef, to: CircuitTerminalRef) => setEdges((prev) => connect(prev, from, to)),
    relink: (id: string, end: WireEnd, to: CircuitTerminalRef) => setEdges((prev) => moveEnd(prev, id, end, to)),
    cut: (id: string) => setEdges((prev) => prev.filter((e) => e.id !== id)),
    /** Totul înapoi în cutie, în afară de bateriile de la început; ce s-a ars rămâne ars. */
    clear: () => {
      const burned = new Set(parts.filter((p) => p.burned).map((p) => p.id));
      const after = { parts: startTable(burned), edges: [] };
      setCleared({ before: { parts, edges }, after });
      setSmoking(NONE);
      show(after);
    },
    /** Pune totul la loc după `clear`; null = nu mai e nimic de pus la loc */
    undo: cleared && cleared.after.parts === parts && cleared.after.edges === edges ? () => show(cleared.before) : null,
    restart: () => {
      setParts(startTable());
      setEdges([]);
      setSmoking(NONE);
      setChosen(null);
      setFull(false);
    },
  };
}
