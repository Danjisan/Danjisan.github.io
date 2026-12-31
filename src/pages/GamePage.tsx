import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { countyByCode } from "../content/romania/counties";
import { useAuth } from "../hooks/useAuth";
import { LIVE_URL, type LiveStatus } from "../lib/live/client";
import type { MatchPlayer, MatchView, QuizImage } from "../lib/live/protocol";
import { useMatch, type TimedMatch } from "../lib/live/useMatch";
import SceneDeck, { SceneSlot } from "./online/scenes/SceneDeck";
import { parseScene } from "./online/scenes/sceneUrl";

export default function GamePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { user, loading } = useAuth();

  if (!LIVE_URL || !sessionId) return <Navigate to="/lobby" replace />;
  if (loading) return <Notice text="Se încarcă…" />;
  if (!user) return <Navigate to="/login?next=/lobby" replace />;
  return <Game key={sessionId} matchId={sessionId} userId={user.id} />;
}

const STATUS_TEXT: Partial<Record<LiveStatus, string>> = {
  signed_out: "Contul tău nu mai e conectat. Intră din nou ca să joci.",
  outdated: "Pagina e veche. Reîncarc-o ca să joci.",
  match_gone: "Meciul nu mai e deschis.",
};

const CANCEL_TEXT: Record<NonNullable<MatchView["cancelReason"]>, string> = {
  no_opponent: "Adversarul nu a mai intrat.",
  no_questions: "Nu avem încă întrebări în categoria asta. Încearcă alta.",
  server_error: "Serverul nu a putut porni meciul. Încearcă din nou puțin mai târziu.",
};

function Game({ matchId, userId }: { matchId: string; userId: string }) {
  const { status, match, sendAnswer, leave } = useMatch(matchId, userId);
  usePreload(match?.preload);

  const stopped = STATUS_TEXT[status];
  if (stopped && match?.phase !== "over") return <Notice text={stopped} withLobbyLink />;
  if (!match) return <Notice text="Intri în meci…" />;
  if (match.phase === "cancelled") {
    return (
      <Notice
        text={CANCEL_TEXT[match.cancelReason ?? "no_opponent"]}
        withLobbyLink
      />
    );
  }
  if (match.phase === "over") return <GameOver match={match} />;

  const now = match.phase === "result" ? match.result?.image ?? match.question?.image : match.question?.image;
  const scenes = [...(now ? [now] : []), ...match.preload.map((src) => ({ src, alt: "" }))];
  return (
    <SceneDeck scenes={scenes}>
    <div className="game-layout">
      <div className="game-scoreboard">
        <Score player={match.me} mine />
        <Score player={match.opponent} />
      </div>

      {status === "connecting" ? (
        <p className="game-disconnect" role="status">Ai pierdut conexiunea. Te reconectăm…</p>
      ) : (
        match.phase !== "waiting" && !match.opponent.connected && (
          <p className="game-disconnect" role="status">Adversarul a pierdut conexiunea. Îl mai așteptăm puțin.</p>
        )
      )}

      {match.phase === "waiting" && (
        <div className="game-center">
          <p className="game-waiting-msg">Se așteaptă adversarul…</p>
        </div>
      )}
      {match.phase === "countdown" && <Countdown match={match} />}
      {match.phase === "question" && (
        <Question match={match} canAnswer={status === "online"} onAnswer={sendAnswer} />
      )}
      {match.phase === "result" && <RoundResult match={match} />}

      <button type="button" className="game-leave" onClick={leave}>
        Ieși din meci
      </button>
    </div>
    </SceneDeck>
  );
}

/** Încarcă din timp pozele care urmează, ca un telefon lent să nu piardă din cronometru. */
function usePreload(sources: string[] = []) {
  const key = sources.join("\n");
  useEffect(() => {
    for (const src of key.split("\n").filter((src) => src && !parseScene(src))) new Image().src = src;
  }, [key]);
}

