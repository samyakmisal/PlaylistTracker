import { useEffect, useState } from "react";
import { Check, ExternalLink, FileText } from "lucide-react";
import { formatBadgeDuration, formatMinutes } from "../lib/progress";

export default function VideoCard({
  video,
  playlistId,
  doneTimestamp,
  note,
  isNext,
  onToggleDone,
  onSaveNote,
}) {
  const [notesOpen, setNotesOpen] = useState(false);
  const [draft, setDraft] = useState(note || "");
  const [savedFlag, setSavedFlag] = useState(false);

  const isDone = Boolean(doneTimestamp);
  const hasNote = Boolean(note && note.trim());

  useEffect(() => {
    setDraft(note || "");
  }, [note]);

  const watchUrl = `https://www.youtube.com/watch?v=${video.id}&list=${playlistId}`;
  const isDirty = draft.trim() !== (note || "").trim();

  const handleSave = () => {
    onSaveNote(video.id, draft.trim());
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
      className={`video-item${isDone ? " done" : ""}${isNext ? " is-next" : ""}`}
    >
      <div className="video-row">
        <input
          type="checkbox"
          className="video-check"
          checked={isDone}
          onChange={(e) => onToggleDone(video.id, e.target.checked)}
          aria-label={`Mark lecture ${video.index} as ${
            isDone ? "incomplete" : "complete"
          }: ${video.title}`}
        />

        <a
          className="thumb-link"
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Watch ${video.title} on YouTube`}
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
          <span className="thumb-duration">
            {formatBadgeDuration(video.durationSec)}
          </span>
        </a>

        <div className="video-info">
          <h3 className="video-title">
            <span className="video-num">#{video.index}</span>
            {video.title}
          </h3>

          <div className="video-meta">
            <span>{formatMinutes(video.durationMin)}</span>
            {isDone && completedDate && (
              <span className="chip done">
                <Check size={11} /> Done {completedDate}
              </span>
            )}
            {isNext && !isDone && <span className="chip">Up next</span>}
            {hasNote && (
              <span className="chip">
                <FileText size={11} /> Notes
              </span>
            )}
          </div>

          <div className="video-actions">
            <a
              className="btn secondary sm"
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={13} /> Watch
            </a>
            <button
              type="button"
              className="btn secondary sm"
              aria-expanded={notesOpen}
              onClick={() => setNotesOpen((v) => !v)}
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
            }}
            placeholder="Write key concepts, time complexity notes, LeetCode links, or timestamps…"
            maxLength={5000}
            aria-label={`Notes for lecture ${video.index}`}
          />
          <div className="notes-footer">
            <span className="muted">
              {savedFlag
                ? "Saved!"
                : isDirty
                ? "Unsaved changes"
                : `${draft.length}/5000`}
            </span>
            <div style={{ display: "flex", gap: 6 }}>
              {hasNote && (
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => {
                    setDraft("");
                    onSaveNote(video.id, "");
                    setSavedFlag(true);
                  }}
                >
                  Clear
                </button>
              )}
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
