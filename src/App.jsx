import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import {
  AlertCircle,
  CheckSquare,
  Cloud,
  CloudOff,
  Loader2,
  LogIn,
  LogOut,
  Upload,
} from "lucide-react";
import playlistData from "./data/playlist.json";
import { auth, db, isFirebaseConfigured } from "./lib/firebase";
import {
  computeStats,
  countGuestOnlyItems,
  DEFAULT_PROGRESS,
  GUEST_KEY,
  loadLocalProgress,
  mergeProgress,
  normalizeProgress,
  saveLocalProgress,
  clearLocalProgress,
  userStorageKey,
} from "./lib/progress";
import AuthModal from "./components/AuthModal";
import StatsDashboard from "./components/StatsDashboard";
import FilterBar from "./components/FilterBar";
import VideoCard from "./components/VideoCard";

export default function App() {
  const videos = playlistData.videos;
  const playlistId = playlistData.playlistId;

  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [user, setUser] = useState(null);
  const [guestMode, setGuestMode] = useState(() => !isFirebaseConfigured);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [progress, setProgress] = useState(() => {
    if (!isFirebaseConfigured) {
      return loadLocalProgress(GUEST_KEY) || { ...DEFAULT_PROGRESS };
    }
    return { ...DEFAULT_PROGRESS };
  });

  const [syncState, setSyncState] = useState(
    isFirebaseConfigured ? "idle" : "local"
  ); // idle | saving | synced | error | local
  const [guestMergeCount, setGuestMergeCount] = useState(0);
  const [pendingGuestData, setPendingGuestData] = useState(null);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const saveTimerRef = useRef(null);
  const activeUserRef = useRef(null);
  const hasPromptedMergeRef = useRef(false);

  // Listen to Firebase Auth + Firestore real-time document
  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) return;

    let unsubDoc = null;

    const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
      if (unsubDoc) {
        unsubDoc();
        unsubDoc = null;
      }

      activeUserRef.current = fbUser;
      setUser(fbUser);
      setAuthReady(true);

      if (!fbUser) {
        setGuestMergeCount(0);
        setPendingGuestData(null);
        hasPromptedMergeRef.current = false;
        setSyncState("local");
        const localGuest = loadLocalProgress(GUEST_KEY);
        setProgress(localGuest || { ...DEFAULT_PROGRESS });
        return;
      }

      setGuestMode(false);
      setAuthModalOpen(false);
      setSyncState("saving");

      // Immediately show cached progress for this user while Firestore loads
      const cached = loadLocalProgress(userStorageKey(fbUser.uid));
      if (cached) setProgress(cached);

      const ref = doc(db, "users", fbUser.uid);
      unsubDoc = onSnapshot(
        ref,
        (snap) => {
          if (snap.metadata.hasPendingWrites) return;
          const cloudData = snap.exists()
            ? normalizeProgress(snap.data())
            : { ...DEFAULT_PROGRESS };
          setProgress(cloudData);
          saveLocalProgress(userStorageKey(fbUser.uid), cloudData);
          setSyncState("synced");

          if (!hasPromptedMergeRef.current) {
            hasPromptedMergeRef.current = true;
            const localGuest = loadLocalProgress(GUEST_KEY);
            const extraCount = countGuestOnlyItems(localGuest, cloudData);
            if (extraCount > 0) {
              setPendingGuestData(localGuest);
              setGuestMergeCount(extraCount);
            }
          }
        },
        (err) => {
          console.error("Firestore sync error:", err);
          setSyncState("error");
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubDoc) unsubDoc();
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const persistProgress = useCallback((next) => {
    setProgress(next);
    const currentUser = activeUserRef.current;

    if (!currentUser) {
      saveLocalProgress(GUEST_KEY, next);
      setSyncState("local");
      return;
    }

    saveLocalProgress(userStorageKey(currentUser.uid), next);
    setSyncState("saving");

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      if (!db || !activeUserRef.current) return;
      try {
        await setDoc(doc(db, "users", activeUserRef.current.uid), next);
        setSyncState("synced");
      } catch (err) {
        console.error("Failed to save progress:", err);
        setSyncState("error");
      }
    }, 500);
  }, []);

  const handleToggleDone = useCallback(
    (videoId, checked) => {
      const nextDone = { ...(progress.done || {}) };
      if (checked) {
        nextDone[videoId] = Date.now();
      } else {
        delete nextDone[videoId];
      }
      persistProgress({
        ...progress,
        done: nextDone,
        updatedAt: Date.now(),
      });
    },
    [progress, persistProgress]
  );

  const handleSaveNote = useCallback(
    (videoId, text) => {
      const nextNotes = { ...(progress.notes || {}) };
      if (text) {
        nextNotes[videoId] = text;
      } else {
        delete nextNotes[videoId];
      }
      persistProgress({
        ...progress,
        notes: nextNotes,
        updatedAt: Date.now(),
      });
    },
    [progress, persistProgress]
  );

  const handleGoalChange = useCallback(
    (raw) => {
      const n = Number(raw);
      if (!Number.isFinite(n)) return;
      const clamped = Math.min(720, Math.max(10, Math.round(n)));
      persistProgress({
        ...progress,
        goal: clamped,
        updatedAt: Date.now(),
      });
    },
    [progress, persistProgress]
  );

  const handleMergeGuest = useCallback(() => {
    if (!pendingGuestData) return;
    const merged = mergeProgress(progress, pendingGuestData);
    clearLocalProgress(GUEST_KEY);
    setGuestMergeCount(0);
    setPendingGuestData(null);
    persistProgress(merged);
  }, [pendingGuestData, progress, persistProgress]);

  const handleDismissMerge = useCallback(() => {
    setGuestMergeCount(0);
    setPendingGuestData(null);
  }, []);

  const handleSignOut = async () => {
    if (!auth) return;
    await signOut(auth);
    setGuestMode(true);
  };

  const stats = useMemo(
    () => computeStats(videos, progress),
    [videos, progress]
  );

  const filteredVideos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return videos.filter((v) => {
      const isDone = Boolean(progress.done?.[v.id]);
      const note = progress.notes?.[v.id] || "";
      if (filter === "done" && !isDone) return false;
      if (filter === "todo" && isDone) return false;
      if (filter === "notes" && !note) return false;
      if (q) {
        const hay = `${v.index} ${v.title} ${note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [videos, progress, query, filter]);

  const handleJumpToNext = useCallback(() => {
    if (!stats.nextVideo) return;
    setFilter("all");
    setQuery("");
    window.setTimeout(() => {
      const el = document.getElementById(`video-${stats.nextVideo.id}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  }, [stats.nextVideo]);

  const displayName =
    user?.displayName || user?.email?.split("@")[0] || "Account";
  const initials = displayName.slice(0, 1).toUpperCase();

  const shouldForceLogin =
    authReady && isFirebaseConfigured && !user && !guestMode;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <CheckSquare size={20} />
          </div>
          <div>
            <h1>
              DSA <span>Tracker</span>
            </h1>
            <p className="brand-sub">
              {playlistData.channel} · {playlistData.videoCount} lectures
            </p>
          </div>
        </div>

        <div className="header-actions">
          <span
            className={`sync-pill ${syncState}`}
            aria-live="polite"
            title={
              syncState === "synced"
                ? "Progress is backed up to Firebase Firestore"
                : syncState === "saving"
                ? "Saving changes to the cloud…"
                : syncState === "error"
                ? "Couldn't reach Firestore — changes are saved locally"
                : "Saved in this browser only"
            }
          >
            {syncState === "synced" && (
              <>
                <Cloud size={14} /> Cloud synced
              </>
            )}
            {syncState === "saving" && (
              <>
                <Loader2 size={14} className="spin" /> Syncing…
              </>
            )}
            {syncState === "error" && (
              <>
                <AlertCircle size={14} /> Sync error
              </>
            )}
            {(syncState === "local" || syncState === "idle") && (
              <>
                <CloudOff size={14} /> Local only
              </>
            )}
          </span>

          {user ? (
            <>
              <div className="user-chip" title={user.email || displayName}>
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    className="user-avatar"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="user-avatar" aria-hidden="true">
                    {initials}
                  </span>
                )}
                <span className="user-name">{displayName}</span>
              </div>
              <button
                type="button"
                className="btn secondary sm"
                onClick={handleSignOut}
              >
                <LogOut size={14} /> Sign out
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn sm"
              onClick={() => setAuthModalOpen(true)}
            >
              <LogIn size={14} /> Sign in
            </button>
          )}
        </div>
      </header>

      {!isFirebaseConfigured && (
        <div className="banner warning" role="note">
          <div className="banner-text">
            <AlertCircle size={17} />
            <span>
              <strong>Running in local mode:</strong> All {videos.length} videos
              work right now, and your checkmarks save in this browser. Add your
              Firebase config in <code>.env.local</code> to enable Google / Email
              login and cloud sync.
            </span>
          </div>
        </div>
      )}

      {user && guestMergeCount > 0 && (
        <div className="banner" role="region" aria-label="Import local progress">
          <div className="banner-text">
            <Upload size={17} />
            <span>
              Found <strong>{guestMergeCount}</strong> local item
              {guestMergeCount === 1 ? "" : "s"} saved on this device before you
              signed in. Merge them into your cloud account?
            </span>
          </div>
          <div className="banner-actions">
            <button type="button" className="btn sm" onClick={handleMergeGuest}>
              Merge into cloud
            </button>
            <button
              type="button"
              className="btn ghost sm"
              onClick={handleDismissMerge}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {!authReady ? (
        <div className="loading-screen">Loading your playlist tracker…</div>
      ) : (
        <>
          <StatsDashboard
            stats={stats}
            playlistId={playlistId}
            onGoalChange={handleGoalChange}
            onJumpToNext={handleJumpToNext}
          />

          <section className="card" aria-label="Playlist checklist">
            <FilterBar
              query={query}
              onQueryChange={setQuery}
              filter={filter}
              onFilterChange={setFilter}
              shownCount={filteredVideos.length}
              totalCount={videos.length}
              updatedAt={playlistData.updatedAt}
            />

            <div className="video-list">
              {filteredVideos.map((v) => (
                <VideoCard
                  key={v.id}
                  video={v}
                  playlistId={playlistId}
                  doneTimestamp={progress.done?.[v.id]}
                  note={progress.notes?.[v.id] || ""}
                  isNext={stats.nextVideo?.id === v.id}
                  onToggleDone={handleToggleDone}
                  onSaveNote={handleSaveNote}
                />
              ))}
              {filteredVideos.length === 0 && (
                <div className="empty-state">
                  No lectures match your current search or filter.
                </div>
              )}
            </div>
          </section>
        </>
      )}

      <AuthModal
        open={shouldForceLogin || authModalOpen}
        canClose={!shouldForceLogin}
        onClose={() => setAuthModalOpen(false)}
        onSkipGuest={() => {
          setGuestMode(true);
          setAuthModalOpen(false);
        }}
      />
    </div>
  );
}
