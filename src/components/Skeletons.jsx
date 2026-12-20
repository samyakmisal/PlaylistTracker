export function LibrarySkeleton() {
  return (
    <div className="skeleton-view" aria-busy="true" aria-label="Loading playlists">
      {/* Hero Skeleton */}
      <div className="skeleton-hero">
        <div className="skel skel-pill" style={{ width: 210, height: 24 }} />
        <div
          className="skel skel-line"
          style={{ width: "78%", height: 38, marginTop: 16 }}
        />
        <div
          className="skel skel-line"
          style={{ width: "58%", height: 18, marginTop: 12 }}
        />
        <div className="skel skel-widget" />
        <div className="skeleton-metrics">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton-metric">
              <div className="skel" style={{ width: 46, height: 26 }} />
              <div className="skel" style={{ width: 92, height: 12, marginTop: 6 }} />
            </div>
          ))}
        </div>
      </div>

      {/* Heatmap Skeleton */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div>
            <div className="skel" style={{ width: 170, height: 18 }} />
            <div className="skel" style={{ width: 230, height: 12, marginTop: 8 }} />
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {[0, 1, 2].map((i) => (
              <div key={i} className="skel skel-pill" style={{ width: 76, height: 30 }} />
            ))}
          </div>
        </div>
        <div className="skel" style={{ width: "100%", height: 112, marginTop: 16, borderRadius: 12 }} />
      </div>

      {/* Playlist Cards Skeleton */}
      <div className="playlist-grid" style={{ marginTop: 18 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="card playlist-card">
            <div className="skel" style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 0 }} />
            <div className="playlist-card-body">
              <div className="skel" style={{ width: "40%", height: 12 }} />
              <div className="skel" style={{ width: "86%", height: 18, marginTop: 10 }} />
              <div className="skel" style={{ width: "62%", height: 18, marginTop: 6 }} />
              <div className="skel skel-pill" style={{ width: "100%", height: 7, marginTop: 14 }} />
              <div style={{ display: "flex", gap: 8, marginTop: 18 }}>
                <div className="skel skel-pill" style={{ flex: 1, height: 34 }} />
                <div className="skel skel-pill" style={{ width: 36, height: 34 }} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChecklistSkeleton() {
  return (
    <div className="skeleton-view" aria-busy="true" aria-label="Loading checklist">
      <div className="card">
        <div className="dashboard-top">
          <div className="skel" style={{ width: 118, height: 118, borderRadius: "50%" }} />
          <div className="stats-grid">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="stat-tile">
                <div className="skel" style={{ width: "60%", height: 11 }} />
                <div className="skel" style={{ width: "80%", height: 20, marginTop: 8 }} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="video-item">
            <div className="video-row">
              <div className="skel" style={{ width: 20, height: 20, borderRadius: 5, marginTop: 6 }} />
              <div className="skel skel-thumb" />
              <div className="video-info">
                <div className="skel" style={{ width: "85%", height: 16 }} />
                <div className="skel" style={{ width: "55%", height: 16, marginTop: 7 }} />
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <div className="skel skel-pill" style={{ width: 92, height: 30 }} />
                  <div className="skel skel-pill" style={{ width: 82, height: 30 }} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
