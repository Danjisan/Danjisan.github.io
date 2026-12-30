import { useEffect, useRef, useState } from "react";
import { joinRoom, type LiveRoom, type LiveStatus } from "./client";
import type { MatchView } from "./protocol";

export interface TimedMatch extends MatchView {
  /** Sfârșitul fazei, pe ceasul local (`performance.now()`): ceasul telefonului poate fi greșit. */
  endsAt: number | null;
}

/** Un meci live. Serverul trimite starea întreagă; clientul trimite doar răspunsul. */
export function useMatch(matchId: string, userId: string) {
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [match, setMatch] = useState<TimedMatch | null>(null);
  const room = useRef<LiveRoom | null>(null);

  useEffect(() => {
    const joined = joinRoom({
      party: "match",
      room: matchId,
      onStatus: setStatus,
      onMessage: (message) => {
        if (message.t !== "match") return;
        setMatch({
          ...message,
          endsAt: message.msLeft === null ? null : performance.now() + message.msLeft,
        });
      },
    });
    room.current = joined;
    return () => {
      joined.close();
      room.current = null;
    };
  }, [matchId, userId]);

  return {
    status,
    match,
    sendAnswer: (index: number, option: string) => {
      room.current?.send({ t: "answer", index, option });
      // Marcat imediat; următoarea stare de la server confirmă sau corectează.
      setMatch((m) => (m?.question?.index === index && m.phase === "question" ? { ...m, myAnswer: option } : m));
    },
    leave: () => room.current?.send({ t: "leave_match" }),
  };
}
