import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Gauge,
  Hourglass,
  Play,
  Target,
  TrendingUp,
} from "lucide-react";
import { SPEED_PRESETS } from "../lib/playlists";
import { formatMinutes } from "../lib/progress";

function formatSpeed(s) {
  return `${s}x`;
}

export default function StatsDashboard({
  stats,
  playlistId,
  onPlayVideo,
  onGoalChange,
  onSpeedChange,
  onJumpToNext,
}) {
  const pct = Math.round(stats.percent);
  const formattedDate = stats.goalDate.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const isAccelerated = stats.speed !== 1;

  return (
    <>
      <section className="card" aria-label="Progress overview">
        <div className="dashboard-top">
          <div
            className="ring"
            style={{ "--p": stats.percent }}
            role="img"
            aria-label={`${pct}% of playlist completed`}
          >
            <div className="ring-inner">
              <div>
                <strong>{pct}%</strong>
                <small>done</small>
              </div>
            </div>
          </div>

          <div className="stats-grid">
            <div className="stat-tile">
              <small>
                <CheckCircle2 size={14} /> Videos done
              </small>
              <strong>
                {stats.doneCount} / {stats.totalCount}
              </strong>
            </div>
            <div className="stat-tile">
              <small>
                <Clock size={14} /> Watched
              </small>
              <strong>{formatMinutes(stats.watchedMin)}</strong>
            </div>
            <div className="stat-tile">
              <small>
                <Hourglass size={14} /> Remaining
              </small>
              <strong>
                {formatMinutes(stats.effectiveRemainingMin)}
                {isAccelerated && (
                  <span className="stat-sub"> @ {formatSpeed(stats.speed)}</span>
                )}
              </strong>
            </div>
            <div className="stat-tile">
              <small>
                <Target size={14} /> Today
              </small>
              <strong>
                {stats.todayCount} · {formatMinutes(stats.todayMin)}
              </strong>
            </div>
            <div className="stat-tile">
              <small>
                <Flame size={14} /> Playlist streak
              </small>
              <strong>
                {stats.streak} day{stats.streak === 1 ? "" : "s"}
              </strong>
            </div>
            <div className="stat-tile">
              <small>
                <TrendingUp size={14} /> Avg / active day
              </small>
              <strong>
                {stats.activeDays ? formatMinutes(stats.avgActiveDayMin) : "–"}
              </strong>
            </div>
          </div>
        </div>
      </section>

      <section className="card" aria-label="Playback speed calculator">
        <div className="speed-header">
          <div className="speed-title-wrap">
            <Gauge size={18} style={{ color: "var(--accent)", marginTop: 2 }} />
            <div>
              <h2 className="section-title">Playback Speed Calculator</h2>
              <p className="muted" style={{ margin: "2px 0 0" }}>
                Total length at 1x:{" "}
                <strong>{formatMinutes(stats.totalMin)}</strong>
                {isAccelerated && stats.savedBySpeedMin > 0 && (
                  <>
                    {" "}
                    · Save{" "}
                    <strong style={{ color: "var(--success)" }}>
                      {formatMinutes(stats.savedBySpeedMin)}
                    </strong>{" "}
                    on remaining videos at {formatSpeed(stats.speed)}
                  </>
                )}
              </p>
            </div>
          </div>

          <label className="goal-input-wrap" htmlFor="custom-speed">
            <span>Speed</span>
            <input
              id="custom-speed"
              type="number"
              className="input"
              min="0.5"
              max="4"
              step="0.25"
              value={stats.speed}
              onChange={(e) => onSpeedChange(e.target.value)}
            />
            <span>x</span>
          </label>
        </div>

        <div className="speed-pills" role="group" aria-label="Speed presets">
          {SPEED_PRESETS.map((s) => {
            const entry = stats.speedBreakdown.find((b) => b.speed === s);
            const active = Math.abs(stats.speed - s) < 0.01;
            return (
              <button
                key={s}
                type="button"
                className={`speed-pill${active ? " active" : ""}`}
                onClick={() => onSpeedChange(s)}
                aria-pressed={active}
              >
                <strong>{formatSpeed(s)}</strong>
                <span>{formatMinutes(entry?.remainingMin ?? 0)}</span>
                <small>{formatMinutes(entry?.totalMin ?? 0)} total</small>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card" aria-label="Daily pace and completion estimate">
        <div className="progress-track" aria-hidden="true">
          <div
            className="progress-fill"
            style={{ width: `${Math.min(100, stats.percent)}%` }}
          />
        </div>

        <div className="goal-row">
          <label className="goal-input-wrap" htmlFor="daily-goal">
            <span>I can watch</span>
            <input
              id="daily-goal"
              type="number"
              className="input"
              min="10"
              max="720"
              step="10"
              value={stats.goalMin}
              onChange={(e) => onGoalChange(e.target.value)}
            />
            <span>min per day</span>
          </label>
          <span className="muted">
            {isAccelerated
              ? `Remaining: ${formatMinutes(
                  stats.remainingMin
                )} (1x) → ${formatMinutes(
                  stats.effectiveRemainingMin
                )} (${formatSpeed(stats.speed)})`
              : `Total playlist: ${formatMinutes(stats.totalMin)}`}
          </span>
        </div>

        {stats.remainingMin <= 0 && stats.totalCount > 0 ? (
          <p className="eta-primary">Playlist complete! Great work!</p>
        ) : (
          <>
            <p className="eta-primary">
              At {stats.goalMin} min/day
              {isAccelerated ? ` (${formatSpeed(stats.speed)})` : ""}:{" "}
              {stats.daysAtGoal} day{stats.daysAtGoal === 1 ? "" : "s"} left (~
              {formattedDate})
            </p>
            <p className="eta-secondary">
              {stats.activeDays
                ? `At your real pace (${formatMinutes(
                    stats.avgActiveDayMin
                  )}/active day${
                    isAccelerated
                      ? ` watched at ${formatSpeed(stats.speed)}`
                      : ""
                  }): about ${stats.daysAtRealPace} day${
                    stats.daysAtRealPace === 1 ? "" : "s"
                  }.`
                : "Tick off videos as you watch them to calculate your real pace."}
            </p>
          </>
        )}

        {stats.nextVideo && (
          <div className="resume-wrap">
            <button
              type="button"
              className="btn resume-btn"
              onClick={() => onPlayVideo(stats.nextVideo.id)}
            >
              <Play size={14} fill="currentColor" />
              <span>
                Watch #{stats.nextVideo.index}: {stats.nextVideo.title}
              </span>
            </button>
            <a
              className="btn secondary"
              href={`https://www.youtube.com/watch?v=${stats.nextVideo.id}&list=${playlistId}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={14} /> Open on YouTube
            </a>
            <button
              type="button"
              className="btn secondary"
              onClick={onJumpToNext}
            >
              Scroll to video
            </button>
          </div>
        )}
      </section>
    </>
  );
}
