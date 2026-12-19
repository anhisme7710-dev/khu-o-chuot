window.KOC = window.KOC || {};
window.KOC.Components = window.KOC.Components || {};

window.KOC.Components.Header = function Header({ searchQuery = "", user = null, basePath = "" } = {}) {
  const { mascotMouse, stringLights, searchIcon, closeIcon } = window.KOC.Illustrations;
  const authLabel = user ? user.name : "Đăng nhập";
  const homeHref = basePath || "./";
  const lobbyHref = basePath ? `${basePath.replace(/\/?$/, "/")}sanh/` : "/sanh/";
  const gamesHref = `${homeHref === "/" ? "/" : homeHref.replace(/\/?$/, "/")}#danh-sach-game`;
  return `
    <header class="site-header">
      <div class="string-lights" aria-hidden="true">${stringLights()}</div>
      <div class="container header-inner">
        <a class="brand-logo" href="${homeHref}" aria-label="khu ổ chuột — về trang chủ">
          ${mascotMouse("brand-mascot")}
          <span class="brand-sign">
            <span class="brand-text">khu ổ chuột</span>
          </span>
        </a>

        <form class="header-search" id="header-search-form" role="search" aria-label="Tìm game">
          ${searchIcon()}
          <label for="header-search-input" class="sr-only">Tìm game theo tên hoặc mô tả</label>
          <input
            id="header-search-input"
            type="search"
            placeholder="Tìm game (Caro, Tiến Lên, Bầu Cua...)"
            value="${escapeAttr(searchQuery)}"
            autocomplete="off"
          />
          <button
            type="button"
            class="search-clear"
            id="search-clear-btn"
            aria-label="Xóa từ khóa tìm kiếm"
            ${searchQuery ? "" : "hidden"}
          >${closeIcon()}</button>
        </form>

        <nav class="header-actions" aria-label="Điều hướng chính">
          <a class="header-nav-link" href="${gamesHref}">Trò chơi</a>
          <a class="header-nav-link" href="${lobbyHref}">Sảnh phòng</a>
          <button type="button" class="btn btn-primary btn-sm" data-open-modal="login">
            ${escapeHtml(authLabel)}
          </button>
        </nav>
      </div>
    </header>
  `;
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(str) {
  return escapeHtml(str);
}

window.KOC.escapeHtml = escapeHtml;