/** O scenă desenată pe loc sau o poză; amândouă au 8:5, deci locul lor e păstrat și până apar. */
function Picture({ image }: { image: QuizImage }) {
  if (parseScene(image.src)) return <SceneSlot {...image} />;
  return <img className="game-picture" src={image.src} alt={image.alt} width={960} height={600} />;
}

function Notice({ text, withLobbyLink = false }: { text: string; withLobbyLink?: boolean }) {
  return (
    <div className="game-layout">
      <div className="game-center">
        <p className="game-waiting-msg" role="status">{text}</p>
        {withLobbyLink && <Link to="/lobby" className="button-link">Înapoi în lobby</Link>}
      </div>
    </div>
  );
}

function Score({ player, mine = false }: { player: MatchPlayer; mine?: boolean }) {
  return (
    <div className={`scoreboard-player ${mine ? "me" : "opponent"}`}>
      <span className="sb-name">{mine ? "Tu" : player.displayName}</span>
      <span className="sb-score">{player.score} pct</span>
    </div>
  );
}

/** Milisecundele rămase din faza curentă, împrospătate de câteva ori pe secundă. */
function useMsLeft(endsAt: number | null): number {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const update = () => setNow(performance.now());
    update();
    const timer = setInterval(update, 100);
    return () => clearInterval(timer);
  }, [endsAt]);
  return endsAt === null ? 0 : Math.max(0, endsAt - now);
}

function Countdown({ match }: { match: TimedMatch }) {
  const seconds = Math.max(1, Math.ceil(useMsLeft(match.endsAt) / 1000));
  const { displayName, school } = match.opponent;
  return (
    <div className="game-center">
      <p className="game-countdown-label">
        Joci cu <strong>{displayName}</strong>
        {school && `, ${school}`}
      </p>
      <span className="game-countdown-number">{seconds}</span>
    </div>
  );
}

