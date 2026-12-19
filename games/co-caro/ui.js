(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-caro"] = root.KOC.GameModules["co-caro"] || {};
    root.KOC.GameModules["co-caro"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const STYLE_ID = "koc-caro-styles";
  const MIN_CELL = 24;
  const MAX_CELL = 44;
  const DEFAULT_CELL = 30;
  const STEP_CELL = 4;

  // Preserve viewport scroll & zoom level across re-renders per container
  const viewStates = typeof WeakMap === "function" ? new WeakMap() : null;

  function getSavedView(container) {
    if (!viewStates) return { cellSize: DEFAULT_CELL, scrollLeft: null, scrollTop: null, initialized: false };
    let v = viewStates.get(container);
    if (!v) {
      v = { cellSize: DEFAULT_CELL, scrollLeft: null, scrollTop: null, initialized: false };
      viewStates.set(container, v);
    }
    return v;
  }

  function ensureStyles() {
    if (typeof document === "undefined") return;
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .caro-wrap {
        display: flex;
        flex-direction: column;
        gap: 10px;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        color: #F3E9DC;
        box-sizing: border-box;
      }
      .caro-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        width: 100%;
      }
      .caro-legend {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        font-size: 0.85rem;
        color: #D7C8B6;
      }
      .caro-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        border-radius: 999px;
        background: #2A241F;
        border: 1px solid #3E352D;
      }
      .caro-pill--active {
        border-color: #F5C542;
        color: #F3E9DC;
      }
      .caro-dot {
        width: 9px;
        height: 9px;
        border-radius: 999px;
      }
      .caro-dot--x { background: #E8743B; }
      .caro-dot--o { background: #5FAF7A; }
      .caro-controls {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .caro-btn {
        min-width: 44px;
        min-height: 44px;
        padding: 0 12px;
        border-radius: 10px;
        background: #2A241F;
        border: 1px solid #4A3F35;
        color: #F3E9DC;
        font-size: 0.9rem;
        font-weight: 600;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background 140ms ease, border-color 140ms ease;
        -webkit-tap-highlight-color: transparent;
      }
      .caro-btn:hover {
        background: #352D26;
        border-color: #E8743B;
      }
      .caro-btn:focus-visible {
        outline: 2px solid #F5C542;
        outline-offset: 2px;
      }
      .caro-viewport {
        width: 100%;
        max-width: 100%;
        height: min(68vh, 520px);
        overflow: auto;
        background: #1E1A17;
        border: 2px solid #3A312A;
        border-radius: 14px;
        box-shadow: inset 0 2px 12px rgba(0, 0, 0, 0.45);
        -webkit-overflow-scrolling: touch;
        overscroll-behavior: contain;
        box-sizing: border-box;
      }
      .caro-grid {
        display: grid;
        grid-template-columns: repeat(30, var(--caro-cell, 30px));
        grid-template-rows: repeat(30, var(--caro-cell, 30px));
        width: max-content;
        height: max-content;
        padding: 8px;
        gap: 0;
        background: #241F1B;
        box-sizing: border-box;
      }
      .caro-cell {
        position: relative;
        width: var(--caro-cell, 30px);
        height: var(--caro-cell, 30px);
        padding: 0;
        margin: 0;
        background: #2A241F;
        border: 1px solid #3C332B;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
        transition: background 100ms ease;
      }
      .caro-cell:hover:not(:disabled) {
        background: #383028;
      }
      .caro-cell:focus-visible {
        outline: 2px solid #F5C542;
        outline-offset: -2px;
        z-index: 2;
      }
      .caro-cell:disabled {
        cursor: default;
      }
      .caro-cell--center::before {
        content: "";
        position: absolute;
        width: 5px;
        height: 5px;
        border-radius: 999px;
        background: #5E5044;
        pointer-events: none;
      }
      .caro-cell--last {
        background: rgba(245, 197, 66, 0.16);
        box-shadow: inset 0 0 0 2px #F5C542;
        z-index: 1;
      }
      .caro-cell--win {
        background: rgba(245, 197, 66, 0.28);
        box-shadow: inset 0 0 0 2px #F5C542;
        z-index: 2;
      }
      .caro-mark {
        width: 78%;
        height: 78%;
        display: block;
        pointer-events: none;
      }
      .caro-mark--x { color: #E8743B; }
      .caro-mark--o { color: #5FAF7A; }
      .caro-hint {
        font-size: 0.78rem;
        color: #B9AA98;
      }
      @media (prefers-reduced-motion: reduce) {
        .caro-btn,
        .caro-cell {
          transition: none;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function svgX() {
    return (
      `<svg class="caro-mark caro-mark--x" viewBox="0 0 32 32" fill="none" aria-hidden="true">` +
      `<path d="M7 7L25 25M25 7L7 25" stroke="currentColor" stroke-width="4.2" stroke-linecap="round"/>` +
      `</svg>`
    );
  }

  function svgO() {
    return (
      `<svg class="caro-mark caro-mark--o" viewBox="0 0 32 32" fill="none" aria-hidden="true">` +
      `<circle cx="16" cy="16" r="9.5" stroke="currentColor" stroke-width="4"/>` +
      `</svg>`
    );
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function scrollToCell(viewport, gridEl, row, col, cellSize) {
    if (!viewport || !gridEl) return;
    const targetX = 8 + col * cellSize + cellSize / 2 - viewport.clientWidth / 2;
    const targetY = 8 + row * cellSize + cellSize / 2 - viewport.clientHeight / 2;
    viewport.scrollLeft = Math.max(0, targetX);
    viewport.scrollTop = Math.max(0, targetY);
  }

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    ensureStyles();

    const saved = getSavedView(container);
    const existingVp = container.querySelector(".caro-viewport");
    if (existingVp) {
      saved.scrollLeft = existingVp.scrollLeft;
      saved.scrollTop = existingVp.scrollTop;
    }

    const options = opts || {};
    const isSpectator = Boolean(options.isSpectator);
    const legalActions = Array.isArray(options.legalActions) ? options.legalActions : [];
    const onAction = typeof options.onAction === "function" ? options.onAction : null;
    const gameOver = Boolean(viewState.winnerId !== null || viewState.isDraw);
    const size = viewState.size || 30;
    const canInteract = !isSpectator && !gameOver && legalActions.length > 0 && Boolean(onAction);

    const winSet = new Set();
    if (Array.isArray(viewState.winLine)) {
      for (let i = 0; i < viewState.winLine.length; i++) {
        winSet.add(`${viewState.winLine[i][0]}:${viewState.winLine[i][1]}`);
      }
    }

    const lastKey = viewState.lastMove
      ? `${viewState.lastMove.row}:${viewState.lastMove.col}`
      : null;

    const cellsHtml = new Array(size * size);
    let idx = 0;
    for (let r = 0; r < size; r++) {
      const row = viewState.board[r];
      for (let c = 0; c < size; c++) {
        const val = row[c];
        const key = `${r}:${c}`;
        const classes = ["caro-cell"];
        if (val === null && (r === 14 || r === 15) && (c === 14 || c === 15)) {
          classes.push("caro-cell--center");
        }
        if (lastKey === key) classes.push("caro-cell--last");
        if (winSet.has(key)) classes.push("caro-cell--win");

        const playableCell = canInteract && val === null;
        let inner = "";
        if (val === "X") inner = svgX();
        else if (val === "O") inner = svgO();

        cellsHtml[idx++] =
          `<button type="button" class="${classes.join(" ")}" data-row="${r}" data-col="${c}"` +
          ` aria-label="Hàng ${r + 1}, cột ${c + 1}${val ? " - " + val : ""}"` +
          `${playableCell ? "" : " disabled"}>${inner}</button>`;
      }
    }

    const legendHtml = (viewState.players || [])
      .map((p) => {
        const active = !gameOver && p.id === viewState.currentPlayerId;
        const dotCls = p.symbol === "X" ? "caro-dot--x" : "caro-dot--o";
        return `<span class="caro-pill${active ? " caro-pill--active" : ""}">` +
          `<span class="caro-dot ${dotCls}"></span>` +
          `<strong>${escapeHtml(p.symbol)}</strong> ${escapeHtml(p.name)}` +
          `</span>`;
      })
      .join("");

    const blockRule =
      viewState.config && viewState.config.blockTwoEnds === false
        ? "Tự do (5 quân thắng)"
        : "Chặn 2 đầu (VN)";

    container.innerHTML =
      `<div class="caro-wrap">` +
      `<div class="caro-toolbar">` +
      `<div class="caro-legend">${legendHtml}<span class="caro-hint">${escapeHtml(blockRule)}</span></div>` +
      `<div class="caro-controls" role="group" aria-label="Điều khiển bàn cờ">` +
      `<button type="button" class="caro-btn" data-caro-zoom="out" aria-label="Thu nhỏ">−</button>` +
      `<button type="button" class="caro-btn" data-caro-zoom="center" aria-label="Về giữa bàn">Giữa bàn</button>` +
      `<button type="button" class="caro-btn" data-caro-zoom="in" aria-label="Phóng to">+</button>` +
      `</div>` +
      `</div>` +
      `<div class="caro-viewport" role="region" aria-label="Bàn cờ Ca-rô 30×30">` +
      `<div class="caro-grid" style="--caro-cell:${saved.cellSize}px" role="grid">${cellsHtml.join("")}</div>` +
      `</div>` +
      `</div>`;

    const viewport = container.querySelector(".caro-viewport");
    const grid = container.querySelector(".caro-grid");

    if (viewport && grid) {
      if (!saved.initialized || saved.scrollLeft === null || saved.scrollTop === null) {
        const focusR = viewState.lastMove ? viewState.lastMove.row : 14.5;
        const focusC = viewState.lastMove ? viewState.lastMove.col : 14.5;
        scrollToCell(viewport, grid, focusR, focusC, saved.cellSize);
        saved.scrollLeft = viewport.scrollLeft;
        saved.scrollTop = viewport.scrollTop;
        saved.initialized = true;
      } else {
        viewport.scrollLeft = saved.scrollLeft;
        viewport.scrollTop = saved.scrollTop;
      }

      viewport.addEventListener("scroll", () => {
        saved.scrollLeft = viewport.scrollLeft;
        saved.scrollTop = viewport.scrollTop;
      }, { passive: true });
    }

    const zoomBtns = container.querySelectorAll("[data-caro-zoom]");
    for (let i = 0; i < zoomBtns.length; i++) {
      zoomBtns[i].addEventListener("click", () => {
        if (!viewport || !grid) return;
        const act = zoomBtns[i].getAttribute("data-caro-zoom");
        if (act === "center") {
          const r = viewState.lastMove ? viewState.lastMove.row : 14.5;
          const c = viewState.lastMove ? viewState.lastMove.col : 14.5;
          scrollToCell(viewport, grid, r, c, saved.cellSize);
          saved.scrollLeft = viewport.scrollLeft;
          saved.scrollTop = viewport.scrollTop;
          return;
        }
        const prevSize = saved.cellSize;
        const nextSize =
          act === "in"
            ? Math.min(MAX_CELL, prevSize + STEP_CELL)
            : Math.max(MIN_CELL, prevSize - STEP_CELL);
        if (nextSize === prevSize) return;

        const centerCol = (viewport.scrollLeft + viewport.clientWidth / 2 - 8) / prevSize;
        const centerRow = (viewport.scrollTop + viewport.clientHeight / 2 - 8) / prevSize;
        saved.cellSize = nextSize;
        grid.style.setProperty("--caro-cell", `${nextSize}px`);
        viewport.scrollLeft = Math.max(0, 8 + centerCol * nextSize - viewport.clientWidth / 2);
        viewport.scrollTop = Math.max(0, 8 + centerRow * nextSize - viewport.clientHeight / 2);
        saved.scrollLeft = viewport.scrollLeft;
        saved.scrollTop = viewport.scrollTop;
      });
    }

    if (canInteract && grid) {
      grid.addEventListener("click", (evt) => {
        const btn = evt.target && evt.target.closest ? evt.target.closest(".caro-cell[data-row]") : null;
        if (!btn || btn.disabled) return;
        const row = Number(btn.getAttribute("data-row"));
        const col = Number(btn.getAttribute("data-col"));
        if (viewState.board[row] && viewState.board[row][col] === null) {
          onAction({ type: "place", playerId: options.playerId || viewState.currentPlayerId, row, col });
        }
      });
    }
  }

  return { render };
});
