import { Component } from "react";
import { Home, RefreshCw } from "lucide-react";
import ketchupLogo from "../logos/ketchup-logo.png";

export function ErrorScreen({
  title = "Something got spilled",
  message = "We hit an unexpected hiccup while loading this page. Give it another try — your playlists and progress are safe.",
  actionLabel = "Try again",
  onAction,
  secondaryLabel = "Go home",
  onSecondary,
}) {
  return (
    <div className="error-page" role="alert">
      <div className="error-card">
        <img
          src={ketchupLogo}
          alt="Ketchup"
          className="error-logo"
          width="88"
          height="88"
        />
        <h2>{title}</h2>
        <p>{message}</p>
        <div className="error-actions">
          {onAction && (
            <button type="button" className="btn" onClick={onAction}>
              <RefreshCw size={15} /> {actionLabel}
            </button>
          )}
          {onSecondary && (
            <button
              type="button"
              className="btn secondary"
              onClick={onSecondary}
            >
              <Home size={15} /> {secondaryLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(err) {
    console.error("Ketchup runtime error:", err);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  handleHome = () => {
    this.setState({ hasError: false });
    try {
      localStorage.setItem("dsa-tracker-v2-active-playlist", "library");
    } catch {
      // Ignore
    }
    window.location.href = "/";
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorScreen
          title="Oops — something spilled"
          message="Ketchup ran into a small snag while rendering. Refresh the page and you'll be right back on track."
          actionLabel="Reload Ketchup"
          onAction={this.handleReload}
          secondaryLabel="Back to home"
          onSecondary={this.handleHome}
        />
      );
    }
    return this.props.children;
  }
}
