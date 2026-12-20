import {
  CheckCircle2,
  Clock,
  Flame,
  Hourglass,
  Play,
  Target,
  TrendingUp,
} from "lucide-react";
import { formatMinutes } from "../lib/progress";

export default function StatsDashboard({
  stats,
  playlistId,
  onGoalChange,
  onJumpToNext,
}) {
  const pct = Math.round(stats.percent);
  const formattedDate = stats.goalDate.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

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
              <strong>{formatMinutes(stats.remainingMin)}</strong>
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
                <Flame size={14} /> Streak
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
            Total playlist: {formatMinutes(stats.totalMin)}
          </span>
        </div>

        {stats.remainingMin <= 0 && stats.totalCount > 0 ? (
          <p className="eta-primary">Playlist complete! Great work!</p>
        ) : (
          <>
            <p className="eta-primary">
              At {stats.goalMin} min/day: {stats.daysAtGoal} day
              {stats.daysAtGoal === 1 ? "" : "s"} left (~{formattedDate})
            </p>
            <p className="eta-secondary">
              {stats.activeDays
                ? `At your real pace (${formatMinutes(
                    stats.avgActiveDayMin
                  )}/active day): about ${stats.daysAtRealPace} day${
                    stats.daysAtRealPace === 1 ? "" : "s"
                  }.`
                : "Tick off videos as you watch them to calculate your real pace."}
            </p>
          </>
        )}

        {stats.nextVideo && (
          <div
            className="resume-wrap"
            style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
          >
            <a
              className="btn resume-btn"
              href={`https://www.youtube.com/watch?v=${stats.nextVideo.id}&list=${playlistId}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Play size={15} fill="currentColor" />
              <span>
                Continue #{stats.nextVideo.index}: {stats.nextVideo.title}
              </span>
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
