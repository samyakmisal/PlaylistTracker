import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fetchYouTubePlaylist } from "./scripts/youtube-playlist-core.mjs";

function localPlaylistApiPlugin() {
  const middleware = async (req, res, next) => {
    if (!req.url?.startsWith("/api/playlist")) return next();
    if (req.method !== "GET") {
      res.statusCode = 405;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "Method not allowed" }));
      return;
    }

    try {
      const url = new URL(req.url, "http://localhost");
      const listParam =
        url.searchParams.get("list") || url.searchParams.get("url") || "";
      if (!listParam) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "Missing playlist URL or ID." }));
        return;
      }

      const data = await fetchYouTubePlaylist(listParam, {
        apiKey: process.env.YT_API_KEY || "",
      });
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(data));
    } catch (err) {
      const message = err?.message || "Failed to fetch playlist.";
      res.statusCode = /invalid/i.test(message) ? 400 : 502;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: message }));
    }
  };

  return {
    name: "local-playlist-api",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  plugins: [react(), localPlaylistApiPlugin()],
  server: {
    port: 5173,
    open: true,
  },
});
