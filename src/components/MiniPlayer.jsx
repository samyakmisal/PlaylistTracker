import { useEffect, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Maximize2,
  Minimize2,
  SkipForward,
  X,
} from "lucide-react";
import { formatMinutes } from "../lib/progress";

export default function MiniPlayer({
  video,
  playlist,
  minimized,
  isDone,
  note,
  hasPrev,
  hasNext,
  onToggleMinimize,
  onClose,
  onPrev,
  onNext,
  onToggleDone,
  onCompleteAndNext,
  onSaveNote,
}) {
  const [notesOpen, setNotesOpen] = useState(false);
  const [draft, setDraft] = useState(note || "");
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    setDraft(note || "");
    setSavedFlag(false);
  }, [video?.id, note]);

  useEffect(() => {
    if (!video || minimized) return;
    const onKey = (e) => {
      if (e.key === "Escape") onToggleMinimize();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [video, minimized, onToggleMinimize]);

  if (!video || !playlist) return null;

  const watchUrl = `https://www.youtube.com/watch?v=${video.id}&list=${playlist.playlistId}`;
  const embedUrl = `https://www.youtube-nocookie.com/embed/${video.id}?list=${encodeURIComponent(
    playlist.playlistId
  )}&autoplay=1&playsinline=1&rel=0&modestbranding=1`;

  const isDirty = draft.trim() !== (note || "").trim();

  const handleSaveNote = () => {
    onSaveNote(video.id, draft.trim());
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  if (minimized) {
    return (
      <aside className="player-mini" aria-label="Floating video mini-player">
        <div className="player-frame-wrap">
          <iframe
            key={video.id}
            src={embedUrl}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
        <div className="player-mini-bar">
          <span className="player-mini-title" title={video.title}>
            #{video.index} {video.title}
          </span>
          <div className="player-mini-actions">
            <button
              type="button"
              className={`mini-icon-btn${isDone ? " accent" : ""}`}
              onClick={() => onToggleDone(video.id, !isDone)}
              title={isDone ? "Completed — click to undo" : "Mark as done"}
              aria-label={isDone ? "Mark as incomplete" : "Mark as complete"}
            >
              <Check size={14} />
            </button>
            <button
              type="button"
              className="mini-icon-btn"
              onClick={onNext}
              disabled={!hasNext}
              title="Next video"
              aria-label="Next video"
            >
              <ChevronRight size={15} />
            </button>
            <button
              type="button"
              className="mini-icon-btn"
              onClick={onToggleMinimize}
              title="Expand player"
              aria-label="Expand player"
            >
              <Maximize2 size={13} />
            </button>
            <a
              className="mini-icon-btn"
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open on YouTube"
              aria-label="Open on YouTube"
            >
              <ExternalLink size={13} />
            </a>
            <button
              type="button"
              className="mini-icon-btn"
              onClick={onClose}
              title="Close player"
              aria-label="Close player"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <div
      className="player-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Playing ${video.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          if (window.innerWidth <= 640) onClose();
          else onToggleMinimize();
        }
      }}
    >
      <div className="player-theater">
        <div className="player-header">
          <div className="player-title-group">
            <h3>
              #{video.index} · {video.title}
            </h3>
            <span>
              {playlist.title} · {formatMinutes(video.durationMin)}
            </span>
          </div>
          <div className="player-header-actions">
            <button
              type="button"
              className="btn secondary sm mini-player-toggle"
              onClick={onToggleMinimize}
              title="Keep watching in the corner while browsing"
            >
              <Minimize2 size={14} /> Mini player
            </button>
            <a
              className="btn secondary sm"
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={14} /> YouTube
            </a>
            <button
              type="button"
              className="btn ghost sm"
              onClick={onClose}
              aria-label="Close video player"
              style={{ padding: 7 }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="player-frame-wrap">
          <iframe
            key={video.id}
            src={embedUrl}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>

        <div className="player-controls">
          <div className="player-controls-group">
            <button
              type="button"
              className="btn secondary sm"
              onClick={onPrev}
              disabled={!hasPrev}
            >
              <ChevronLeft size={15} /> Prev
            </button>
            <button
              type="button"
              className="btn secondary sm"
              onClick={onNext}
              disabled={!hasNext}
            >
              Next <ChevronRight size={15} />
            </button>
            <button
              type="button"
              className="btn secondary sm"
              aria-expanded={notesOpen}
              onClick={() => setNotesOpen((v) => !v)}
            >
              <FileText size={14} />
              {notesOpen ? "Hide notes" : note ? "Edit notes" : "Take notes"}
            </button>
          </div>

          <div className="player-controls-group">
            <button
              type="button"
              className={`btn sm${isDone ? " success" : " secondary"}`}
              onClick={() => onToggleDone(video.id, !isDone)}
            >
              <Check size={14} />
              {isDone ? "Completed" : "Mark done"}
            </button>
            {hasNext && (
              <button
                type="button"
                className="btn sm"
                onClick={onCompleteAndNext}
              >
                <SkipForward size={14} /> Mark done &amp; next
              </button>
            )}
          </div>
        </div>

        {notesOpen && (
          <div className="player-notes">
            <textarea
              className="textarea"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (savedFlag) setSavedFlag(false);
              }}
              placeholder="Jot down timestamps, key takeaways, or links while you watch…"
              maxLength={5000}
              aria-label={`Quick notes for video ${video.index}`}
            />
            <div className="notes-footer">
              <span className="muted">
                {savedFlag
                  ? "Saved!"
                  : isDirty
                  ? "Unsaved changes"
                  : `${draft.length}/5000`}
              </span>
              <button
                type="button"
                className="btn sm"
                onClick={handleSaveNote}
                disabled={!isDirty && !savedFlag}
              >
                Save notes
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
