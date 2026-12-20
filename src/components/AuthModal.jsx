import { useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  updateProfile,
} from "firebase/auth";
import { AlertCircle, CheckCircle2, Eye, EyeOff, X } from "lucide-react";
import ketchupLogo from "../logos/ketchup-logo.png";
import {
  auth,
  friendlyAuthError,
  googleProvider,
  isFirebaseConfigured,
} from "../lib/firebase";

function GoogleIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export default function AuthModal({ open, onClose, onSkipGuest, canClose }) {
  const [mode, setMode] = useState("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setNotice("");
    setShowPassword(false);
    const onKey = (e) => {
      if (e.key === "Escape" && canClose) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, canClose, onClose]);

  if (!open) return null;

  const switchMode = (next) => {
    setMode(next);
    setError("");
    setNotice("");
  };

  const handleGoogle = async () => {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      setError(
        "Sign-in is temporarily unavailable right now. You can continue without an account on this device."
      );
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await signInWithPopup(auth, googleProvider);
      onClose();
    } catch (err) {
      const code = err?.code || "";
      if (
        code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment"
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setError(friendlyAuthError(redirectErr));
        }
      } else {
        setError(friendlyAuthError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isFirebaseConfigured || !auth) {
      setError(
        "Sign-in is temporarily unavailable right now. Please try again shortly or continue as a guest."
      );
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "signin") {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        onClose();
      } else if (mode === "signup") {
        const cred = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        const trimmedName = name.trim();
        if (trimmedName) {
          await updateProfile(cred.user, { displayName: trimmedName });
        }
        try {
          await sendEmailVerification(cred.user);
        } catch (verifyErr) {
          console.error("Could not send verification email:", verifyErr);
        }
        onClose();
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice(
          "Reset link sent! Check your inbox (and spam folder)."
        );
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="modal-backdrop auth-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && canClose) onClose();
      }}
    >
      <div className="auth-card auth-card-compact">
        {canClose && (
          <button
            type="button"
            className="auth-close-btn"
            onClick={onClose}
            aria-label="Close sign in dialog"
          >
            <X size={17} />
          </button>
        )}

        {/* Compact horizontal brand header so everything fits cleanly on one screen */}
        <div className="auth-brand-row">
          <img
            src={ketchupLogo}
            alt="Ketchup logo"
            className="auth-logo-compact"
            width="48"
            height="48"
          />
          <div className="auth-brand-copy">
            <h2 id="auth-modal-title">
              Welcome to <span className="brand-wordmark-accent">Ketchup</span>
            </h2>
            <p className="auth-tagline-compact">
              {mode === "reset"
                ? "Reset your password"
                : "Catch up on all your playlists"}
            </p>
          </div>
        </div>

        {mode !== "reset" && (
          <>
            <div className="auth-tabs auth-tabs-compact" role="tablist" aria-label="Account mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                className={`auth-tab ${mode === "signin" ? "active" : ""}`}
                onClick={() => switchMode("signin")}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                className={`auth-tab ${mode === "signup" ? "active" : ""}`}
                onClick={() => switchMode("signup")}
              >
                Create account
              </button>
            </div>

            <button
              type="button"
              className="btn google full auth-google-btn"
              onClick={handleGoogle}
              disabled={busy}
            >
              <GoogleIcon />
              Continue with Google
            </button>

            <div className="auth-divider auth-divider-compact">or with email</div>
          </>
        )}

        {error && (
          <div className="alert error auth-alert" role="alert">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="alert success auth-alert" role="status">
            <CheckCircle2 size={15} />
            <span>{notice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form-compact">
          {mode === "signup" && (
            <div className="field-compact">
              <label htmlFor="auth-name">
                Name <span className="label-optional">(optional)</span>
              </label>
              <input
                id="auth-name"
                type="text"
                className="input auth-input"
                autoComplete="name"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}

          <div className="field-compact">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              className="input auth-input"
              autoComplete="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {mode !== "reset" && (
            <div className="field-compact">
              <div className="label-row">
                <label htmlFor="auth-password">Password</label>
                {mode === "signin" && (
                  <button
                    type="button"
                    className="link-btn"
                    style={{ fontSize: 12 }}
                    onClick={() => switchMode("reset")}
                  >
                    Forgot?
                  </button>
                )}
              </div>
              <div className="password-wrap">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  className="input auth-input"
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  placeholder={
                    mode === "signup" ? "At least 6 characters" : "Your password"
                  }
                  minLength={mode === "signup" ? 6 : undefined}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="pw-toggle-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          <button type="submit" className="btn full auth-submit-btn" disabled={busy}>
            {busy
              ? "Please wait…"
              : mode === "signin"
              ? "Sign in"
              : mode === "signup"
              ? "Create Account"
              : "Send Reset Link"}
          </button>
        </form>

        <div className="auth-footer-compact">
          {mode === "reset" ? (
            <button
              type="button"
              className="link-btn"
              onClick={() => switchMode("signin")}
            >
              ← Back to sign in
            </button>
          ) : (
            <button
              type="button"
              className="link-btn muted"
              onClick={onSkipGuest}
            >
              Continue without login (this device only)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
