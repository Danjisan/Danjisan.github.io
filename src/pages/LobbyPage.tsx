import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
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
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <section className="page lobby-gate">
        <p className="lobby-gate-status">Se încarcă…</p>
      </section>
    );
  }
  if (user) return <Lobby userId={user.id} />;

  return (
    <section className="page lobby-gate">
      <div className="lobby-gate-card">
        <h1>Lumea Online</h1>
        <p className="lobby-gate-lead">
          Aici joci live, cu alți oameni. Intri într-o sesiune de întrebări
          sau pornești una, și rămâi cu numele și rezultatul tău.
        </p>
        <p className="lobby-gate-label">Ca să intri, îți trebuie un cont:</p>
        <ol className="lobby-gate-steps">
          <li>Creează un cont — elev, profesor sau părinte.</li>
          <li>După login ajungi înapoi pe pagina asta.</li>
          <li>Pornești o sesiune nouă sau intri într-una deja deschisă.</li>
        </ol>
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

function Lobby({ userId }: { userId: string }) {
  const { status, lobby, matchId, sessionGone, createSession, cancelSession, joinSession } =
    useLobby(userId);
  const [createOpen, setCreateOpen] = useState(false);

  if (matchId) return <Navigate to={`/joc/${matchId}`} />;

  const mine = lobby?.sessions.find((s) => s.mine);
  const others = lobby?.sessions.filter((s) => !s.mine) ?? [];

  return (
    <div className="lobby-layout">
      <div className="lobby-header">
        <h1>Lumea Online</h1>
        <span className={`lobby-status ${status === "online" ? "online" : "offline"}`} role="status">
          {status === "online" ? "conectat" : status === "connecting" ? "se conectează…" : "deconectat"}
        </span>
        {lobby && <span className="lobby-online-count">{lobby.online} online</span>}
        {lobby && !mine && !createOpen && (
          <button className="btn-primary" onClick={() => setCreateOpen(true)}>
            + Creează sesiune
          </button>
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

      {lobby && (
        <div className="lobby-sessions">
          {mine && (
            <div className="lobby-session-card lobby-session-card--mine">
              <div className="lobby-session-info">
                <span className="lobby-host">Aștepți un adversar…</span>
                <SessionConfig config={mine.config} />
              </div>
              <button className="btn-secondary btn-sm" onClick={cancelSession}>
                Renunță
              </button>
            </div>
          )}
          {others.map((s) => (
            <SessionCard key={s.id} session={s} onJoin={() => joinSession(s.id)} />
          ))}
          {others.length === 0 && (
            <p className="lobby-empty">
              {mine
                ? "Sesiunea ta se vede în lobby cât timp pagina rămâne deschisă."
                : "Nu e nicio sesiune deschisă. Pornește tu una!"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function SessionCard({ session, onJoin }: { session: OpenSession; onJoin: () => void }) {
  const { role, school } = session.host;
  return (
    <div className="lobby-session-card">
      <div className="lobby-session-info">
        <span className="lobby-host">{HOST_LABELS[role]}</span>
        {school && <span className="lobby-config">{school}</span>}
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
