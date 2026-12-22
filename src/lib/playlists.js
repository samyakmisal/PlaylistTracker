import defaultPlaylistJson from "../data/playlist.json";
import { localDayKey } from "./progress";

export const VIDEOS_PER_PAGE = 30;
export const SPEED_PRESETS = [1, 1.25, 1.5, 1.75, 2, 2.5, 3];
export const DEFAULT_PLAYLIST_ID = defaultPlaylistJson.playlistId;

export const GUEST_PLAYLISTS_KEY = "dsa-tracker-v2-guest-playlists";
export const userPlaylistsCacheKey = (uid) =>
  `dsa-tracker-v2-${uid}-playlists`;
export const ACTIVE_PLAYLIST_KEY = "dsa-tracker-v2-active-playlist";

export function buildDefaultPlaylist(overrides = {}) {
  const now = Date.now();
  return normalizePlaylistRecord({
    playlistId: defaultPlaylistJson.playlistId,
    title: defaultPlaylistJson.title,
    channel: defaultPlaylistJson.channel,
    thumbnail: defaultPlaylistJson.videos[0]?.thumbnail || "",
    videoCount: defaultPlaylistJson.videoCount,
    totalDurationSec: defaultPlaylistJson.totalDurationSec,
    addedAt: now,
    updatedAt: now,
    videos: defaultPlaylistJson.videos,
    done: {},
    notes: {},
    goal: 90,
    speed: 1,
    ...overrides,
  });
}

