export function parsePlaylistSource(input) {
  const raw = String(input || "").trim();
  if (!raw) return { playlistId: null, fromVideoLink: false, reason: "empty" };

  const isUnsupportedAutoPlaylist = (id) =>
    id === "WL" || id === "LL" || /^RD[A-Za-z0-9_-]*$/.test(id);

  // Accept full URL or bare playlist ID
  try {
    if (
      raw.includes("://") ||
      raw.includes("youtube.com") ||
      raw.includes("youtu.be")
    ) {
      const normalized = raw.includes("://") ? raw : `https://${raw}`;
      const u = new URL(normalized);
      const list = u.searchParams.get("list");
      const hasVideo =
        Boolean(u.searchParams.get("v")) ||
        u.hostname.includes("youtu.be") ||
        u.pathname.startsWith("/shorts/") ||
        u.pathname.startsWith("/live/");

      if (list) {
        if (isUnsupportedAutoPlaylist(list)) {
          return {
            playlistId: null,
            fromVideoLink: hasVideo,
            reason: "unsupported",
            listId: list,
          };
        }
        if (/^[A-Za-z0-9_-]{10,128}$/.test(list)) {
          return { playlistId: list, fromVideoLink: hasVideo, reason: "ok" };
        }
      }

      if (hasVideo) {
        return {
          playlistId: null,
          fromVideoLink: true,
          reason: "single-video",
        };
      }
    }
  } catch {
    // Fall through to regex check
  }

  const listParam = /[?&]list=([A-Za-z0-9_-]{2,128})/.exec(raw);
  if (listParam) {
    const id = listParam[1];
    if (isUnsupportedAutoPlaylist(id)) {
      return {
        playlistId: null,
        fromVideoLink: /[?&]v=/.test(raw),
        reason: "unsupported",
        listId: id,
      };
    }
    if (/^[A-Za-z0-9_-]{10,128}$/.test(id)) {
      return {
        playlistId: id,
        fromVideoLink: /[?&]v=|youtu\.be\//i.test(raw),
        reason: "ok",
      };
    }
  }

  if (isUnsupportedAutoPlaylist(raw)) {
    return {
      playlistId: null,
      fromVideoLink: false,
      reason: "unsupported",
      listId: raw,
    };
  }

  if (/^[A-Za-z0-9_-]{10,128}$/.test(raw)) {
    return { playlistId: raw, fromVideoLink: false, reason: "ok" };
  }

  return { playlistId: null, fromVideoLink: false, reason: "invalid" };
}

export function getPlaylistInputError(parsed) {
  if (!parsed || parsed.playlistId) return "";
  switch (parsed.reason) {
    case "empty":
      return "Paste a YouTube playlist URL or playlist ID.";
    case "single-video":
      return "That looks like a single video link. Open it inside its playlist or paste a playlist URL containing list=.";
    case "unsupported":
      return "Watch Later, Liked Videos, and YouTube Mix playlists can't be imported because they're private or auto-generated.";
    default:
      return "Invalid YouTube playlist URL or ID. Paste a link containing list=PL...";
  }
}

export function parsePlaylistId(input) {
  return parsePlaylistSource(input).playlistId;
}

function parseDurationIso(iso) {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || "") || [];
  return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
}

