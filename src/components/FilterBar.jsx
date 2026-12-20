import { Search } from "lucide-react";

export default function FilterBar({
  query,
  onQueryChange,
  filter,
  onFilterChange,
  shownCount,
  totalCount,
  updatedAt,
}) {
  const updatedLabel = updatedAt
    ? new Date(updatedAt).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

  return (
    <>
      <div className="filter-bar">
        <div className="search-wrap">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            className="input"
            aria-label="Search videos or notes"
            placeholder="Search lectures, topics, or notes…"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </div>
        <select
          className="select"
          aria-label="Filter videos"
          value={filter}
          onChange={(e) => onFilterChange(e.target.value)}
        >
          <option value="all">All videos</option>
          <option value="todo">Pending</option>
          <option value="done">Completed</option>
          <option value="notes">With notes</option>
        </select>
      </div>
      <div className="filter-meta">
        <span>
          Showing {shownCount} of {totalCount} videos
        </span>
        {updatedLabel && <span>Playlist synced {updatedLabel}</span>}
      </div>
    </>
  );
}
