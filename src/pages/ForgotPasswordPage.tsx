import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import CaptchaWidget from "../components/CaptchaWidget";
import { useCaptcha } from "../hooks/useCaptcha";
import { describeAuthError } from "../lib/authErrors";
import { getAuthConfirmRedirectTo } from "../lib/authOrigin";
import { supabase } from "../lib/supabase";

const COOLDOWN_SECONDS = 60;

/**
 * „Am uitat parola”. Textele sunt aceleași indiferent dacă adresa are cont,
 * ca să nu dezvăluim ce adrese sunt înregistrate.
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [resent, setResent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  /** Când s-a trimis ultima cerere acceptată, pe adresă. */
  const sentAt = useRef(new Map<string, number>());
  const captcha = useCaptcha();

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [secondsLeft]);

  /** Întoarce true doar dacă Supabase a acceptat cererea. */
  async function requestLink(address: string): Promise<boolean> {
    setError(null);
    setResent(false);
    setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      address,
      {
        redirectTo: getAuthConfirmRedirectTo(),
        captchaToken: captcha.captchaToken,
      },
    );
    setLoading(false);
    captcha.reset();

    if (resetError) {
      setError(describeAuthError(resetError, "resend"));
      return false;
    }
    sentAt.current.set(address.toLowerCase(), Date.now());
    setSecondsLeft(COOLDOWN_SECONDS);
    return true;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const address = email.trim();

    // Aceeași adresă, retrimisă prea devreme: Supabase ar refuza-o doar dacă
    // are cont. Revenim la ecranul ei, cu numărătoarea rămasă.
    const last = sentAt.current.get(address.toLowerCase());
    const wait = last
      ? COOLDOWN_SECONDS - Math.floor((Date.now() - last) / 1000)
      : 0;
    if (wait > 0) {
      setError(null);
      setSecondsLeft(wait);
      setSentTo(address);
      return;
    }

    if (await requestLink(address)) setSentTo(address);
  }

  async function handleResend(address: string) {
    if (await requestLink(address)) setResent(true);
  }

  function handleChangeAddress() {
    setSentTo(null);
    setSecondsLeft(0);
    setResent(false);
    setError(null);
  }

  if (sentTo) {
    return (
      <section className="page page-center">
        <div className="auth-card">
          <h1>Verifică-ți emailul</h1>
          <p className="auth-hint">
            Adresa introdusă: <strong className="auth-address">{sentTo}</strong>
            <br />
            Dacă există un cont cu acest email, vei primi un link de resetare.
            Verifică și folderul Spam.
          </p>
          <div className="auth-resend">
            {captcha.enabled && <CaptchaWidget {...captcha.widgetProps} />}
            <button
              type="button"
              className="auth-link-button auth-link-button-tall"
              onClick={() => void handleResend(sentTo)}
              disabled={loading || secondsLeft > 0 || !captcha.ready}
            >
              {loading
                ? "Se trimite…"
                : secondsLeft > 0
                  ? `Retrimite linkul (${secondsLeft}s)`
                  : "Retrimite linkul"}
            </button>
            {resent && (
              <p className="auth-info">
                Am trimis din nou cererea. Folosește linkul din ultimul email
                primit.
              </p>
            )}
            {error && <p className="auth-error">{error}</p>}
            <button
              type="button"
              className="auth-link-button auth-link-button-tall"
              onClick={handleChangeAddress}
              disabled={loading}
            >
              Ai greșit adresa? Schimb-o
            </button>
          </div>
          <p className="auth-footer">
            <Link to="/login" className="auth-link">
              Înapoi la login
            </Link>
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="page page-center">
      <div className="auth-card">
        <h1>Am uitat parola</h1>
        <p className="auth-hint">
          Introdu emailul contului. Îți trimitem un link de resetare (valid o
          perioadă scurtă).
        </p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-label">
            Email
            <input
              type="email"
              className="auth-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              autoFocus
            />
          </label>
          {captcha.enabled && <CaptchaWidget {...captcha.widgetProps} />}
          {error && <p className="auth-error">{error}</p>}
          <button
            type="submit"
            className="auth-submit"
            disabled={loading || !captcha.ready}
          >
            {loading ? "Se trimite…" : "Trimite link de resetare"}
          </button>
        </form>
        <p className="auth-footer">
          <Link to="/login" className="auth-link">
            Înapoi la login
          </Link>
        </p>
      </div>
    </section>
  );
}