function parseLengthText(text) {
  if (!text) return 0;
  const parts = String(text)
    .trim()
    .split(":")
    .map((n) => parseInt(n, 10) || 0);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function readText(obj) {
  if (!obj) return "";
  if (typeof obj === "string") return obj;
  if (typeof obj.simpleText === "string") return obj.simpleText;
  if (typeof obj.content === "string") return obj.content;
  if (Array.isArray(obj.runs)) return obj.runs.map((r) => r.text).join("");
  return "";
}

function extractVideoFromRenderer(r) {
  if (!r || !r.videoId) return null;
  const title = readText(r.title).trim();
  if (!title || title === "Private video" || title === "Deleted video") {
    return null;
  }
  const durationSec =
    parseInt(r.lengthSeconds, 10) || parseLengthText(readText(r.lengthText));
  return {
    id: r.videoId,
    title,
    durationSec,
    durationMin: Number((durationSec / 60).toFixed(2)),
    thumbnail: `https://i.ytimg.com/vi/${r.videoId}/mqdefault.jpg`,
  };
}

function extractVideoFromLockup(vm) {
  if (!vm) return null;
  const id =
    vm.contentId ||
    vm.rendererContext?.commandContext?.onTap?.innertubeCommand?.watchEndpoint
      ?.videoId;
  if (!id) return null;

  const title = readText(vm.metadata?.lockupMetadataViewModel?.title).trim();
  if (!title || title === "Private video" || title === "Deleted video") {
    return null;
  }

  let durationText = "";
  const overlays = vm.contentImage?.thumbnailViewModel?.overlays || [];
  for (const ov of overlays) {
    const badges = ov?.thumbnailBottomOverlayViewModel?.badges || [];
    for (const b of badges) {
      const t = b?.thumbnailBadgeViewModel?.text;
      if (t && /^\d+(?::\d{2}){1,2}$/.test(t.trim())) {
        durationText = t.trim();
        break;
      }
    }
    if (durationText) break;
  }

  const durationSec = parseLengthText(durationText);
  return {
    id,
    title,
    durationSec,
    durationMin: Number((durationSec / 60).toFixed(2)),
    thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
  };
}

function extractContinuationToken(obj) {
  if (!obj) return null;
  return (
    obj.continuationEndpoint?.continuationCommand?.token ||
    obj.continuationCommand?.innertubeCommand?.continuationCommand?.token ||
    obj.continuationCommand?.token ||
    obj.continuationEndpoint?.commandExecutorCommand?.commands?.find(
      (c) => c.continuationCommand?.token
    )?.continuationCommand?.token ||
    null
  );
}

function walkAndCollect(node, videos, continuations, seenIds, depth = 0) {
  if (!node || typeof node !== "object" || depth > 25) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      walkAndCollect(item, videos, continuations, seenIds, depth + 1);
    }
    return;
  }
  if (node.playlistVideoRenderer) {
    const v = extractVideoFromRenderer(node.playlistVideoRenderer);
    if (v && !seenIds.has(v.id)) {
      seenIds.add(v.id);
      videos.push(v);
    }
    return;
  }
  if (node.lockupViewModel) {
    const v = extractVideoFromLockup(node.lockupViewModel);
    if (v && !seenIds.has(v.id)) {
      seenIds.add(v.id);
      videos.push(v);
    }
    return;
  }
  if (node.continuationItemRenderer) {
    const token = extractContinuationToken(node.continuationItemRenderer);
    if (token) continuations.push(token);
    return;
  }
  if (node.continuationItemViewModel) {
    const token = extractContinuationToken(node.continuationItemViewModel);
    if (token) continuations.push(token);
    return;
  }
  for (const val of Object.values(node)) {
    if (val && typeof val === "object") {
      walkAndCollect(val, videos, continuations, seenIds, depth + 1);
    }
  }
}

function extractJsonAfterMarker(html, marker) {
  const start = html.indexOf(marker);
  if (start === -1) return null;
  const jsonStart = html.indexOf("{", start + marker.length);
  if (jsonStart === -1) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = jsonStart; i < html.length; i++) {
    const ch = html[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) {
          return JSON.parse(html.slice(jsonStart, i + 1));
        }
      }
    }
  }
  return null;
}

