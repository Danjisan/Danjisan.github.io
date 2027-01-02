import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { countyByCode } from "../content/romania/counties";
import { useAuth } from "../hooks/useAuth";
import { LIVE_URL } from "../lib/live/client";
import {
  QUIZ_CATEGORIES,
  QUIZ_QUESTION_COUNTS,
  type OpenSession,
  type QuizConfig,
  type UserRole,
} from "../lib/live/protocol";
import { useLobby } from "../lib/live/useLobby";
import { supabase } from "../lib/supabase";
import FirstMatch from "./online/FirstMatch";
import { useFirstMatch } from "./online/useFirstMatch";

const TryQuestion = lazy(() => import("./online/TryQuestion"));
const Practice = lazy(() => import("./online/Practice"));
const LobbyMap = lazy(() => import("./online/LobbyMap"));

const HOST_LABELS: Record<UserRole, string> = {
  admin: "Un admin",
  profesor: "Un profesor",
  parinte: "Un părinte",
  elev: "Un elev",
  anonim: "Un jucător",
};

export default function LobbyPage() {
  return LIVE_URL ? <LobbyGate /> : <LobbyInProgress />;
}

function LobbyInProgress() {
  return (
    <section className="page lobby-gate">
      <div className="lobby-gate-card">
        <h1>Lumea Online</h1>
        <p className="lobby-gate-label">În lucru</p>
        <p className="lobby-gate-lead">
          Refacem quizurile live, așa că acum nu se poate juca. Până le
          deschidem, te așteptăm la lecții.
        </p>
        <div className="lobby-gate-actions">
          <Link to="/lectii" className="button-link">
            Mergi la Lumea Lecțiilor
          </Link>
        </div>
      </div>
    </section>
  );
}

function LobbyGate() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const [tried, setTried] = useState(false);

  if (loading) {
    return (
      <section className="page lobby-gate">
        <p className="lobby-gate-status">Se încarcă…</p>
      </section>
    );
  }
  if (user) return <Lobby userId={user.id} home={profile?.county_code ?? null} homeSchool={profile?.school_code ?? null} onProfile={refreshProfile} />;

  return (
    <section className="page lobby-gate">
      <div className="lobby-gate-card">
        <h1>Lumea Online</h1>
        <p className="lobby-gate-lead">
          Te întreci la întrebări, live, cu un alt jucător. Încearcă una acum,
          fără cont.
        </p>
        <Suspense fallback={<div className="try-question-loading" />}>
          <TryQuestion onAnswered={() => setTried(true)} />
        </Suspense>
        {tried && (
          <>
            <p className="lobby-gate-label">Așa arată un meci, doar că ai și un adversar:</p>
            <ol className="lobby-gate-steps">
              <li>Răspundeți amândoi la aceleași întrebări, contra cronometru.</li>
              <li>Punctele strânse devin XP în contul tău.</li>
              <li>Cu XP-ul luminezi pe harta României județele adversarilor.</li>
            </ol>
          </>
        )}
        <div className="lobby-gate-actions">
          <Link to="/register?next=/lobby" className="button-link">
            Creează cont
          </Link>
          <Link to="/login?next=/lobby" className="lobby-gate-login">
            Am deja cont
          </Link>
        </div>
      </div>
    </section>
  );
}

