import { fetchYouTubePlaylist } from "../scripts/youtube-playlist-core.mjs";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const listParam = req.query?.list || req.query?.url || "";
  if (!listParam) {
    return res.status(400).json({ error: "Missing playlist URL or ID." });
  }

  try {
    const apiKey = process.env.YT_API_KEY || "";
    const data = await fetchYouTubePlaylist(String(listParam), { apiKey });
    // Cache briefly on Vercel Edge CDN so repeated adds of the same playlist are instant
    res.setHeader(
      "Cache-Control",
      "s-maxage=3600, stale-while-revalidate=86400"
    );
    return res.status(200).json(data);
  } catch (err) {
    const message = err?.message || "Failed to fetch playlist from YouTube.";
    const status = /invalid/i.test(message) ? 400 : 502;
    return res.status(status).json({ error: message });
  }
}
