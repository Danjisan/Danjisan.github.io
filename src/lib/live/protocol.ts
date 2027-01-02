/**
 * Mesajele dintre client și camere.
 * Sursa: colabme-server/live/src/protocol.ts. Copia din client: src/lib/live/protocol.ts.
 * Cele două fișiere trebuie să fie identice; la o schimbare incompatibilă crește versiunea.
 */
export const PROTOCOL_VERSION = 1;

/** Scrise exact ca în tabelul `questions`, cu majusculă și diacritice. */
export const QUIZ_CATEGORIES = [
  "Biologie",
  "Chimie",
  "Fizică",
  "Geografie",
  "Informatică",
  "Matematică",
] as const;
export const QUIZ_QUESTION_COUNTS = [5, 10, 15, 20, 30] as const;

export type QuizCategory = (typeof QUIZ_CATEGORIES)[number];
export type UserRole = "admin" | "profesor" | "parinte" | "elev" | "anonim";

export interface QuizConfig {
  questionCount: (typeof QUIZ_QUESTION_COUNTS)[number];
  /** null = toate categoriile */
  category: QuizCategory | null;
}

/** O sesiune care așteaptă adversar. Fără nume: numele îl vede doar adversarul, în meci. */
export interface OpenSession {
  id: string;
  host: { role: UserRole; school: string | null; county: string | null };
  config: QuizConfig;
  mine: boolean;
}

export interface LobbyState {
  sessions: OpenSession[];
  /** Câți oameni diferiți sunt conectați. */
  online: number;
}

export interface MatchPlayer {
  displayName: string;
  role: UserRole;
  school: string | null;
  /** Codul județului ales ca bază, ex. „CJ” */
  county: string | null;
  score: number;
}

/** O scenă desenată de site: `src` îi dă numele și valorile, ex. „/scena/resort?gol=5”. Întrebările vechi au poze, „/quiz/….webp”. */
export interface QuizImage {
  src: string;
  alt: string;
}

/** O întrebare pentru cine exersează singur: fără cronometru, fără puncte. */
export interface PracticeQuestion {
  text: string;
  options: string[];
  image: QuizImage | null;
}

export interface PracticeResult {
  correctAnswer: string;
  explanation: string | null;
  /** Ce s-a întâmplat: scena de după răspuns */
  image: QuizImage | null;
  lesson: { path: string; title: string } | null;
}

/** O întrebare jucată, pentru lista de la final. */
export interface ReviewItem {
  text: string;
  /** Lecția din care vine întrebarea */
  lesson: { path: string; title: string } | null;
  correctAnswer: string;
  myAnswer: string | null;
}

export type MatchPhase =
  | "waiting" // se așteaptă să intre amândoi
  | "countdown"
  | "question"
  | "result" // răspunsul corect, între întrebări
  | "over"
  | "cancelled";

/** Meciul, văzut de un jucător. Vine întreg la fiecare schimbare, deci și la reconectare. */
export interface MatchView {
  phase: MatchPhase;
  me: MatchPlayer;
  opponent: MatchPlayer & { connected: boolean; answered: boolean };
  /** Cât mai ține faza curentă și cât ținea de la început, în milisecunde. */
  msLeft: number | null;
  msTotal: number | null;
  question: { index: number; total: number; text: string; options: string[]; image: QuizImage | null } | null;
  /** Scenele care urmează, ca să fie deja pregătite când pornește timpul. */
  preload: string[];
  myAnswer: string | null;
  result: {
    correctAnswer: string;
    explanation: string | null;
    /** Ce s-a întâmplat: scena de după răspuns */
    image: QuizImage | null;
    myPoints: number;
    opponentPoints: number;
  } | null;
  final: {
    outcome: "won" | "lost" | "draw";
    /** Cineva a ieșit înainte de sfârșit. */
    leftEarly: "me" | "opponent" | null;
    /** Cât intră în cont: toate punctele, sau jumătate la înfrângere. */
    xp: number;
    myCorrect: number;
    opponentCorrect: number;
    review: ReviewItem[];
    saved: "pending" | "saved" | "failed";
  } | null;
  cancelReason: "no_opponent" | "no_questions" | "server_error" | null;
}

export type ClientMessage =
  | { t: "auth"; token: string; v: number }
  | { t: "create_session"; config: QuizConfig }
  | { t: "cancel_session" }
  | { t: "join_session"; id: string }
  /** Cere o întrebare ca să exersezi singur, în lobby; null = din toate categoriile. */
  | { t: "practice"; category: QuizCategory | null }
  /** Răspunsul la ultima întrebare primită așa. */
  | { t: "practice_answer"; option: string }
  /** `index`: întrebarea la care răspunzi, ca un răspuns întârziat să nu ajungă la următoarea. */
  | { t: "answer"; index: number; option: string }
  | { t: "leave_match" };

export type ServerMessage =
  /** La intrare și la orice schimbare. */
  | ({ t: "lobby" } & LobbyState)
  /** Ai adversar: intră în camera `match/<id>`. */
  | { t: "match_ready"; id: string }
  | ({ t: "match" } & MatchView)
  /** Sesiunea la care ai vrut să intri nu mai e deschisă. */
  | { t: "session_gone" }
  /** null = nu s-a putut; clientul poate cere alta. */
  | { t: "practice_question"; question: PracticeQuestion | null }
  | { t: "practice_result"; result: PracticeResult | null }
  /** Urmat de închiderea conexiunii. */
  | { t: "error"; code: ErrorCode };

export type ErrorCode =
  | "unauthorized" // token lipsă, greșit sau expirat
  | "unavailable" // Supabase nu răspunde; clientul poate reîncerca
  | "outdated" // altă versiune de protocol: reîncarcă pagina
  | "bad_message"
  | "match_gone"; // meciul nu există sau nu e al tău

/** Codurile de închidere a conexiunii (4000–4999 sunt ale aplicației). */
export const CLOSE_CODES: Record<ErrorCode, number> = {
  unauthorized: 4001,
  unavailable: 4002,
  outdated: 4003,
  bad_message: 4004,
  match_gone: 4005,
};
