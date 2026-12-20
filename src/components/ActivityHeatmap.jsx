import { useEffect, useRef } from "react";
import { CalendarDays, CheckCircle2, Flame, Trophy } from "lucide-react";
import { formatMinutes } from "../lib/progress";

const WEEKDAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];

export default function ActivityHeatmap({
  activity,
  title = "Consistency & Streaks",
  subtitle = "Completed lectures across all your playlists",
}) {
  const scrollRef = useRef(null);

  // Auto-scroll heatmap to the latest week on mobile / narrow screens
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [activity.weeks.length]);

  const monthByWeek = new Map(
    activity.monthLabels.map((m) => [m.weekIndex, m.label])
  );

  return (
    <section className="card heatmap-card" aria-label="Learning activity heatmap">
      <div className="heatmap-header">
        <div>
          <h2 className="section-title">{title}</h2>
          <p className="muted" style={{ margin: "2px 0 0" }}>
            {subtitle}
          </p>
        </div>

        <div className="streak-pills">
          <div className="streak-pill fire" title="Consecutive days with at least 1 completed video">
            <Flame size={15} />
            <strong>{activity.currentStreak}</strong>
            <span>streak</span>
          </div>
          <div className="streak-pill" title="Longest streak ever recorded">
            <Trophy size={15} />
            <strong>{activity.longestStreak}</strong>
            <span>best</span>
          </div>
          <div className="streak-pill" title="Total active learning days">
            <CalendarDays size={15} />
            <strong>{activity.activeDays}</strong>
            <span>days</span>
          </div>
          <div className="streak-pill" title="Total lectures completed">
            <CheckCircle2 size={15} />
            <strong>{activity.totalVideosDone}</strong>
            <span>done</span>
          </div>
        </div>
      </div>

      <div className="heatmap-scroll" ref={scrollRef}>
        <div className="heatmap-wrap">
          <div className="heatmap-months" aria-hidden="true">
            <span className="heatmap-day-spacer" />
            <div className="heatmap-months-grid">
              {activity.weeks.map((_, wIdx) => (
                <span key={wIdx} className="heatmap-month-cell">
                  {monthByWeek.get(wIdx) || ""}
                </span>
              ))}
            </div>
          </div>

          <div className="heatmap-body">
            <div className="heatmap-weekdays" aria-hidden="true">
              {WEEKDAY_LABELS.map((lbl, idx) => (
                <span key={idx}>{lbl}</span>
              ))}
            </div>

            <div
              className="heatmap-grid"
              role="grid"
              aria-label="Daily completed videos over the past year"
            >
              {activity.weeks.map((week, wIdx) => (
                <div key={wIdx} className="heatmap-col" role="row">
                  {week.map((day) => {
                    const dateLabel = day.date.toLocaleDateString(undefined, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    });
                    const tip = day.isFuture
                      ? `${dateLabel}`
                      : day.count > 0
                      ? `${day.count} video${day.count === 1 ? "" : "s"} (${formatMinutes(
                          day.minutes
                        )}) on ${dateLabel}`
                      : `No videos completed on ${dateLabel}`;

                    return (
                      <div
                        key={day.key}
                        role="gridcell"
                        className={`heatmap-cell level-${day.level}${
                          day.isFuture ? " future" : ""
                        }${day.isToday ? " today" : ""}`}
                        title={tip}
                        aria-label={tip}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="heatmap-footer">
        <span className="muted">
          Today:{" "}
          <strong>
            {activity.todayCount} video{activity.todayCount === 1 ? "" : "s"}
          </strong>
          {activity.todayMinutes > 0
            ? ` · ${formatMinutes(activity.todayMinutes)}`
            : ""}
        </span>
        <div className="heatmap-legend" aria-hidden="true">
          <span>Less</span>
          <span className="heatmap-cell level-0" />
          <span className="heatmap-cell level-1" />
          <span className="heatmap-cell level-2" />
          <span className="heatmap-cell level-3" />
          <span className="heatmap-cell level-4" />
          <span>More</span>
        </div>
      </div>
    </section>
  );
}
