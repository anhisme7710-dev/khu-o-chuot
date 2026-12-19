window.KOC = window.KOC || {};
window.KOC.Components = window.KOC.Components || {};

window.KOC.Components.FilterBar = function FilterBar({
  category = "all",
  playerBucket = "all",
  resultCount = 0,
  totalCount = 0,
  searchQuery = ""
} = {}) {
  const esc = window.KOC.escapeHtml;
  const catButtons = window.KOC.CATEGORIES.map((c) => `
    <button
      type="button"
      class="filter-chip"
      data-filter-category="${esc(c.id)}"
      aria-pressed="${category === c.id}"
    >${esc(c.label)}</button>
  `).join("");

  const playerButtons = window.KOC.PLAYER_BUCKETS.map((b) => `
    <button
      type="button"
      class="filter-chip player-chip"
      data-filter-players="${esc(b.id)}"
      aria-pressed="${playerBucket === b.id}"
    >${esc(b.label)}</button>
  `).join("");

  const hasFilter = category !== "all" || playerBucket !== "all" || Boolean(searchQuery);

  return `
    <div class="filter-bar" role="region" aria-label="Bộ lọc game">
      <div class="filter-row">
        <span class="filter-label">Thể loại</span>
        ${catButtons}
      </div>
      <div class="filter-row">
        <span class="filter-label">Số người</span>
        ${playerButtons}
      </div>
      <div class="filter-summary">
        <span id="filter-result-text">Hiển thị <strong>${resultCount}</strong> / ${totalCount} game${searchQuery ? ` cho “${esc(searchQuery)}”` : ""}</span>
        ${hasFilter ? '<button type="button" class="btn btn-ghost btn-sm" data-action="reset-filters">Xóa bộ lọc</button>' : ""}
      </div>
    </div>
  `;
};
