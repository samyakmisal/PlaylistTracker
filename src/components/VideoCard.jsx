import { useEffect, useState } from "react";
import { Check, ExternalLink, FileText, Play, Trash2 } from "lucide-react";
import { formatBadgeDuration, formatMinutes } from "../lib/progress";

export default function VideoCard({
  video,
  playlistId,
  doneTimestamp,
  note,
  isNext,
  isPlaying,
  onPlayVideo,
  onToggleDone,
  onSaveNote,
}) {
  const [notesOpen, setNotesOpen] = useState(false);
  const [draft, setDraft] = useState(note || "");
  const [savedFlag, setSavedFlag] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const isDone = Boolean(doneTimestamp);
  const hasNote = Boolean(note && note.trim());

  useEffect(() => {
    setDraft(note || "");
    setConfirmClear(false);
  }, [note]);

  const watchUrl = `https://www.youtube.com/watch?v=${video.id}&list=${playlistId}`;
  const isDirty = draft.trim() !== (note || "").trim();

  const handleSave = () => {
    onSaveNote(video.id, draft.trim());
    setConfirmClear(false);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  const handleConfirmClear = () => {
    setDraft("");
    onSaveNote(video.id, "");
    setConfirmClear(false);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  const completedDate = doneTimestamp
    ? new Date(doneTimestamp).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
      })
    : "";

  return (
    <article
      id={`video-${video.id}`}
      className={`video-item${isDone ? " done" : ""}${isNext ? " is-next" : ""}${
        isPlaying ? " is-playing" : ""
      }`}
    >
      <div className="video-row">
        <input
          type="checkbox"
          className="video-check"
          checked={isDone}
          onChange={(e) => onToggleDone(video.id, e.target.checked)}
          aria-label={`Mark video ${video.index} as ${
            isDone ? "incomplete" : "complete"
          }: ${video.title}`}
        />

        <button
          type="button"
          className="thumb-btn"
          onClick={() => onPlayVideo(video.id)}
          aria-label={`Play ${video.title} in built-in player`}
        >
          <img
            className="thumb-img"
            src={video.thumbnail}
            alt=""
            loading="lazy"
            decoding="async"
            width="320"
            height="180"
          />
          <span className="thumb-play-overlay" aria-hidden="true">
            <span className="thumb-play-circle">
              <Play size={18} fill="currentColor" style={{ marginLeft: 2 }} />
            </span>
          </span>
          <span className="thumb-duration">
            {formatBadgeDuration(video.durationSec)}
          </span>
        </button>

        <div className="video-info">
          <h3 className="video-title">
            <span className="video-num">#{video.index}</span>
            {video.title}
          </h3>

          <div className="video-meta">
            <span>{formatMinutes(video.durationMin)}</span>
            {isPlaying && <span className="chip">Playing</span>}
            {isDone && completedDate && (
              <span className="chip done">
                <Check size={11} /> Done {completedDate}
              </span>
            )}
            {isNext && !isDone && !isPlaying && (
              <span className="chip">Up next</span>
            )}
            {hasNote && (
              <span className="chip notes-chip">
                <FileText size={11} /> Notes saved
              </span>
            )}
          </div>

          <div className="video-actions">
            <button
              type="button"
              className="btn sm"
              onClick={() => onPlayVideo(video.id)}
            >
              <Play size={12} fill="currentColor" />
              {isPlaying ? "Playing here" : "Play here"}
            </button>
            <a
              className="btn secondary sm"
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open directly on YouTube"
            >
              <ExternalLink size={13} /> YouTube
            </a>
            <button
              type="button"
              className={`btn sm${hasNote ? " has-notes" : " secondary"}`}
              aria-expanded={notesOpen}
              onClick={() => {
                setNotesOpen((v) => !v);
                setConfirmClear(false);
              }}
            >
              <FileText size={13} />
              {notesOpen ? "Hide notes" : hasNote ? "Edit notes" : "Add notes"}
            </button>
          </div>
        </div>
      </div>

      {notesOpen && (
        <div className="notes-panel">
          <textarea
            className="textarea"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (savedFlag) setSavedFlag(false);
              if (confirmClear) setConfirmClear(false);
            }}
            placeholder="Write key takeaways, timestamps, links, or reminders for this video…"
            maxLength={5000}
            aria-label={`Notes for video ${video.index}`}
          />
          <div className="notes-footer">
            <span className="muted">
              {savedFlag
                ? "Saved!"
                : isDirty
                ? "Unsaved changes"
                : `${draft.length}/5000`}
            </span>
            <div className="notes-btn-group">
              {hasNote &&
                (confirmClear ? (
                  <>
                    <button
                      type="button"
                      className="btn danger sm confirm-pop"
                      onClick={handleConfirmClear}
                    >
                      <Trash2 size={13} /> Are you sure?
                    </button>
                    <button
                      type="button"
                      className="btn secondary sm confirm-pop"
                      onClick={() => setConfirmClear(false)}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn ghost sm clear-trigger"
                    onClick={() => setConfirmClear(true)}
                  >
                    Clear
                  </button>
                ))}
              <button
                type="button"
                className="btn sm"
                onClick={handleSave}
                disabled={!isDirty && !savedFlag}
              >
                Save notes
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
