import { useEffect, useState } from "react";

const TAGLINES = [
  "Consistency turns big playlists into finished goals.",
  "One video a day keeps the Watch Later guilt away.",
  "Discipline is pressing play when motivation snoozes.",
  "Small daily reps always beat weekend cramming.",
  "Show up today. Future you will thank you.",
  "Squeezing out every video and duration for you…",
];

const EXIT_ANIM_MS = 420;

export default function ImportOverlay({
  active,
  label = "Importing your playlist…",
}) {
  const [rendered, setRendered] = useState(active);
  const [closing, setClosing] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState(0);

  useEffect(() => {
    if (active) {
      setRendered(true);
      setClosing(false);
      setQuoteIdx(Math.floor(Math.random() * TAGLINES.length));
      return;
    }
    if (!rendered) return;
    setClosing(true);
    const t = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, EXIT_ANIM_MS);
    return () => window.clearTimeout(t);
  }, [active, rendered]);

  useEffect(() => {
    if (!rendered || closing) return;
    const id = window.setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % TAGLINES.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, [rendered, closing]);

  if (!rendered) return null;

  return (
    <div
      className={`import-overlay${closing ? " is-closing" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="import-card">
        <div className="ketchup-anim" aria-hidden="true">
          <div className="ketchup-bottle">
            <svg width="88" height="106" viewBox="0 0 88 106" fill="none">
              <g className="bottle-body">
                <line
                  x1="68"
                  y1="14"
                  x2="77"
                  y2="6"
                  stroke="#a78bfa"
                  strokeWidth="4"
                  strokeLinecap="round"
                  className="bottle-dash"
                />
                <line
                  x1="74"
                  y1="24"
                  x2="84"
                  y2="21"
                  stroke="#a78bfa"
                  strokeWidth="4"
                  strokeLinecap="round"
                  className="bottle-dash d2"
                />
                <rect
                  x="24"
                  y="14"
                  width="38"
                  height="58"
                  rx="14"
                  fill="url(#ketchupGrad)"
                />
                <rect
                  x="30"
                  y="22"
                  width="6"
                  height="32"
                  rx="3"
                  fill="rgba(255,255,255,0.34)"
                />
                <rect
                  x="31"
                  y="31"
                  width="24"
                  height="20"
                  rx="6"
                  fill="#f5efff"
                />
                <path
                  d="M40 36.5l8.5 4.5-8.5 4.5v-9z"
                  fill="#ef4444"
                />
                <rect
                  x="31"
                  y="68"
                  width="24"
                  height="10"
                  rx="4"
                  fill="#f5efff"
                />
                <rect
                  x="37"
                  y="76"
                  width="12"
                  height="6"
                  rx="2"
                  fill="#e5ddf7"
                />
              </g>
              <defs>
                <linearGradient
                  id="ketchupGrad"
                  x1="24"
                  y1="14"
                  x2="62"
                  y2="72"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor="#ff3b3b" />
                  <stop offset="1" stopColor="#b91c1c" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          <div className="ketchup-stream" />

          <div className="ketchup-puddle-card">
            <div className="ketchup-card-row">
              <span className="k-dot" />
              <span className="k-bar" />
            </div>
            <div className="ketchup-card-row">
              <span className="k-dot" />
              <span className="k-bar short" />
            </div>
            <div className="ketchup-fill-track">
              <div className="ketchup-fill-bar" />
            </div>
          </div>
        </div>

        <h3 className="import-title">{label}</h3>
        <p className="import-tagline" key={quoteIdx}>
          “{TAGLINES[quoteIdx]}”
        </p>
        <span className="muted" style={{ fontSize: 12 }}>
          Fetching titles, thumbnails &amp; exact durations
        </span>
      </div>
    </div>
  );
}