async function fetchViaApiKey(playlistId, apiKey) {
  const raw = [];
  let pageToken = "";
  let playlistTitle = "YouTube Playlist";
  let channelTitle = "YouTube";

  const metaRes = await fetch(
    `https://www.googleapis.com/youtube/v3/playlists?part=snippet&id=${encodeURIComponent(
      playlistId
    )}&key=${encodeURIComponent(apiKey)}`
  );
  const metaJson = await metaRes.json();
  if (metaJson.error) throw new Error(metaJson.error.message);
  if (metaJson.items?.[0]?.snippet) {
    playlistTitle = metaJson.items[0].snippet.title;
    channelTitle = metaJson.items[0].snippet.channelTitle;
  }

  do {
    const url =
      `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${encodeURIComponent(
        playlistId
      )}&key=${encodeURIComponent(apiKey)}` +
      (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");
    const res = await fetch(url);
    const json = await res.json();
    if (json.error) throw new Error(json.error.message);
    for (const item of json.items || []) {
      const title = item.snippet?.title?.trim();
      const id = item.snippet?.resourceId?.videoId;
      if (!id || !title || title === "Private video" || title === "Deleted video") {
        continue;
      }
      raw.push({
        id,
        title,
        durationSec: 0,
        durationMin: 0,
        thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
      });
    }
    pageToken = json.nextPageToken || "";
  } while (pageToken && raw.length < 1500);

  for (let i = 0; i < raw.length; i += 50) {
    const ids = raw
      .slice(i, i + 50)
      .map((v) => v.id)
      .join(",");
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(
        ids
      )}&key=${encodeURIComponent(apiKey)}`
    );
    const json = await res.json();
    if (json.error) throw new Error(json.error.message);
    const map = new Map(
      (json.items || []).map((d) => [
        d.id,
        parseDurationIso(d.contentDetails?.duration),
      ])
    );
    for (const v of raw.slice(i, i + 50)) {
      const sec = map.get(v.id) || 0;
      v.durationSec = sec;
      v.durationMin = Number((sec / 60).toFixed(2));
    }
  }

  return { playlistTitle, channelTitle, videos: raw };
}

async function fetchViaPublicPage(playlistId) {
  const headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
  };
  const pageRes = await fetch(
    `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`,
    { headers }
  );
  if (!pageRes.ok) {
    throw new Error(`YouTube returned HTTP ${pageRes.status}`);
  }
  const html = await pageRes.text();

  const initialData = extractJsonAfterMarker(html, "var ytInitialData =");
  if (!initialData) {
    throw new Error("Could not parse YouTube playlist data.");
  }

  const alerts = initialData.alerts || [];
  for (const a of alerts) {
    const msg = readText(a?.alertRenderer?.text);
    if (msg && /does not exist|private|unlisted/i.test(msg)) {
      throw new Error(msg);
    }
  }

  const apiKeyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
  const clientVerMatch = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/);
  const innertubeKey = apiKeyMatch?.[1] || "";
  const clientVersion = clientVerMatch?.[1] || "2.20250101.00.00";

  const playlistTitle =
    initialData.metadata?.playlistMetadataRenderer?.title ||
    readText(
      initialData.header?.pageHeaderRenderer?.pageTitle ||
        initialData.header?.playlistHeaderRenderer?.title
    ) ||
    "YouTube Playlist";

  const channelTitle =
    readText(
      initialData.sidebar?.playlistSidebarRenderer?.items?.[1]
        ?.playlistSidebarSecondaryInfoRenderer?.videoOwner?.videoOwnerRenderer
        ?.title
    ) ||
    readText(
      initialData.header?.playlistHeaderRenderer?.ownerText
    ) ||
    "YouTube";

  const videos = [];
  const seenIds = new Set();
  const seenTokens = new Set();
  const queue = [];

  walkAndCollect(initialData.contents, videos, queue, seenIds);

  if (!videos.length) {
    throw new Error(
      "No public videos found in this playlist. Make sure the playlist is public or unlisted and contains videos."
    );
  }

  let pagesFetched = 0;
  const MAX_PAGES = 12; // Up to ~1200 videos
  while (queue.length > 0 && innertubeKey && pagesFetched < MAX_PAGES) {
    const token = queue.shift();
    if (!token || seenTokens.has(token)) continue;
    seenTokens.add(token);
    pagesFetched++;

    const contRes = await fetch(
      `https://www.youtube.com/youtubei/v1/browse?key=${encodeURIComponent(
        innertubeKey
      )}`,
      {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          context: {
            client: {
              hl: "en",
              gl: "US",
              clientName: "WEB",
              clientVersion,
            },
          },
          continuation: token,
        }),
      }
    );
    if (!contRes.ok) break;
    const contJson = await contRes.json();
    walkAndCollect(
      contJson.onResponseReceivedActions || [],
      videos,
      queue,
      seenIds
    );
    walkAndCollect(
      contJson.onResponseReceivedCommands || [],
      videos,
      queue,
      seenIds
    );
  }

  return { playlistTitle, channelTitle, videos };
}

export async function fetchYouTubePlaylist(input, { apiKey = "" } = {}) {
  const parsed = parsePlaylistSource(input);
  if (!parsed.playlistId) {
    throw new Error(getPlaylistInputError(parsed));
  }
  const { playlistId, fromVideoLink } = parsed;

  const result = apiKey
    ? await fetchViaApiKey(playlistId, apiKey)
    : await fetchViaPublicPage(playlistId);

  if (!result.videos.length) {
    throw new Error("No videos returned from this playlist.");
  }

  const videos = result.videos.map((v, i) => ({
    index: i + 1,
    ...v,
  }));

  const totalDurationSec = videos.reduce((acc, v) => acc + v.durationSec, 0);

  return {
    playlistId,
    fromVideoLink,
    title: result.playlistTitle,
    channel: result.channelTitle,
    thumbnail: videos[0]?.thumbnail || "",
    videoCount: videos.length,
    totalDurationSec,
    updatedAt: new Date().toISOString(),
    videos,
  };
}
