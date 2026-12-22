import { useState } from "react";
import {
  ArrowRight,
  Clock,
  Gauge,
  Link2,
  ListVideo,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  computePlaylistStats,
  fetchPlaylistFromApi,
  inspectPlaylistInput,
} from "../lib/playlists";
import { formatMinutes } from "../lib/progress";
import ActivityHeatmap from "./ActivityHeatmap";

export default function PlaylistLibrary({
  playlists,
  existingIds,
  activity,
  refreshingId,
  onOpenPlaylist,
  onOpenAddModal,
  onAddPlaylist,
  onAddSamplePlaylist,
  onRefreshPlaylist,
  onDeletePlaylist,
  onImportStateChange,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [quickUrl, setQuickUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");

  const totalHoursWatched = (activity.totalMinutesWatched / 60).toFixed(1);

  const handleQuickImport = async (e) => {
    e.preventDefault();
    const trimmed = quickUrl.trim();
    if (!trimmed) {
      setImportError("Paste a YouTube playlist URL or ID to get started.");
      return;
    }

    const check = inspectPlaylistInput(trimmed);
    if (!check.ok) {
      setImportError(check.error);
      return;
    }

    if (existingIds.has(check.playlistId)) {
      setQuickUrl("");
      onOpenPlaylist(check.playlistId);
      return;
    }

    setImporting(true);
    onImportStateChange?.(
      true,
      check.fromVideoLink
        ? "Found the playlist from your video link…"
        : "Importing your playlist…"
    );
    setImportError("");
    try {
      const pl = await fetchPlaylistFromApi(trimmed);
      if (existingIds.has(pl.playlistId)) {
        setQuickUrl("");
        onOpenPlaylist(pl.playlistId);
        return;
      }
      await onAddPlaylist(pl, { fromVideoLink: check.fromVideoLink });
      setQuickUrl("");
    } catch (err) {
      setImportError(
        err?.message || "Couldn't load that playlist. Check the link and try again."
      );
    } finally {
      setImporting(false);
      onImportStateChange?.(false);
    }
  };

  return (
    <div className="library-view">
      {/* Airportr-Inspired Hero Section with Integrated Inline Widget */}
      <section className="hero-section" aria-label="Add any YouTube playlist">
        <div className="hero-inner">
          <span className="hero-badge">
            <Sparkles size={13} /> Any playlist · Courses, skills, workouts, talks
          </span>
          <h2 className="hero-title">
            Turn any YouTube playlist into a finishable plan.
          </h2>
          <p className="hero-desc">
            Paste a playlist link to build your personal checklist, calculate
            finish times at 1x–3x speed, watch inside the built-in mini player,
            and keep your daily streak alive across devices.
          </p>

          <form className="hero-widget" onSubmit={handleQuickImport}>
            <div className="hero-widget-input">
              <Link2 size={18} aria-hidden="true" />
              <input
                type="text"
                aria-label="Paste YouTube playlist URL or ID"
                placeholder="Paste any YouTube playlist URL (e.g. youtube.com/playlist?list=PL...)"
                value={quickUrl}
                onChange={(e) => {
                  setQuickUrl(e.target.value);
                  if (importError) setImportError("");
                }}
                disabled={importing}
              />
            </div>
            <button type="submit" className="btn lg" disabled={importing}>
              {importing ? (
                <>
                  <Loader2 size={16} className="spin" /> Importing…
                </>
              ) : (
                <>
                  Create Checklist <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          {importError && (
            <p className="hero-widget-error" role="alert">
              {importError}
            </p>
          )}

          {playlists.length === 0 && (
            <div className="hero-samples">
              <span>Want to explore first?</span>
              <button
                type="button"
                className="hero-sample-btn"
                onClick={onAddSamplePlaylist}
              >
                Try sample playlist (144 videos)
              </button>
            </div>
          )}

          <div className="hero-metrics">
            <div className="hero-metric">
              <strong>{playlists.length}</strong>
              <span>Saved playlists</span>
            </div>
            <div className="hero-metric">
              <strong>{activity.totalVideosDone}</strong>
              <span>Videos finished</span>
            </div>
            <div className="hero-metric">
              <strong>{activity.currentStreak}d</strong>
              <span>Current streak</span>
            </div>
            <div className="hero-metric">
              <strong>{totalHoursWatched}h</strong>
              <span>Hours watched</span>
            </div>
          </div>
        </div>
      </section>

      <ActivityHeatmap activity={activity} />

      <div className="section-heading-row">
        <h2 className="section-title">Your Playlists</h2>
        <button type="button" className="btn secondary sm" onClick={onOpenAddModal}>
          <Plus size={14} /> Add playlist
        </button>
      </div>

      {playlists.length === 0 ? (
        <section className="card empty-library-card">
          <div className="add-card-icon" style={{ margin: "0 auto 10px" }}>
            <ListVideo size={24} />
          </div>
          <h3 style={{ margin: 0, fontSize: 17 }}>No playlists saved yet</h3>
          <p className="muted" style={{ margin: "6px auto 16px", maxWidth: 420 }}>
            Paste any public or unlisted YouTube playlist link above to generate
            your first checklist with thumbnails, exact durations, and notes.
          </p>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
            <button type="button" className="btn" onClick={onOpenAddModal}>
              <Plus size={15} /> Add YouTube Playlist
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={onAddSamplePlaylist}
            >
              Load sample playlist
            </button>
          </div>
        </section>
      ) : (
        <div className="playlist-grid">
          {playlists.map((pl) => {
            const st = computePlaylistStats(pl);
            const pct = Math.round(st.percent);
            const twoXMin = st.totalMin / 2;
            const isConfirming = confirmDeleteId === pl.playlistId;
            const isRefreshing = refreshingId === pl.playlistId;

            return (
              <article key={pl.playlistId} className="card playlist-card">
                <button
                  type="button"
                  className="playlist-card-thumb"
                  onClick={() => onOpenPlaylist(pl.playlistId)}
                  aria-label={`Open ${pl.title}`}
                >
                  {pl.thumbnail ? (
                    <img
                      src={pl.thumbnail}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="playlist-thumb-fallback">
                      <ListVideo size={28} />
                    </div>
                  )}
                  <span className="thumb-duration">{pl.videoCount} videos</span>
                </button>

                <div className="playlist-card-body">
                  <div className="playlist-card-top">
                    <span className="muted" style={{ fontSize: 12 }}>
                      {pl.channel}
                    </span>
                    <span className="chip">{pct}%</span>
                  </div>

                  <h3 className="playlist-card-title">{pl.title}</h3>

                  <div
                    className="progress-track"
                    style={{ height: 7, marginTop: 11 }}
                  >
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.min(100, st.percent)}%` }}
                    />
                  </div>

                  <div className="playlist-card-metrics">
                    <span>
                      <ListVideo size={13} /> {st.doneCount}/{st.totalCount} done
                    </span>
                    <span>
                      <Clock size={13} /> {formatMinutes(st.totalMin)}
                    </span>
                    <span>
                      <Gauge size={13} /> {formatMinutes(twoXMin)} at 2x
                    </span>
                  </div>

                  <div className="playlist-card-actions">
                    <button
                      type="button"
                      className="btn sm"
                      style={{ flex: 1 }}
                      onClick={() => onOpenPlaylist(pl.playlistId)}
                    >
                      Open checklist <ArrowRight size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn secondary sm"
                      title="Sync latest videos from YouTube"
                      aria-label={`Refresh ${pl.title}`}
                      disabled={isRefreshing}
                      onClick={() => onRefreshPlaylist(pl.playlistId)}
                    >
                      <RefreshCw
                        size={14}
                        className={isRefreshing ? "spin" : ""}
                      />
                    </button>
                    {isConfirming ? (
                      <button
                        type="button"
                        className="btn danger sm"
                        onClick={() => {
                          onDeletePlaylist(pl.playlistId);
                          setConfirmDeleteId(null);
                        }}
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn secondary sm"
                        title="Remove playlist from library"
                        aria-label={`Delete ${pl.title}`}
                        onClick={() => setConfirmDeleteId(pl.playlistId)}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}

          <button
            type="button"
            className="card playlist-card add-card"
            onClick={onOpenAddModal}
          >
            <div className="add-card-inner">
              <div className="add-card-icon">
                <Plus size={24} />
              </div>
              <strong>Add another playlist</strong>
              <span className="muted">
                Courses, coding, cooking, fitness, music — anything on YouTube
              </span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
