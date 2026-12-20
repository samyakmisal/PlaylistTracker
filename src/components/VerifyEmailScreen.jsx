import { useCallback, useEffect, useState } from "react";
import { sendEmailVerification } from "firebase/auth";
import {
  AlertCircle,
  CheckCircle2,
  LogOut,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import ketchupLogo from "../logos/ketchup-logo.png";
import { friendlyAuthError } from "../lib/firebase";

const RESEND_COOLDOWN_SEC = 60;

export default function VerifyEmailScreen({ user, onVerified, onSignOut }) {
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const checkVerified = useCallback(
    async ({ silent = false } = {}) => {
      if (!user) return;
      if (!silent) {
        setChecking(true);
        setError("");
        setStatus("");
      }
      try {
        await user.reload();
        if (user.emailVerified) {
          onVerified(user);
        } else if (!silent) {
          setError(
            "Not verified yet. Open the link in your inbox (or spam folder), then tap again."
          );
        }
      } catch (err) {
        if (!silent) setError(friendlyAuthError(err));
      } finally {
        if (!silent) setChecking(false);
      }
    },
    [user, onVerified]
  );

  // Automatically detect verification when the user switches back from their email tab
  useEffect(() => {
    const onFocus = () => checkVerified({ silent: true });
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [checkVerified]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const handleResend = async () => {
    if (!user || cooldown > 0) return;
    setResending(true);
    setError("");
    setStatus("");
    try {
      await sendEmailVerification(user);
      setCooldown(RESEND_COOLDOWN_SEC);
      setStatus("A fresh verification link is on its way to your inbox.");
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <div
      className="modal-backdrop auth-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-email-title"
    >
      <div className="auth-card auth-card-compact verify-card">
        <div className="auth-brand-row" style={{ paddingRight: 0 }}>
          <img
            src={ketchupLogo}
            alt="Ketchup logo"
            className="auth-logo-compact"
            width="46"
            height="46"
          />
          <div className="auth-brand-copy">
            <h2 id="verify-email-title">Verify your email</h2>
            <p className="auth-tagline-compact">One quick click to unlock Ketchup</p>
          </div>
        </div>

        <div className="verify-icon-wrap" aria-hidden="true">
          <MailCheck size={28} />
        </div>

        <p className="verify-text">
          We sent a verification link to{" "}
          <strong className="verify-email">{user?.email}</strong>. Click it to
          confirm it&apos;s really you — this screen unlocks automatically.
        </p>

        <p className="verify-hint">
          Can&apos;t see it? Check your spam or promotions folder.
        </p>

        {error && (
          <div className="alert error auth-alert" role="alert">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}
        {status && (
          <div className="alert success auth-alert" role="status">
            <CheckCircle2 size={15} />
            <span>{status}</span>
          </div>
        )}

        <div className="verify-actions">
          <button
            type="button"
            className="btn full auth-submit-btn"
            onClick={() => checkVerified({ silent: false })}
            disabled={checking}
          >
            <RefreshCw size={15} className={checking ? "spin" : ""} />
            {checking ? "Checking…" : "I've verified — continue"}
          </button>

          <button
            type="button"
            className="btn secondary full auth-google-btn"
            onClick={handleResend}
            disabled={resending || cooldown > 0}
          >
            {resending
              ? "Sending…"
              : cooldown > 0
              ? `Resend link in ${cooldown}s`
              : "Resend verification email"}
          </button>
        </div>

        <div className="auth-footer-compact">
          <button
            type="button"
            className="link-btn muted"
            onClick={onSignOut}
            style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
          >
            <LogOut size={13} /> Use a different account
          </button>
        </div>
      </div>
    </div>
  );
}
