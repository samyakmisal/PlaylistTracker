import { Cloud, X } from "lucide-react";
import ketchupLogo from "../logos/ketchup-logo.png";

export default function AuthPromptToast({ visible, onSignIn, onSignUp, onDismiss }) {
  if (!visible) return null;

  return (
    <aside
      className="auth-prompt-toast"
      role="region"
      aria-label="Save your progress"
    >
      <button
        type="button"
        className="auth-prompt-close"
        onClick={onDismiss}
        aria-label="Dismiss sign in reminder"
      >
        <X size={14} />
      </button>

      <div className="auth-prompt-top">
        <div className="auth-prompt-icon-wrap">
          <img
            src={ketchupLogo}
            alt=""
            className="auth-prompt-logo"
            width="36"
            height="36"
          />
          <span className="auth-prompt-badge" aria-hidden="true">
            <Cloud size={10} />
          </span>
        </div>

        <div className="auth-prompt-copy">
          <strong>Save &amp; sync your progress</strong>
          <span>
            Sign in to load your saved playlists and keep streaks backed up
            everywhere.
          </span>
        </div>
      </div>

      <div className="auth-prompt-actions">
        <button type="button" className="btn sm" onClick={onSignIn} style={{ flex: 1 }}>
          Sign in
        </button>
        <button
          type="button"
          className="btn secondary sm"
          onClick={onSignUp}
          style={{ flex: 1 }}
        >
          Create account
        </button>
      </div>
    </aside>
  );
}