function Lobby({ userId, home, homeSchool, onProfile }: {
  userId: string;
  home: string | null;
  homeSchool: string | null;
  onProfile: () => Promise<void>;
}) {
  const {
    status, lobby, matchId, sessionGone, practice, createSession, cancelSession, joinSession, renew, askPractice, answerPractice, stopPractice,
  } = useLobby(userId);
  const [createOpen, setCreateOpen] = useState(false);
  const firstMatch = useFirstMatch(userId);
  const list = useRef<HTMLDivElement>(null);
  const open = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const { mine, host } of lobby?.sessions ?? []) {
      if (!mine && host.county) counts[host.county] = (counts[host.county] ?? 0) + 1;
    }
    return counts;
  }, [lobby]);

  async function saveHome(code: string, school: string | null) {
    const { error } = await supabase.from("user_profiles").update({ county_code: code, school_code: school, school_id: null }).eq("id", userId);
    if (error) return false;
    await onProfile();
    renew();
    return true;
  }

  if (matchId) return practice ? <MatchFound id={matchId} /> : <Navigate to={`/joc/${matchId}`} />;

  const mine = lobby?.sessions.find((s) => s.mine);
  const waiting = lobby?.sessions.find((s) => !s.mine);
  const others = lobby?.sessions.filter((s) => !s.mine) ?? [];
  const firstChoice = Boolean(home && firstMatch && lobby && !mine && !createOpen && !practice);
  const join = (id: string) => {
    stopPractice();
    joinSession(id);
  };

  return (
    <div className="lobby-layout">
      <div className="lobby-header">
        <h1>Lumea Online</h1>
        <span className={`lobby-status ${status === "online" ? "online" : "offline"}`} role="status">
          {status === "online" ? "conectat" : status === "connecting" ? "se conectează…" : "deconectat"}
        </span>
        {lobby && <span className="lobby-online-count">{lobby.online} online</span>}
        {lobby && (
          <div className="lobby-actions">
            {!mine && !createOpen && (
              // Cât îi arătăm primii pași, butonul lor e cel principal
              <button className={home && !firstMatch ? "btn-primary" : "btn-secondary"} onClick={() => setCreateOpen(true)}>
                + Creează sesiune
              </button>
            )}
            {!practice && !mine && !firstChoice && (
              <button className="btn-secondary" onClick={() => askPractice(null)}>Exersează</button>
            )}
          </div>
        )}
      </div>

      {status === "signed_out" && (
        <p className="form-error" role="alert">
          Contul tău nu mai e conectat. <Link to="/login?next=/lobby">Intră din nou</Link>.
        </p>
      )}
      {status === "outdated" && (
        <p className="form-error" role="alert">
          Pagina e veche. Reîncarc-o ca să joci.
        </p>
      )}
      {sessionGone && (
        <p className="form-error" role="alert">
          Sesiunea nu mai e liberă. Alege alta.
        </p>
      )}

      {createOpen && lobby && !mine && (
        <CreateSession
          onCreate={(config) => {
            createSession(config);
            setCreateOpen(false);
          }}
          onCancel={() => setCreateOpen(false)}
        />
      )}

      {firstChoice && (
        <FirstMatch
          waiting={waiting && <SessionConfig config={waiting.config} />}
          onPlay={() => (waiting ? join(waiting.id) : createSession({ questionCount: 5, category: null }))}
          onPractice={() => askPractice(null)}
        />
      )}

      {mine && (
        <div className="lobby-session-card lobby-session-card--mine">
          <div className="lobby-session-info">
            <span className="lobby-host">Aștepți un adversar…</span>
            <SessionConfig config={mine.config} />
          </div>
          <button className="btn-secondary btn-sm" onClick={cancelSession}>
            Renunță
          </button>
          {!practice && (
            <button className="btn-primary btn-sm" onClick={() => askPractice(mine.config.category)}>
              Exersează până vine
            </button>
          )}
          <p className="lobby-config lobby-wait-hint">
            Ține pagina deschisă, altfel quizul se închide. Nu vine nimeni? Cheamă un prieten pe colabme.eu sau{" "}
            <Link to="/lectii">încearcă o lecție</Link> și revino.
          </p>
        </div>
      )}

      <Suspense fallback={<div className="lobby-map-loading" />}>
        {practice ? (
          <Practice practice={practice} online={status === "online"} waiting={Boolean(mine)} onAsk={askPractice} onAnswer={answerPractice} onStop={stopPractice} />
        ) : (
        <LobbyMap userId={userId} home={home} homeSchool={homeSchool} open={open} onQuizzes={() => list.current?.scrollIntoView({ block: "center" })} onHome={saveHome} />
        )}
      </Suspense>

      {lobby && (
        <div className="lobby-sessions" ref={list}>
          <h2>Quizuri deschise</h2>
          {others.map((s) => (
            <SessionCard key={s.id} session={s} onJoin={() => join(s.id)} />
          ))}
          {others.length === 0 && (
            <p className="lobby-empty">
              {mine
                ? "Niciun alt quiz deschis acum."
                : "Nu e nicio sesiune deschisă. Pornește tu una!"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Exersai și a venit adversarul: îți spune, apoi intri în meci. */
function MatchFound({ id }: { id: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 1500);
    return () => clearTimeout(timer);
  }, []);
  if (ready) return <Navigate to={`/joc/${id}`} />;
  return (
    <div className="game-center">
      <p className="game-countdown-label" role="alert">A intrat un adversar!</p>
    </div>
  );
}

function SessionCard({ session, onJoin }: { session: OpenSession; onJoin: () => void }) {
  const { role, school, county } = session.host;
  const place = [school, countyByCode(county)?.name].filter(Boolean).join(", ");
  return (
    <div className="lobby-session-card">
      <div className="lobby-session-info">
        <span className="lobby-host">{HOST_LABELS[role]}</span>
        {place && <span className="lobby-config">{place}</span>}
        <SessionConfig config={session.config} />
      </div>
      <button className="btn-primary btn-sm" onClick={onJoin}>
        Intră
      </button>
    </div>
  );
}

function SessionConfig({ config }: { config: QuizConfig }) {
  // „20 de întrebări”, dar „15 întrebări”.
  const count = config.questionCount >= 20 ? `${config.questionCount} de` : config.questionCount;
  return (
    <span className="lobby-config">
      {config.category ?? "Toate categoriile"} · {count} întrebări
    </span>
  );
}

function CreateSession({ onCreate, onCancel }: {
  onCreate: (config: QuizConfig) => void;
  onCancel: () => void;
}) {
  const [config, setConfig] = useState<QuizConfig>({ questionCount: 10, category: null });
  return (
    <form
      className="lobby-create-form"
      onSubmit={(e) => {
        e.preventDefault();
        onCreate(config);
      }}
    >
      <h3>Sesiune nouă</h3>
      <label>
        Categorie
        <select
          className="auth-select"
          value={config.category ?? ""}
          onChange={(e) =>
            setConfig({ ...config, category: QUIZ_CATEGORIES.find((c) => c === e.target.value) ?? null })
          }
        >
          <option value="">Toate categoriile</option>
          {QUIZ_CATEGORIES.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </select>
      </label>
      <label>
        Număr întrebări
        <select
          className="auth-select"
          value={config.questionCount}
          onChange={(e) =>
            setConfig({
              ...config,
              questionCount: QUIZ_QUESTION_COUNTS.find((n) => n === Number(e.target.value)) ?? 10,
            })
          }
        >
          {QUIZ_QUESTION_COUNTS.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <div className="lobby-create-actions">
        <button type="submit" className="btn-primary">
          Pornește
        </button>
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Anulează
        </button>
      </div>
    </form>
  );
}
