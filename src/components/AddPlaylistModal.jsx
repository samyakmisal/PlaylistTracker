import { useEffect, useState } from "react";
import { Link2, Loader2, Plus, X } from "lucide-react";
import { fetchPlaylistFromApi, inspectPlaylistInput } from "../lib/playlists";

export default function AddPlaylistModal({
  open,
  existingIds,
  onClose,
  onAddPlaylist,
  onOpenExisting,
  onImportStateChange,
}) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setError("Paste a YouTube playlist URL or playlist ID.");
      return;
    }

    const check = inspectPlaylistInput(trimmed);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    if (existingIds.has(check.playlistId)) {
      onOpenExisting(check.playlistId);
      setUrl("");
      onClose();
      return;
    }

    setBusy(true);
    onImportStateChange?.(
      true,
      check.fromVideoLink
        ? "Found the playlist from your video link…"
        : "Importing your playlist…"
    );
    setError("");
    try {
      const playlist = await fetchPlaylistFromApi(trimmed);
      if (existingIds.has(playlist.playlistId)) {
        onOpenExisting(playlist.playlistId);
        setUrl("");
        onClose();
        return;
      }
      await onAddPlaylist(playlist, { fromVideoLink: check.fromVideoLink });
      setUrl("");
      onClose();
    } catch (err) {
      setError(err?.message || "Could not load this playlist. Please try again.");
    } finally {
      setBusy(false);
      onImportStateChange?.(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-playlist-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="auth-card" style={{ position: "relative" }}>
        <button
          type="button"
          className="btn ghost sm"
          onClick={onClose}
          disabled={busy}
          aria-label="Close add playlist dialog"
          style={{ position: "absolute", top: 14, right: 14, padding: 6 }}
        >
          <X size={18} />
        </button>

        <div className="auth-header">
          <div className="brand-mark">
            <Plus size={24} />
          </div>
          <h2 id="add-playlist-title">Add YouTube Playlist</h2>
          <p>
            Paste any public or unlisted YouTube playlist link to generate a full
            checklist with titles, thumbnails, and exact durations.
          </p>
        </div>

        {error && (
          <div className="alert error" role="alert" style={{ marginTop: 14 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ marginTop: 18 }}>
          <div className="field">
            <label htmlFor="playlist-url-input">YouTube playlist URL or ID</label>
            <div className="search-wrap">
              <Link2 size={16} aria-hidden="true" />
              <input
                id="playlist-url-input"
                type="text"
                className="input"
                placeholder="https://www.youtube.com/playlist?list=PL..."
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (error) setError("");
                }}
                disabled={busy}
                autoFocus
              />
            </div>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 12 }}>
              Works with full playlist URLs, watch URLs containing{" "}
              <code>&amp;list=...</code>, or bare playlist IDs.
            </p>
          </div>

          <button type="submit" className="btn full" disabled={busy}>
            {busy ? (
              <>
                <Loader2 size={16} className="spin" /> Importing playlist…
              </>
            ) : (
              <>
                <Plus size={16} /> Create Checklist
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
