import { useEffect, useRef, useState } from "react";
import { joinRoom, type LiveRoom, type LiveStatus } from "./client";
import type { LobbyState, PracticeQuestion, PracticeResult, QuizCategory, QuizConfig } from "./protocol";

/** Ce exersezi singur: o întrebare, apoi răspunsul ei. */
export interface PracticeState {
  category: QuizCategory | null;
  /** „lost”: întrebarea sau răspunsul n-a mai venit */
  phase: "loading" | "question" | "checking" | "result" | "lost";
  question: PracticeQuestion | null;
  answer: string | null;
  result: PracticeResult | null;
}

/** Lobby-ul live: starea vine de la server, clientul trimite doar acțiuni. */
export function useLobby(userId: string) {
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [sessionGone, setSessionGone] = useState(false);
  const [practice, setPractice] = useState<PracticeState | null>(null);
  const room = useRef<LiveRoom | null>(null);

  useEffect(() => {
    const joined = joinRoom({
      party: "lobby",
      room: "global",
      onStatus: (next) => {
        setStatus(next);
        if (next === "online") return;
        setLobby(null);
        // Serverul a uitat întrebarea odată cu conexiunea
        setPractice((p) => p && p.phase !== "result" ? { ...p, phase: "lost" } : p);
      },
      onMessage: (message) => {
        if (message.t === "lobby") setLobby({ sessions: message.sessions, online: message.online });
        else if (message.t === "match_ready") setMatchId(message.id);
        else if (message.t === "session_gone") setSessionGone(true);
        else if (message.t === "practice_question") {
          const { question } = message;
          setPractice((p) => p?.phase === "loading" ? { ...p, phase: question ? "question" : "lost", question } : p);
        } else if (message.t === "practice_result") {
          const { result } = message;
          setPractice((p) => p?.phase === "checking" ? { ...p, phase: result ? "result" : "lost", result } : p);
        }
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
    practice,
    sessionGone,
    createSession: (config: QuizConfig) => {
      setSessionGone(false);
      room.current?.send({ t: "create_session", config });
    },
    /** Cere o întrebare nouă; începe exersatul, dacă nu era început */
    askPractice: (category: QuizCategory | null) => {
      setPractice({ category, phase: "loading", question: null, answer: null, result: null });
      room.current?.send({ t: "practice", category });
    },
    answerPractice: (option: string) => {
      setPractice((p) => p && { ...p, phase: "checking", answer: option });
      room.current?.send({ t: "practice_answer", option });
    },
    stopPractice: () => setPractice(null),
    renew: () => room.current?.renew(),
    cancelSession: () => room.current?.send({ t: "cancel_session" }),
    joinSession: (id: string) => {
      setSessionGone(false);
      room.current?.send({ t: "join_session", id });
    },
  };
}
