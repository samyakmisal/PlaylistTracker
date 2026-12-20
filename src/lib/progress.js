export const DEFAULT_PROGRESS = {
  done: {},
  notes: {},
  goal: 90,
  updatedAt: 0,
};

export const GUEST_KEY = "dsa-tracker-guest";
export const userStorageKey = (uid) => `dsa-tracker-${uid}`;

export function loadLocalProgress(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return normalizeProgress(parsed);
  } catch {
    return null;
  }
}

export function saveLocalProgress(key, progress) {
  try {
    localStorage.setItem(key, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function clearLocalProgress(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export function normalizeProgress(data) {
  if (!data || typeof data !== "object") return { ...DEFAULT_PROGRESS };
  const goalNum = Number(data.goal);
  return {
    done: data.done && typeof data.done === "object" ? { ...data.done } : {},
    notes:
      data.notes && typeof data.notes === "object" ? { ...data.notes } : {},
    goal:
      Number.isFinite(goalNum) && goalNum >= 10 && goalNum <= 720
        ? Math.round(goalNum)
        : 90,
    updatedAt: typeof data.updatedAt === "number" ? data.updatedAt : 0,
  };
}

export function hasProgressData(progress) {
  if (!progress) return false;
  return (
    Object.keys(progress.done || {}).length > 0 ||
    Object.keys(progress.notes || {}).length > 0
  );
}

export function countGuestOnlyItems(guest, cloud) {
  if (!guest) return 0;
  const cDone = cloud?.done || {};
  const cNotes = cloud?.notes || {};
  let count = 0;
  for (const id of Object.keys(guest.done || {})) {
    if (!cDone[id]) count++;
  }
  for (const [id, note] of Object.entries(guest.notes || {})) {
    if (note && !cNotes[id]) count++;
  }
  return count;
}

export function mergeProgress(cloud, guest) {
  const c = normalizeProgress(cloud);
  const g = normalizeProgress(guest);
  const mergedDone = { ...g.done };
  for (const [id, ts] of Object.entries(c.done)) {
    mergedDone[id] = mergedDone[id] ? Math.min(mergedDone[id], ts) : ts;
  }
  const mergedNotes = { ...g.notes };
  for (const [id, note] of Object.entries(c.notes)) {
    if (note) mergedNotes[id] = note;
  }
  return {
    done: mergedDone,
    notes: mergedNotes,
    goal: c.updatedAt >= g.updatedAt ? c.goal : g.goal,
    updatedAt: Date.now(),
  };
}

export function formatMinutes(totalMin) {
  const m = Math.max(0, Math.round(totalMin));
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem ? `${h}h ${rem}m` : `${h}h`;
  }
  return `${m}m`;
}

export function formatBadgeDuration(totalSec) {
  const sec = Math.max(0, Math.round(totalSec || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function localDayKey(timestamp) {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export function computeStats(videos, progress) {
  const doneMap = progress.done || {};
  const doneVideos = videos.filter((v) => Boolean(doneMap[v.id]));
  const watchedMin = doneVideos.reduce((acc, v) => acc + v.durationMin, 0);
  const totalMin = videos.reduce((acc, v) => acc + v.durationMin, 0);
  const remainingMin = Math.max(0, totalMin - watchedMin);
  const totalCount = videos.length;
  const doneCount = doneVideos.length;
  const percent = totalCount ? (doneCount / totalCount) * 100 : 0;

  const byDay = {};
  for (const v of doneVideos) {
    const k = localDayKey(doneMap[v.id]);
    byDay[k] = (byDay[k] || 0) + v.durationMin;
  }

  const todayKey = localDayKey(Date.now());
  const todayVideos = doneVideos.filter((v) => localDayKey(doneMap[v.id]) === todayKey);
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

  const goalMin = Math.max(10, Number(progress.goal) || 90);
  const daysAtGoal = remainingMin > 0 ? Math.ceil(remainingMin / goalMin) : 0;
  const goalDate = new Date();
  goalDate.setDate(goalDate.getDate() + daysAtGoal);

  const daysAtRealPace =
    avgActiveDayMin > 0 && remainingMin > 0
      ? Math.ceil(remainingMin / avgActiveDayMin)
      : 0;

  const nextVideo = videos.find((v) => !doneMap[v.id]) || null;

  return {
    totalCount,
    doneCount,
    percent,
    watchedMin,
    totalMin,
    remainingMin,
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