export function normalizePlaylistRecord(raw) {
  if (!raw || typeof raw !== "object") return null;
  const playlistId = String(raw.playlistId || "").trim();
  if (!playlistId) return null;

  const videos = Array.isArray(raw.videos)
    ? raw.videos.slice(0, 1500).map((v, i) => ({
        index: typeof v.index === "number" ? v.index : i + 1,
        id: String(v.id || ""),
        title: String(v.title || "Untitled video").slice(0, 300),
        durationSec: Math.max(0, Number(v.durationSec) || 0),
        durationMin: Math.max(
          0,
          Number(v.durationMin) || Number(((v.durationSec || 0) / 60).toFixed(2))
        ),
        thumbnail:
          typeof v.thumbnail === "string" && v.thumbnail
            ? v.thumbnail
            : `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
      }))
    : [];

  const totalDurationSec =
    Number(raw.totalDurationSec) >= 0
      ? Number(raw.totalDurationSec)
      : videos.reduce((acc, v) => acc + v.durationSec, 0);

  const goalNum = Number(raw.goal);
  const speedNum = Number(raw.speed);

  return {
    playlistId: playlistId.slice(0, 128),
    title: String(raw.title || "YouTube Playlist").slice(0, 200),
    channel: String(raw.channel || "YouTube").slice(0, 150),
    thumbnail: String(raw.thumbnail || videos[0]?.thumbnail || "").slice(0, 500),
    videoCount: videos.length,
    totalDurationSec: Math.min(50000000, Math.max(0, totalDurationSec)),
    addedAt: Number(raw.addedAt) >= 0 ? Math.round(Number(raw.addedAt)) : Date.now(),
    updatedAt:
      Number(raw.updatedAt) >= 0 ? Math.round(Number(raw.updatedAt)) : Date.now(),
    videos,
    done: raw.done && typeof raw.done === "object" ? { ...raw.done } : {},
    notes: raw.notes && typeof raw.notes === "object" ? { ...raw.notes } : {},
    goal:
      Number.isFinite(goalNum) && goalNum >= 0 && goalNum <= 1440
        ? Math.round(goalNum)
        : 90,
    speed:
      Number.isFinite(speedNum) && speedNum >= 0.25 && speedNum <= 5
        ? Number(speedNum.toFixed(2))
        : 1,
  };
}

export function loadLocalPlaylists(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const cleaned = parsed.map(normalizePlaylistRecord).filter(Boolean);
    return cleaned.length ? cleaned : null;
  } catch {
    return null;
  }
}

export function saveLocalPlaylists(key, playlists) {
  try {
    localStorage.setItem(key, JSON.stringify(playlists));
  } catch {
    // Ignore quota / private browsing errors
  }
}

export function inspectPlaylistInput(input) {
  const raw = String(input || "").trim();
  if (!raw) return { ok: false, fromVideoLink: false, error: "Paste a YouTube playlist URL or playlist ID." };

  const isUnsupported = (id) =>
    id === "WL" || id === "LL" || /^RD[A-Za-z0-9_-]*$/.test(id);

  const unsupportedMsg =
    "Watch Later, Liked Videos, and YouTube Mix playlists can't be imported because they're private or auto-generated.";
  const singleVideoMsg =
    "That looks like a single video link. Open it inside its playlist or paste a playlist URL containing list=.";

  try {
    if (raw.includes("://") || raw.includes("youtube.com") || raw.includes("youtu.be")) {
      const normalized = raw.includes("://") ? raw : `https://${raw}`;
      const u = new URL(normalized);
      const list = u.searchParams.get("list");
      const hasVideo =
        Boolean(u.searchParams.get("v")) ||
        u.hostname.includes("youtu.be") ||
        u.pathname.startsWith("/shorts/") ||
        u.pathname.startsWith("/live/");

      if (list) {
        if (isUnsupported(list)) {
          return { ok: false, fromVideoLink: hasVideo, error: unsupportedMsg };
        }
        if (/^[A-Za-z0-9_-]{10,128}$/.test(list)) {
          return { ok: true, playlistId: list, fromVideoLink: hasVideo };
        }
      }
      if (hasVideo) {
        return { ok: false, fromVideoLink: true, error: singleVideoMsg };
      }
    }
  } catch {
    // Fall through
  }

  const listParam = /[?&]list=([A-Za-z0-9_-]{2,128})/.exec(raw);
  if (listParam) {
    const id = listParam[1];
    if (isUnsupported(id)) {
      return { ok: false, fromVideoLink: /[?&]v=/.test(raw), error: unsupportedMsg };
    }
    if (/^[A-Za-z0-9_-]{10,128}$/.test(id)) {
      return {
        ok: true,
        playlistId: id,
        fromVideoLink: /[?&]v=|youtu\.be\//i.test(raw),
      };
    }
  }

  if (isUnsupported(raw)) {
    return { ok: false, fromVideoLink: false, error: unsupportedMsg };
  }

  if (/^[A-Za-z0-9_-]{10,128}$/.test(raw)) {
    return { ok: true, playlistId: raw, fromVideoLink: false };
  }

  return {
    ok: false,
    fromVideoLink: false,
    error: "Invalid YouTube playlist URL or ID. Paste a link containing list=PL...",
  };
}

export async function fetchPlaylistFromApi(urlOrId) {
  const res = await fetch(
    `/api/playlist?list=${encodeURIComponent(String(urlOrId || "").trim())}`
  );
  const contentType = res.headers.get("content-type") || "";
  let data = null;
  if (contentType.includes("application/json")) {
    data = await res.json();
  } else {
    const text = await res.text();
    throw new Error(
      res.ok
        ? "Unexpected response from playlist API."
        : `Playlist service unavailable (${res.status}). ${text.slice(0, 80)}`
    );
  }
  if (!res.ok) {
    throw new Error(data?.error || `Failed to load playlist (${res.status}).`);
  }
  return normalizePlaylistRecord({
    ...data,
    addedAt: Date.now(),
    updatedAt: Date.now(),
    done: {},
    notes: {},
    goal: 90,
    speed: 1,
  });
}

export function computePlaylistStats(playlist) {
  const videos = playlist?.videos || [];
  const doneMap = playlist?.done || {};
  const speed = Math.min(5, Math.max(0.25, Number(playlist?.speed) || 1));
  const rawGoal = Number(playlist?.goal);
  const goalMin = Number.isFinite(rawGoal)
    ? Math.min(1440, Math.max(0, Math.round(rawGoal)))
    : 90;

  const doneVideos = videos.filter((v) => Boolean(doneMap[v.id]));
  const totalMin = videos.reduce((acc, v) => acc + v.durationMin, 0);
  const watchedMin = doneVideos.reduce((acc, v) => acc + v.durationMin, 0);
  const remainingMin = Math.max(0, totalMin - watchedMin);
  const totalCount = videos.length;
  const doneCount = doneVideos.length;
  const percent = totalCount ? (doneCount / totalCount) * 100 : 0;

  const effectiveTotalMin = totalMin / speed;
  const effectiveWatchedMin = watchedMin / speed;
  const effectiveRemainingMin = remainingMin / speed;
  const savedBySpeedMin = remainingMin - effectiveRemainingMin;

  const speedBreakdown = SPEED_PRESETS.map((s) => ({
    speed: s,
    totalMin: totalMin / s,
    remainingMin: remainingMin / s,
  }));

  const byDay = {};
  for (const v of doneVideos) {
    const k = localDayKey(doneMap[v.id]);
    byDay[k] = (byDay[k] || 0) + v.durationMin;
  }

  const todayKey = localDayKey(Date.now());
  const todayVideos = doneVideos.filter(
    (v) => localDayKey(doneMap[v.id]) === todayKey
  );
  const todayCount = todayVideos.length;
  const todayMin = todayVideos.reduce((acc, v) => acc + v.durationMin, 0);

  let streak = 0;
  const cursor = new Date();
  if (!byDay[localDayKey(cursor.getTime())]) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (byDay[localDayKey(cursor.getTime())]) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const activeDays = Object.keys(byDay).length;
  const avgActiveDayMin = activeDays ? watchedMin / activeDays : 0;

  const daysAtGoal =
    goalMin > 0 && effectiveRemainingMin > 0
      ? Math.ceil(effectiveRemainingMin / goalMin)
      : 0;
  const goalDate = new Date();
  goalDate.setDate(goalDate.getDate() + daysAtGoal);

  const effectiveAvgPerDay = avgActiveDayMin / speed;
  const daysAtRealPace =
    effectiveAvgPerDay > 0 && effectiveRemainingMin > 0
      ? Math.ceil(effectiveRemainingMin / effectiveAvgPerDay)
      : 0;

  const nextVideo = videos.find((v) => !doneMap[v.id]) || null;

  return {
    totalCount,
    doneCount,
    percent,
    totalMin,
    watchedMin,
    remainingMin,
    speed,
    effectiveTotalMin,
    effectiveWatchedMin,
    effectiveRemainingMin,
    savedBySpeedMin,
    speedBreakdown,
    todayCount,
    todayMin,
    streak,
    activeDays,
    avgActiveDayMin,
    goalMin,
    daysAtGoal,
    goalDate,
    daysAtRealPace,
    nextVideo,
  };
}

export function computeGlobalActivity(playlists, weeksCount = 52) {
  const byDay = {};
  let totalVideosDone = 0;
  let totalMinutesWatched = 0;

  for (const pl of playlists || []) {
    const doneMap = pl.done || {};
    const videoById = new Map((pl.videos || []).map((v) => [v.id, v]));
    for (const [vid, ts] of Object.entries(doneMap)) {
      if (typeof ts !== "number" || !Number.isFinite(ts) || ts <= 0) continue;
      const key = localDayKey(ts);
      const video = videoById.get(vid);
      const mins = video ? video.durationMin : 0;
      if (!byDay[key]) {
        byDay[key] = { count: 0, minutes: 0 };
      }
      byDay[key].count += 1;
      byDay[key].minutes += mins;
      totalVideosDone += 1;
      totalMinutesWatched += mins;
    }
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = localDayKey(today.getTime());
  const todayEntry = byDay[todayKey] || { count: 0, minutes: 0 };

  // Current streak
  let currentStreak = 0;
  const cursor = new Date(today);
  if (!byDay[localDayKey(cursor.getTime())]) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (byDay[localDayKey(cursor.getTime())]) {
    currentStreak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Longest streak across all recorded days
  const sortedKeys = Object.keys(byDay).sort();
  let longestStreak = 0;
  let running = 0;
  let prevDate = null;
  for (const k of sortedKeys) {
    const [y, m, d] = k.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    if (prevDate) {
      const diffDays = Math.round((dt - prevDate) / 86400000);
      if (diffDays === 1) running += 1;
      else if (diffDays > 1) running = 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevDate = dt;
  }

  // Build GitHub-style calendar grid ending at the Saturday of this week
  const end = new Date(today);
  end.setDate(end.getDate() + (6 - end.getDay()));

  const start = new Date(end);
  start.setDate(start.getDate() - (weeksCount * 7 - 1));

  const weeks = [];
  const monthLabels = [];
  let lastMonth = -1;
  const dayPtr = new Date(start);

  for (let w = 0; w < weeksCount; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const k = localDayKey(dayPtr.getTime());
      const entry = byDay[k] || { count: 0, minutes: 0 };
      const isFuture = dayPtr.getTime() > today.getTime();
      if (d === 0 && dayPtr.getMonth() !== lastMonth) {
        monthLabels.push({
          weekIndex: w,
          label: dayPtr.toLocaleDateString(undefined, { month: "short" }),
        });
        lastMonth = dayPtr.getMonth();
      }
      days.push({
        key: k,
        date: new Date(dayPtr),
        count: entry.count,
        minutes: entry.minutes,
        isFuture,
        isToday: k === todayKey,
        level:
          entry.count === 0
            ? 0
            : entry.count === 1
            ? 1
            : entry.count === 2
            ? 2
            : entry.count <= 4
            ? 3
            : 4,
      });
      dayPtr.setDate(dayPtr.getDate() + 1);
    }
    weeks.push(days);
  }

  return {
    byDay,
    currentStreak,
    longestStreak,
    activeDays: sortedKeys.length,
    totalVideosDone,
    totalMinutesWatched,
    todayCount: todayEntry.count,
    todayMinutes: todayEntry.minutes,
    weeks,
    monthLabels,
  };
}
