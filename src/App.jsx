import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { getRedirectResult, onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  Cloud,
  CloudOff,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import ketchupLogo from "./logos/ketchup-logo.png";
import { auth, db, isFirebaseConfigured } from "./lib/firebase";
import {
  ACTIVE_PLAYLIST_KEY,
  buildDefaultPlaylist,
  computeGlobalActivity,
  computePlaylistStats,
  fetchPlaylistFromApi,
  GUEST_PLAYLISTS_KEY,
  loadLocalPlaylists,
  normalizePlaylistRecord,
  saveLocalPlaylists,
  userPlaylistsCacheKey,
  VIDEOS_PER_PAGE,
} from "./lib/playlists";
import AuthModal from "./components/AuthModal";
import AddPlaylistModal from "./components/AddPlaylistModal";
import PlaylistLibrary from "./components/PlaylistLibrary";
import ActivityHeatmap from "./components/ActivityHeatmap";
import StatsDashboard from "./components/StatsDashboard";
import FilterBar from "./components/FilterBar";
import VideoCard from "./components/VideoCard";
import Pagination from "./components/Pagination";
import MiniPlayer from "./components/MiniPlayer";
import ImportOverlay from "./components/ImportOverlay";
import { ChecklistSkeleton, LibrarySkeleton } from "./components/Skeletons";
import { ErrorScreen } from "./components/ErrorBoundary";
import VerifyEmailScreen from "./components/VerifyEmailScreen";
import AuthPromptToast from "./components/AuthPromptToast";

const THEME_KEY = "ketchup-theme";
const INSIGHTS_KEY = "ketchup-show-insights";

function getInitialTheme() {
  try {
    const saved =
      localStorage.getItem(THEME_KEY) || localStorage.getItem("listway-theme");
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // Ignore
  }
  if (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [cloudLoading, setCloudLoading] = useState(isFirebaseConfigured);
  const [loadError, setLoadError] = useState("");
  const [user, setUser] = useState(null);
  const [emailVerifiedTick, setEmailVerifiedTick] = useState(0);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalInitialMode, setAuthModalInitialMode] = useState("signin");
  const [promptVisible, setPromptVisible] = useState(false);
  const [promptDismissed, setPromptDismissed] = useState(() => {
    try {
      return sessionStorage.getItem("ketchup-auth-prompt-dismissed") === "1";
    } catch {
      return false;
    }
  });
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [importState, setImportState] = useState({ active: false, label: "" });
  const [showInsights, setShowInsights] = useState(() => {
    try {
      const saved = localStorage.getItem(INSIGHTS_KEY);
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });

  const [playlists, setPlaylists] = useState(() => {
    const local = loadLocalPlaylists(GUEST_PLAYLISTS_KEY);
    return local || [];
  });

  // null = Library hub; string = active playlist checklist
  const [activePlaylistId, setActivePlaylistId] = useState(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_PLAYLIST_KEY);
      return saved === "library" ? null : saved || null;
    } catch {
      return null;
    }
  });

  // Embedded player state — stays alive even when minimized or switching views!
  const [playerState, setPlayerState] = useState(null); // { playlistId, videoId, minimized }

  const [syncState, setSyncState] = useState(
    isFirebaseConfigured ? "idle" : "local"
  );
  const [notice, setNotice] = useState("");
  const [refreshingId, setRefreshingId] = useState(null);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const saveTimersRef = useRef(new Map());
  const activeUserRef = useRef(null);
  const migratedUsersRef = useRef(new Set());

  // Sync theme to <html data-theme="..."> & localStorage
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  const toggleTheme = (e) => {
    const next = theme === "dark" ? "light" : "dark";
    const root = document.documentElement;
    const prefersReduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!document.startViewTransition || prefersReduced) {
      root.classList.add("theme-transitioning");
      root.setAttribute("data-theme", next);
      setTheme(next);
      window.setTimeout(() => {
        root.classList.remove("theme-transitioning");
      }, 420);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );
    const isMobile = window.innerWidth <= 640;

    // Temporarily soften heavy backdrop blurs during the ripple so mobile GPUs stay locked at 60-120fps
    root.classList.add("is-theme-rippling");

    const transition = document.startViewTransition(() => {
      flushSync(() => {
        root.setAttribute("data-theme", next);
        setTheme(next);
      });
    });

    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: isMobile ? 460 : 520,
            easing: isMobile
              ? "cubic-bezier(0.25, 1, 0.5, 1)"
              : "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {});

    transition.finished.finally(() => {
      root.classList.remove("is-theme-rippling");
    });
  };

  const toggleInsights = () => {
    setShowInsights((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(INSIGHTS_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const importStartedAtRef = useRef(0);
  const importHideTimerRef = useRef(null);

  const handleImportStateChange = useCallback((active, label = "") => {
    if (importHideTimerRef.current) {
      clearTimeout(importHideTimerRef.current);
      importHideTimerRef.current = null;
    }

    if (active) {
      importStartedAtRef.current = Date.now();
      setImportState({ active: true, label: label || "Importing your playlist…" });
      return;
    }

    // Keep the ketchup animation visible long enough (2.2s minimum) so users can read the message
    const MIN_DISPLAY_MS = 2200;
    const elapsed = Date.now() - importStartedAtRef.current;
    const remaining = Math.max(0, MIN_DISPLAY_MS - elapsed);

    if (remaining === 0) {
      setImportState((prev) => ({ ...prev, active: false }));
    } else {
      importHideTimerRef.current = window.setTimeout(() => {
        setImportState((prev) => ({ ...prev, active: false }));
        importHideTimerRef.current = null;
      }, remaining);
    }
  }, []);

  const persistActiveId = useCallback((id) => {
    setActivePlaylistId(id);
    setQuery("");
    setFilter("all");
    setCurrentPage(1);
    try {
      localStorage.setItem(ACTIVE_PLAYLIST_KEY, id || "library");
    } catch {
      // Ignore
    }
    const u = activeUserRef.current;
    if (u && db) {
      setDoc(
        doc(db, "users", u.uid),
        { activePlaylistId: id || "", updatedAt: Date.now() },
        { merge: true }
      ).catch(() => {});
    }
  }, []);

  const flashNotice = useCallback((msg) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? "" : prev));
    }, 3500);
  }, []);

  // Listen to Firebase Auth & user's playlists subcollection
  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) return;

    let unsubPlaylists = null;

    // Complete Google sign-in cleanly if we fell back to redirect on popup-blocked browsers
    getRedirectResult(auth).catch((err) => {
      console.error("Google redirect sign-in error:", err);
    });

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (unsubPlaylists) {
        unsubPlaylists();
        unsubPlaylists = null;
      }

      activeUserRef.current = fbUser;
      setUser(fbUser);
      setAuthReady(true);

      if (!fbUser) {
        setSyncState("local");
        setCloudLoading(false);
        setLoadError("");
        const localGuest = loadLocalPlaylists(GUEST_PLAYLISTS_KEY);
        setPlaylists(localGuest || []);
        return;
      }

      const usesPassword = fbUser.providerData?.some(
        (p) => p.providerId === "password"
      );
      if (usesPassword && !fbUser.emailVerified) {
        setAuthModalOpen(false);
        setCloudLoading(false);
        setSyncState("idle");
        return;
      }

      setAuthModalOpen(false);
      setPromptVisible(false);
      setSyncState("saving");
      setLoadError("");

      const cached = loadLocalPlaylists(userPlaylistsCacheKey(fbUser.uid));
      if (cached) {
        setPlaylists(cached);
        setCloudLoading(false);
      } else {
        setCloudLoading(true);
      }

      const colRef = collection(db, "users", fbUser.uid, "playlists");
      unsubPlaylists = onSnapshot(
        colRef,
        async (snap) => {
          if (snap.metadata.hasPendingWrites) return;

          const items = snap.docs
            .map((d) =>
              normalizePlaylistRecord({ ...d.data(), playlistId: d.id })
            )
            .filter(Boolean)
            .sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));

          if (items.length === 0 && !migratedUsersRef.current.has(fbUser.uid)) {
            migratedUsersRef.current.add(fbUser.uid);

            // Auto-migrate ONLY if the user has legacy single-playlist progress stored on users/{uid}
            let legacy = null;
            try {
              const userDoc = await getDoc(doc(db, "users", fbUser.uid));
              if (userDoc.exists()) legacy = userDoc.data();
            } catch {
              // Ignore
            }

            const hasLegacyData =
              legacy &&
              ((legacy.done && Object.keys(legacy.done).length > 0) ||
                (legacy.notes && Object.keys(legacy.notes).length > 0));

            if (hasLegacyData && !legacy.migratedLegacy) {
              const migrated = buildDefaultPlaylist({
                done:
                  legacy.done && typeof legacy.done === "object"
                    ? legacy.done
                    : {},
                notes:
                  legacy.notes && typeof legacy.notes === "object"
                    ? legacy.notes
                    : {},
                goal: Number(legacy.goal) || 90,
              });

              setPlaylists([migrated]);
              saveLocalPlaylists(userPlaylistsCacheKey(fbUser.uid), [migrated]);
              try {
                await setDoc(doc(colRef, migrated.playlistId), migrated);
                await setDoc(
                  doc(db, "users", fbUser.uid),
                  {
                    activePlaylistId: migrated.playlistId,
                    migratedLegacy: true,
                    updatedAt: Date.now(),
                  },
                  { merge: true }
                );
                setSyncState("synced");
                setCloudLoading(false);
                flashNotice(
                  "Your saved progress was migrated into your Ketchup library!"
                );
              } catch (err) {
                console.error("Migration error:", err);
                setSyncState("error");
                setCloudLoading(false);
              }
              return;
            }

            setPlaylists([]);
            saveLocalPlaylists(userPlaylistsCacheKey(fbUser.uid), []);
            setSyncState("synced");
            setCloudLoading(false);
            return;
          }

          setPlaylists(items);
          saveLocalPlaylists(userPlaylistsCacheKey(fbUser.uid), items);
          setSyncState("synced");
          setCloudLoading(false);
        },
        (err) => {
          console.error("Firestore playlists sync error:", err);
          setSyncState("error");
          setCloudLoading(false);
          if (!loadLocalPlaylists(userPlaylistsCacheKey(fbUser.uid))) {
            setLoadError(
              "We couldn't reach your saved playlists right now. Please check your internet connection and try again."
            );
          }
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubPlaylists) unsubPlaylists();
      saveTimersRef.current.forEach((t) => clearTimeout(t));
      saveTimersRef.current.clear();
    };
  }, [flashNotice, emailVerifiedTick]);

  // Keep activePlaylistId valid if a playlist is removed
  useEffect(() => {
    if (
      activePlaylistId &&
      !playlists.some((p) => p.playlistId === activePlaylistId)
    ) {
      setActivePlaylistId(null);
    }
  }, [activePlaylistId, playlists]);

  const persistPlaylistUpdate = useCallback((updatedRecord, immediate = false) => {
    const clean = normalizePlaylistRecord(updatedRecord);
    if (!clean) return;

    setPlaylists((prev) => {
      const exists = prev.some((p) => p.playlistId === clean.playlistId);
      const next = exists
        ? prev.map((p) => (p.playlistId === clean.playlistId ? clean : p))
        : [...prev, clean];

      const u = activeUserRef.current;
      saveLocalPlaylists(
        u ? userPlaylistsCacheKey(u.uid) : GUEST_PLAYLISTS_KEY,
        next
      );
      return next;
    });

    const u = activeUserRef.current;
    if (!u || !db) {
      setSyncState("local");
      return;
    }

    setSyncState("saving");
    const existingTimer = saveTimersRef.current.get(clean.playlistId);
    if (existingTimer) clearTimeout(existingTimer);

    const writeNow = async () => {
      if (!activeUserRef.current || !db) return;
      try {
        await setDoc(
          doc(
            db,
            "users",
            activeUserRef.current.uid,
            "playlists",
            clean.playlistId
          ),
          clean
        );
        setSyncState("synced");
      } catch (err) {
        console.error("Failed to save playlist:", err);
        setSyncState("error");
      }
    };

    if (immediate) {
      writeNow();
    } else {
      const timer = window.setTimeout(writeNow, 450);
      saveTimersRef.current.set(clean.playlistId, timer);
    }
  }, []);

  const handleAddPlaylist = useCallback(
    async (newPlaylist, meta = {}) => {
      persistPlaylistUpdate(newPlaylist, true);
      persistActiveId(newPlaylist.playlistId);
      flashNotice(
        meta?.fromVideoLink
          ? `Found the playlist from your video link — imported "${newPlaylist.title}" (${newPlaylist.videoCount} videos)!`
          : `Added "${newPlaylist.title}" (${newPlaylist.videoCount} videos)`
      );
    },
    [persistPlaylistUpdate, persistActiveId, flashNotice]
  );

  const handleAddSamplePlaylist = useCallback(() => {
    const sample = buildDefaultPlaylist();
    const existing = playlists.find((p) => p.playlistId === sample.playlistId);
    if (existing) {
      persistActiveId(existing.playlistId);
      return;
    }
    handleAddPlaylist(sample);
  }, [playlists, persistActiveId, handleAddPlaylist]);

  const handleRefreshPlaylist = useCallback(
    async (playlistId) => {
      const current = playlists.find((p) => p.playlistId === playlistId);
      if (!current) return;
      setRefreshingId(playlistId);
      handleImportStateChange(true, "Refreshing playlist…");
      try {
        const fresh = await fetchPlaylistFromApi(playlistId);
        const merged = normalizePlaylistRecord({
          ...fresh,
          addedAt: current.addedAt,
          done: current.done,
          notes: current.notes,
          goal: current.goal,
          speed: current.speed,
          updatedAt: Date.now(),
        });
        persistPlaylistUpdate(merged, true);
        const diff = merged.videoCount - current.videoCount;
        flashNotice(
          diff > 0
            ? `Synced! Found ${diff} new video${diff === 1 ? "" : "s"}.`
            : `Playlist is up to date (${merged.videoCount} videos).`
        );
      } catch (err) {
        flashNotice(`Refresh failed: ${err?.message || "Try again later."}`);
      } finally {
        setRefreshingId(null);
        handleImportStateChange(false);
      }
    },
    [playlists, persistPlaylistUpdate, flashNotice, handleImportStateChange]
  );

  const handleDeletePlaylist = useCallback(
    async (playlistId) => {
      setPlaylists((prev) => {
        const next = prev.filter((p) => p.playlistId !== playlistId);
        const u = activeUserRef.current;
        saveLocalPlaylists(
          u ? userPlaylistsCacheKey(u.uid) : GUEST_PLAYLISTS_KEY,
          next
        );
        return next;
      });
      if (playerState?.playlistId === playlistId) setPlayerState(null);
      if (activePlaylistId === playlistId) persistActiveId(null);

      const u = activeUserRef.current;
      if (u && db) {
        setSyncState("saving");
        try {
          await deleteDoc(doc(db, "users", u.uid, "playlists", playlistId));
          setSyncState("synced");
        } catch (err) {
          console.error("Failed to delete playlist:", err);
          setSyncState("error");
        }
      }
    },
    [activePlaylistId, playerState, persistActiveId]
  );

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.playlistId === activePlaylistId) || null,
    [playlists, activePlaylistId]
  );

  const globalActivity = useMemo(
    () => computeGlobalActivity(playlists, 52),
    [playlists]
  );

  const activeActivity = useMemo(
    () => (activePlaylist ? computeGlobalActivity([activePlaylist], 52) : null),
    [activePlaylist]
  );

  const stats = useMemo(
    () => (activePlaylist ? computePlaylistStats(activePlaylist) : null),
    [activePlaylist]
  );

  const updatePlaylistFieldById = useCallback(
    (playlistId, updater) => {
      const target = playlists.find((p) => p.playlistId === playlistId);
      if (!target) return;
      persistPlaylistUpdate(updater(target));
    },
    [playlists, persistPlaylistUpdate]
  );

  const handleToggleDoneFor = useCallback(
    (playlistId, videoId, checked) => {
      updatePlaylistFieldById(playlistId, (pl) => {
        const nextDone = { ...(pl.done || {}) };
        if (checked) nextDone[videoId] = Date.now();
        else delete nextDone[videoId];
        return { ...pl, done: nextDone, updatedAt: Date.now() };
      });
    },
    [updatePlaylistFieldById]
  );

  const handleSaveNoteFor = useCallback(
    (playlistId, videoId, text) => {
      updatePlaylistFieldById(playlistId, (pl) => {
        const nextNotes = { ...(pl.notes || {}) };
        if (text) nextNotes[videoId] = text;
        else delete nextNotes[videoId];
        return { ...pl, notes: nextNotes, updatedAt: Date.now() };
      });
    },
    [updatePlaylistFieldById]
  );

  const handleGoalChange = useCallback(
    (raw) => {
      if (!activePlaylist) return;
      const n = Number(raw);
      if (!Number.isFinite(n)) return;
      const clamped = Math.min(1440, Math.max(0, Math.round(n)));
      persistPlaylistUpdate({
        ...activePlaylist,
        goal: clamped,
        updatedAt: Date.now(),
      });
    },
    [activePlaylist, persistPlaylistUpdate]
  );

  const handleSpeedChange = useCallback(
    (raw) => {
      if (!activePlaylist) return;
      const n = Number(raw);
      if (!Number.isFinite(n)) return;
      const clamped = Math.min(5, Math.max(0.25, Number(n.toFixed(2))));
      persistPlaylistUpdate({
        ...activePlaylist,
        speed: clamped,
        updatedAt: Date.now(),
      });
    },
    [activePlaylist, persistPlaylistUpdate]
  );

  // Embedded mini-player helpers
  const playerPlaylist = useMemo(
    () =>
      playerState
        ? playlists.find((p) => p.playlistId === playerState.playlistId) || null
        : null,
    [playlists, playerState]
  );

  const playerIndex = useMemo(() => {
    if (!playerPlaylist || !playerState) return -1;
    return playerPlaylist.videos.findIndex((v) => v.id === playerState.videoId);
  }, [playerPlaylist, playerState]);

  const playerVideo =
    playerPlaylist && playerIndex >= 0
      ? playerPlaylist.videos[playerIndex]
      : null;

  const openVideoInPlayer = useCallback(
    (videoId) => {
      if (!activePlaylist) return;
      setPlayerState({
        playlistId: activePlaylist.playlistId,
        videoId,
        minimized: false,
      });
    },
    [activePlaylist]
  );

  const handlePlayerPrev = useCallback(() => {
    if (!playerPlaylist || playerIndex <= 0) return;
    setPlayerState((prev) => ({
      ...prev,
      videoId: playerPlaylist.videos[playerIndex - 1].id,
    }));
  }, [playerPlaylist, playerIndex]);

  const handlePlayerNext = useCallback(() => {
    if (
      !playerPlaylist ||
      playerIndex < 0 ||
      playerIndex >= playerPlaylist.videos.length - 1
    ) {
      return;
    }
    setPlayerState((prev) => ({
      ...prev,
      videoId: playerPlaylist.videos[playerIndex + 1].id,
    }));
  }, [playerPlaylist, playerIndex]);

  const handlePlayerCompleteAndNext = useCallback(() => {
    if (!playerPlaylist || !playerVideo) return;
    handleToggleDoneFor(playerPlaylist.playlistId, playerVideo.id, true);
    if (playerIndex < playerPlaylist.videos.length - 1) {
      setPlayerState((prev) => ({
        ...prev,
        videoId: playerPlaylist.videos[playerIndex + 1].id,
      }));
    }
  }, [playerPlaylist, playerVideo, playerIndex, handleToggleDoneFor]);

  const filteredVideos = useMemo(() => {
    if (!activePlaylist) return [];
    const q = query.trim().toLowerCase();
    return activePlaylist.videos.filter((v) => {
      const isDone = Boolean(activePlaylist.done?.[v.id]);
      const note = activePlaylist.notes?.[v.id] || "";
      if (filter === "done" && !isDone) return false;
      if (filter === "todo" && isDone) return false;
      if (filter === "notes" && !note) return false;
      if (q) {
        const hay = `${v.index} ${v.title} ${note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activePlaylist, query, filter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredVideos.length / VIDEOS_PER_PAGE)
  );
  const safePage = Math.min(currentPage, totalPages);

  const pagedVideos = useMemo(() => {
    const start = (safePage - 1) * VIDEOS_PER_PAGE;
    return filteredVideos.slice(start, start + VIDEOS_PER_PAGE);
  }, [filteredVideos, safePage]);

  const handlePageChange = useCallback((page) => {
    setCurrentPage(page);
    const listTop = document.getElementById("checklist-section");
    if (listTop) listTop.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const handleJumpToNext = useCallback(() => {
    if (!activePlaylist || !stats?.nextVideo) return;
    setFilter("all");
    setQuery("");
    const idx = activePlaylist.videos.findIndex(
      (v) => v.id === stats.nextVideo.id
    );
    const targetPage = idx >= 0 ? Math.floor(idx / VIDEOS_PER_PAGE) + 1 : 1;
    setCurrentPage(targetPage);
    window.setTimeout(() => {
      const el = document.getElementById(`video-${stats.nextVideo.id}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  }, [activePlaylist, stats]);

  // Show the sleek floating sign-in nudge smoothly after landing for guests
  useEffect(() => {
    if (!authReady || user || promptDismissed || !isFirebaseConfigured) {
      setPromptVisible(false);
      return;
    }
    const t = window.setTimeout(() => setPromptVisible(true), 1400);
    return () => window.clearTimeout(t);
  }, [authReady, user, promptDismissed]);

  const openAuthModal = useCallback((mode = "signin") => {
    setAuthModalInitialMode(mode);
    setPromptVisible(false);
    setAuthModalOpen(true);
  }, []);

  const dismissPrompt = useCallback(() => {
    setPromptVisible(false);
    setPromptDismissed(true);
    try {
      sessionStorage.setItem("ketchup-auth-prompt-dismissed", "1");
    } catch {
      // Ignore
    }
  }, []);

  const handleSignOut = async () => {
    if (!auth) return;
    await signOut(auth);
    setPlayerState(null);
  };

  const existingIds = useMemo(
    () => new Set(playlists.map((p) => p.playlistId)),
    [playlists]
  );

  const displayName =
    user?.displayName || user?.email?.split("@")[0] || "Account";
  const initials = displayName.slice(0, 1).toUpperCase();

  const needsEmailVerification = Boolean(
    user &&
      user.providerData?.some((p) => p.providerId === "password") &&
      !user.emailVerified
  );

  return (
    <div className="app-shell">
      <div className="topbar-wrap">
        <header className="app-header">
          <div className="brand">
            <button
              type="button"
              className="brand-mark-btn"
              onClick={() => persistActiveId(null)}
              aria-label="Ketchup home — all playlists"
            >
              <img
                src={ketchupLogo}
                alt=""
                className="brand-logo-img"
                width="42"
                height="42"
              />
              <div className="brand-text">
                <h1>
                  Ketchup
                </h1>
                <p className="brand-sub">
                  {activePlaylist
                    ? `${activePlaylist.channel} · ${activePlaylist.videoCount} videos`
                    : "Catch up on all your playlists"}
                </p>
              </div>
            </button>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="icon-toggle"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              <span className="theme-icon-wrap" key={theme}>
                {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              </span>
            </button>

            <span
              className={`sync-pill ${syncState}`}
              aria-live="polite"
              title={
                syncState === "synced"
                  ? "Synced to your account"
                  : syncState === "saving"
                  ? "Saving changes…"
                  : syncState === "error"
                  ? "Offline — changes stay saved on this device"
                  : "Saved on this device"
              }
            >
              {syncState === "synced" && (
                <>
                  <Cloud size={14} /> <span className="sync-label">Synced</span>
                </>
              )}
              {syncState === "saving" && (
                <>
                  <Loader2 size={14} className="spin" />{" "}
                  <span className="sync-label">Saving…</span>
                </>
              )}
              {syncState === "error" && (
                <>
                  <AlertCircle size={14} />{" "}
                  <span className="sync-label">Offline</span>
                </>
              )}
              {(syncState === "local" || syncState === "idle") && (
                <>
                  <CloudOff size={14} />{" "}
                  <span className="sync-label">On device</span>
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
                onClick={() => openAuthModal("signin")}
              >
                <LogIn size={14} /> Sign in
              </button>
            )}
          </div>
        </header>
      </div>

      {notice && (
        <div className="banner" role="status">
          <span>{notice}</span>
        </div>
      )}

      {!authReady || (user && cloudLoading) ? (
        activePlaylistId ? (
          <ChecklistSkeleton />
        ) : (
          <LibrarySkeleton />
        )
      ) : loadError && playlists.length === 0 ? (
        <ErrorScreen
          title="Couldn't load your playlists"
          message={loadError}
          actionLabel="Try again"
          onAction={() => window.location.reload()}
          secondaryLabel="Continue on this device"
          onSecondary={() => setLoadError("")}
        />
      ) : !activePlaylist ? (
        <PlaylistLibrary
          playlists={playlists}
          existingIds={existingIds}
          activity={globalActivity}
          refreshingId={refreshingId}
          onOpenPlaylist={persistActiveId}
          onOpenAddModal={() => setAddModalOpen(true)}
          onAddPlaylist={handleAddPlaylist}
          onAddSamplePlaylist={handleAddSamplePlaylist}
          onRefreshPlaylist={handleRefreshPlaylist}
          onDeletePlaylist={handleDeletePlaylist}
          onImportStateChange={handleImportStateChange}
        />
      ) : (
        <>
          <div className="playlist-nav-bar">
            <button
              type="button"
              className="btn secondary sm"
              onClick={() => persistActiveId(null)}
            >
              <ArrowLeft size={15} /> All Playlists
            </button>

            <div className="playlist-nav-title">{activePlaylist.title}</div>

            <div className="playlist-nav-actions">
              <button
                type="button"
                className={`btn secondary sm insights-toggle${
                  showInsights ? " is-open" : ""
                }`}
                onClick={toggleInsights}
                aria-expanded={showInsights}
                aria-controls="playlist-insights-panel"
              >
                <SlidersHorizontal size={14} />
                <span>{showInsights ? "Hide stats" : "Show stats"}</span>
                <ChevronDown size={14} className="insights-chevron" />
              </button>
              <button
                type="button"
                className="btn secondary sm"
                disabled={refreshingId === activePlaylist.playlistId}
                onClick={() => handleRefreshPlaylist(activePlaylist.playlistId)}
                title="Check YouTube for newly added videos"
              >
                <RefreshCw
                  size={14}
                  className={
                    refreshingId === activePlaylist.playlistId ? "spin" : ""
                  }
                />{" "}
                Refresh
              </button>
              <button
                type="button"
                className="btn sm"
                onClick={() => setAddModalOpen(true)}
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          <div
            id="playlist-insights-panel"
            className={`collapsible-panel${showInsights ? " is-open" : ""}`}
            aria-hidden={!showInsights}
          >
            <div className="collapsible-inner">
              <StatsDashboard
                stats={stats}
                playlistId={activePlaylist.playlistId}
                onPlayVideo={openVideoInPlayer}
                onGoalChange={handleGoalChange}
                onSpeedChange={handleSpeedChange}
                onJumpToNext={handleJumpToNext}
              />

              {activeActivity && (
                <ActivityHeatmap
                  activity={activeActivity}
                  title="Playlist Activity Heatmap"
                  subtitle="Your daily consistency on this playlist"
                />
              )}
            </div>
          </div>

          <section
            id="checklist-section"
            className="card"
            aria-label="Playlist checklist"
          >
            <FilterBar
              query={query}
              onQueryChange={(val) => {
                setQuery(val);
                setCurrentPage(1);
              }}
              filter={filter}
              onFilterChange={(val) => {
                setFilter(val);
                setCurrentPage(1);
              }}
              shownCount={filteredVideos.length}
              totalCount={activePlaylist.videos.length}
              updatedAt={activePlaylist.updatedAt}
            />

            <Pagination
              currentPage={safePage}
              totalItems={filteredVideos.length}
              pageSize={VIDEOS_PER_PAGE}
              onPageChange={handlePageChange}
            />

            <div className="video-list">
              {pagedVideos.map((v) => (
                <VideoCard
                  key={v.id}
                  video={v}
                  playlistId={activePlaylist.playlistId}
                  doneTimestamp={activePlaylist.done?.[v.id]}
                  note={activePlaylist.notes?.[v.id] || ""}
                  isNext={stats.nextVideo?.id === v.id}
                  isPlaying={
                    playerState?.playlistId === activePlaylist.playlistId &&
                    playerState?.videoId === v.id
                  }
                  onPlayVideo={openVideoInPlayer}
                  onToggleDone={(vid, checked) =>
                    handleToggleDoneFor(activePlaylist.playlistId, vid, checked)
                  }
                  onSaveNote={(vid, text) =>
                    handleSaveNoteFor(activePlaylist.playlistId, vid, text)
                  }
                />
              ))}
              {pagedVideos.length === 0 && (
                <div className="empty-state">
                  No videos match your current search or filter.
                </div>
              )}
            </div>

            <Pagination
              currentPage={safePage}
              totalItems={filteredVideos.length}
              pageSize={VIDEOS_PER_PAGE}
              onPageChange={handlePageChange}
            />
          </section>
        </>
      )}

      <AuthModal
        open={authModalOpen}
        initialMode={authModalInitialMode}
        canClose={true}
        onClose={() => setAuthModalOpen(false)}
        onSkipGuest={() => setAuthModalOpen(false)}
      />

      <AuthPromptToast
        visible={promptVisible && !authModalOpen && !playerState && !addModalOpen && !importState.active}
        onSignIn={() => openAuthModal("signin")}
        onSignUp={() => openAuthModal("signup")}
        onDismiss={dismissPrompt}
      />

      {needsEmailVerification && (
        <VerifyEmailScreen
          user={user}
          onVerified={() => setEmailVerifiedTick((n) => n + 1)}
          onSignOut={handleSignOut}
        />
      )}

      <AddPlaylistModal
        open={addModalOpen}
        existingIds={existingIds}
        onClose={() => setAddModalOpen(false)}
        onAddPlaylist={handleAddPlaylist}
        onOpenExisting={persistActiveId}
        onImportStateChange={handleImportStateChange}
      />

      <ImportOverlay active={importState.active} label={importState.label} />

      <footer className="app-footer">
        <span className="footer-brand">
          <span className="footer-dot" aria-hidden="true" />
          Ketchup · Catch up on all your playlists
        </span>
        <span className="footer-credit">
          Squeezed with care for consistent learners · Built by{" "}
          <a
            href="https://www.linkedin.com/in/samyakmisal"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-link"
          >
            Samyak Misal
          </a>
        </span>
      </footer>

      {playerVideo && playerPlaylist && (
        <MiniPlayer
          video={playerVideo}
          playlist={playerPlaylist}
          minimized={Boolean(playerState?.minimized)}
          isDone={Boolean(playerPlaylist.done?.[playerVideo.id])}
          note={playerPlaylist.notes?.[playerVideo.id] || ""}
          hasPrev={playerIndex > 0}
          hasNext={playerIndex < playerPlaylist.videos.length - 1}
          onToggleMinimize={() =>
            setPlayerState((prev) =>
              prev ? { ...prev, minimized: !prev.minimized } : null
            )
          }
          onClose={() => setPlayerState(null)}
          onPrev={handlePlayerPrev}
          onNext={handlePlayerNext}
          onToggleDone={(vid, checked) =>
            handleToggleDoneFor(playerPlaylist.playlistId, vid, checked)
          }
          onCompleteAndNext={handlePlayerCompleteAndNext}
          onSaveNote={(vid, text) =>
            handleSaveNoteFor(playerPlaylist.playlistId, vid, text)
          }
        />
      )}
    </div>
  );
}
