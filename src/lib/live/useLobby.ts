import { useEffect, useRef, useState } from "react";
import { joinRoom, type LiveRoom, type LiveStatus } from "./client";
import type { LobbyState, QuizConfig } from "./protocol";

/** Lobby-ul live: starea vine de la server, clientul trimite doar acțiuni. */
export function useLobby(userId: string) {
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [sessionGone, setSessionGone] = useState(false);
  const room = useRef<LiveRoom | null>(null);

  useEffect(() => {
    const joined = joinRoom({
      party: "lobby",
      room: "global",
      onStatus: (next) => {
        setStatus(next);
        if (next !== "online") setLobby(null);
      },
      onMessage: (message) => {
        if (message.t === "lobby") setLobby({ sessions: message.sessions, online: message.online });
        else if (message.t === "match_ready") setMatchId(message.id);
        else if (message.t === "session_gone") setSessionGone(true);
      },
    });
    room.current = joined;
    return () => {
      joined.close();
      room.current = null;
    };
  }, [userId]);

  return {
    status,
    lobby,
    matchId,
    sessionGone,
    createSession: (config: QuizConfig) => {
      setSessionGone(false);
      room.current?.send({ t: "create_session", config });
    },
    renew: () => room.current?.renew(),
    cancelSession: () => room.current?.send({ t: "cancel_session" }),
    joinSession: (id: string) => {
      setSessionGone(false);
      room.current?.send({ t: "join_session", id });
    },
  };
}
