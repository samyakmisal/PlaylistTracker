import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchYouTubePlaylist } from "./youtube-playlist-core.mjs";

const PLAYLIST_ID =
  process.env.PLAYLIST_ID || "PLfqMhTWNBTe137I_EPQd34TsgV6IO55pt";
const YT_API_KEY = process.env.YT_API_KEY || "";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, "../src/data/playlist.json");

async function main() {
  console.log(
    `Fetching playlist ${PLAYLIST_ID} via ${
      YT_API_KEY ? "YouTube Data API v3" : "public playlist page"
    }...`
  );
  const payload = await fetchYouTubePlaylist(PLAYLIST_ID, {
    apiKey: YT_API_KEY,
  });

  const missingDurations = payload.videos.filter((v) => !v.durationSec).length;
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(
    `Saved ${payload.videoCount} videos (${(
      payload.totalDurationSec / 3600
    ).toFixed(1)} hours, ${missingDurations} missing duration) to ${OUT_PATH}`
  );
}

main().catch((err) => {
  console.error("Failed to fetch playlist:", err.message);
  process.exit(1);
});