function Question({ match, canAnswer, onAnswer }: {
  match: TimedMatch;
  canAnswer: boolean;
  onAnswer: (index: number, option: string) => void;
}) {
  const msLeft = Math.min(useMsLeft(match.endsAt), match.msTotal ?? 0);
  const { question, myAnswer, opponent } = match;
  if (!question) return null;

  const notice = myAnswer !== null
    ? "Ai răspuns. Se așteaptă adversarul."
    : opponent.answered ? "Adversarul a răspuns. Grăbește-te!" : null;

  return (
    <div className="game-question-wrap">
      <div className="game-status">
        <span className={notice ? "game-notice" : undefined} role="status">
          {notice ?? `Întrebarea ${question.index + 1} / ${question.total}`}
        </span>
        <span>{Math.ceil(msLeft / 1000)}s</span>
      </div>
      <div className="game-timer">
        <div className="game-timer-bar" style={{ width: `${(msLeft / (match.msTotal || 1)) * 100}%` }} />
      </div>
      {question.image && <Picture image={question.image} />}
      <p className="game-question-text">{question.text}</p>
      <div className="game-options">
        {question.options.map((option) => (
          <button
            key={option}
            type="button"
            className={`game-option ${myAnswer === option ? "selected" : ""}`}
            onClick={() => onAnswer(question.index, option)}
            disabled={!canAnswer || myAnswer !== null}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

function RoundResult({ match }: { match: MatchView }) {
  const { result, question, myAnswer } = match;
  if (!result || !question) return null;
  const verdict =
    myAnswer === null ? "Nu ai răspuns la timp" : myAnswer === result.correctAnswer ? "Corect!" : "Greșit";
  return (
    <div className="game-round-result" role="status">
      <p className="round-verdict">{verdict}</p>
      {result.image && <Picture image={result.image} />}
      <p className="round-correct-label">Răspuns corect:</p>
      <p className="round-correct-answer">{result.correctAnswer}</p>
      {result.explanation && <p className="round-explanation">{result.explanation}</p>}
      <div className="round-points">
        <span>Tu: +{result.myPoints} pct</span>
        <span>Adversar: +{result.opponentPoints} pct</span>
      </div>
    </div>
  );
}

const OUTCOME_TEXT = { won: "Ai câștigat! 🏆", lost: "Ai pierdut.", draw: "Egalitate!" };

/** „19 puncte”, dar „20 de puncte”. */
function points(count: number): string {
  if (count === 1) return "1 punct";
  const rest = count % 100;
  return count !== 0 && (rest === 0 || rest >= 20) ? `${count} de puncte` : `${count} puncte`;
}

type Final = NonNullable<MatchView["final"]>;

function GameOver({ match }: { match: MatchView }) {
  const { final, me, opponent } = match;
  if (!final) return null;
  const { outcome, leftEarly, review } = final;
  return (
    <div className="game-layout">
      <div className="game-over">
        <h2 className="game-over-title" role="status">{OUTCOME_TEXT[outcome]}</h2>
        {leftEarly && (
          <p className="game-over-note">
            {leftEarly === "me" ? "Ai ieșit din meci, iar cine iese pierde." : "Adversarul a ieșit din meci."}
          </p>
        )}
        <div className="game-over-scores">
          <FinalRow name="Tu" player={me} correct={final.myCorrect} total={review.length} winner={outcome === "won"} />
          <FinalRow
            name={opponent.displayName}
            player={opponent}
            correct={final.opponentCorrect}
            total={review.length}
            winner={outcome === "lost"}
          />
        </div>
        {me.score > 0 && <Reward final={final} score={me.score} county={opponent.county} />}
        {review.length > 0 && <Review final={final} />}
        <div className="game-over-actions">
          <Link to="/lobby" className="button-link">Înapoi în lobby</Link>
        </div>
      </div>
    </div>
  );
}

function FinalRow({ name, player, correct, total, winner }: {
  name: string;
  player: MatchPlayer;
  correct: number;
  total: number;
  winner: boolean;
}) {
  return (
    <div className={`game-over-player ${winner ? "winner" : ""}`}>
      <span>
        {name}
        <small>{correct} din {total} corecte</small>
      </span>
      <span>{player.score} pct</span>
    </div>
  );
}

/** Cât intră în cont și de ce. */
function Reward({ final, score, county }: { final: Final; score: number; county: string | null }) {
  if (final.saved === "failed") return <p className="game-over-note">XP-ul nu s-a putut salva.</p>;
  return (
    <div className="game-over-reward">
      <p className="game-over-xp">
        {final.saved === "saved" ? `+${final.xp} XP în contul tău` : "Se salvează XP-ul…"}
      </p>
      <p className="game-over-note">
        {final.outcome === "lost"
          ? `Ai strâns ${points(score)}. La înfrângere păstrezi jumătate; cu o victorie luai +${score} XP.`
          : `Ai strâns ${points(score)} și le păstrezi pe toate.`}
      </p>
      {final.saved === "saved" && final.xp > 0 && (
        <p className="game-over-note">
          {county
            ? `Pe hartă, influența ta a crescut cu ${final.xp} XP: ${countyByCode(county)?.name}.`
            : "Adversarul nu și-a ales baza, așa că harta nu se schimbă."}
        </p>
      )}
    </div>
  );
}

function Review({ final }: { final: Final }) {
  return (
    <details className="game-review">
      <summary>Vezi răspunsurile</summary>
      <ol>
        {final.review.map(({ text, correctAnswer, myAnswer, lesson }, i) => {
          const correct = myAnswer === correctAnswer;
          return (
            <li key={i}>
              <p>{text}</p>
              <p className={correct ? "is-correct" : "is-wrong"}>
                {correct ? `✓ ${correctAnswer}` : `✗ ${myAnswer ?? "Nu ai răspuns"}`}
              </p>
              {!correct && <p className="is-correct">Corect: {correctAnswer}</p>}
              {lesson && <Link to={lesson.path}>Vezi lecția „{lesson.title}”</Link>}
            </li>
          );
        })}
      </ol>
    </details>
  );
}
