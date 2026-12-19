(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["tic-tac-toe"] = root.KOC.GameModules["tic-tac-toe"] || {};
    root.KOC.GameModules["tic-tac-toe"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const STYLE_ID = "koc-ttt-styles";

  function ensureStyles() {
    if (typeof document === "undefined") return;
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .ttt-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 14px;
        width: 100%;
        color: #F3E9DC;
      }
      .ttt-board {
        display: grid;
        grid-template-columns: repeat(3, minmax(76px, 110px));
        grid-template-rows: repeat(3, minmax(76px, 110px));
        gap: 10px;
        padding: 12px;
        background: #1E1A17;
        border: 2px solid #3A312A;
        border-radius: 18px;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
        max-width: 100%;
        box-sizing: border-box;
      }
      .ttt-cell {
        position: relative;
        min-width: 44px;
        min-height: 44px;
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #2A241F;
        border: 2px solid #3E352D;
        border-radius: 14px;
        padding: 0;
        cursor: pointer;
        color: #F3E9DC;
        transition: transform 140ms ease, background 140ms ease, border-color 140ms ease;
        -webkit-tap-highlight-color: transparent;
      }
      .ttt-cell:hover:not(:disabled) {
        background: #352D26;
        border-color: #E8743B;
        transform: translateY(-1px);
      }
      .ttt-cell:active:not(:disabled) {
        transform: scale(0.96);
      }
      .ttt-cell:focus-visible {
        outline: 2px solid #F5C542;
        outline-offset: 2px;
      }
      .ttt-cell:disabled {
        cursor: default;
      }
      .ttt-cell--last {
        border-color: #F5C542;
        box-shadow: inset 0 0 0 1px rgba(245, 197, 66, 0.45);
      }
      .ttt-cell--win {
        background: rgba(245, 197, 66, 0.18);
        border-color: #F5C542;
        box-shadow: 0 0 16px rgba(245, 197, 66, 0.3);
      }
      .ttt-mark {
        width: 62%;
        height: 62%;
        display: block;
      }
      .ttt-mark--x {
        color: #E8743B;
      }
      .ttt-mark--o {
        color: #5FAF7A;
      }
      .ttt-ghost {
        width: 44%;
        height: 44%;
        opacity: 0;
        transition: opacity 140ms ease;
        pointer-events: none;
      }
      .ttt-cell:hover:not(:disabled) .ttt-ghost {
        opacity: 0.25;
      }
      .ttt-meta {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        justify-content: center;
        font-size: 0.9rem;
        color: #D7C8B6;
      }
      .ttt-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        border-radius: 999px;
        background: #2A241F;
        border: 1px solid #3E352D;
      }
      .ttt-pill--active {
        border-color: #F5C542;
        color: #F3E9DC;
      }
      .ttt-dot {
        width: 10px;
        height: 10px;
        border-radius: 999px;
      }
      .ttt-dot--x { background: #E8743B; }
      .ttt-dot--o { background: #5FAF7A; }
      @media (max-width: 420px) {
        .ttt-board {
          grid-template-columns: repeat(3, minmax(72px, 92px));
          grid-template-rows: repeat(3, minmax(72px, 92px));
          gap: 8px;
          padding: 10px;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .ttt-cell,
        .ttt-ghost {
          transition: none;
        }
        .ttt-cell:hover:not(:disabled),
        .ttt-cell:active:not(:disabled) {
          transform: none;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function svgX(cls) {
    return (
      `<svg class="${cls}" viewBox="0 0 64 64" fill="none" aria-hidden="true">` +
      `<path d="M16 16L48 48M48 16L16 48" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>` +
      `</svg>`
    );
  }

  function svgO(cls) {
    return (
      `<svg class="${cls}" viewBox="0 0 64 64" fill="none" aria-hidden="true">` +
      `<circle cx="32" cy="32" r="18" stroke="currentColor" stroke-width="9"/>` +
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

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    ensureStyles();

    const options = opts || {};
    const isSpectator = Boolean(options.isSpectator);
    const legalActions = Array.isArray(options.legalActions) ? options.legalActions : [];
    const onAction = typeof options.onAction === "function" ? options.onAction : null;
    const gameOver = Boolean(viewState.winnerId !== null || viewState.isDraw);

    const legalMap = new Map();
    for (let i = 0; i < legalActions.length; i++) {
      const a = legalActions[i];
      if (a && a.type === "place") {
        legalMap.set(`${a.row}:${a.col}`, a);
      }
    }

    const winSet = new Set();
    if (Array.isArray(viewState.winLine)) {
      for (let i = 0; i < viewState.winLine.length; i++) {
        winSet.add(`${viewState.winLine[i][0]}:${viewState.winLine[i][1]}`);
      }
    }

    const lastKey = viewState.lastMove
      ? `${viewState.lastMove.row}:${viewState.lastMove.col}`
      : null;

    const currentPlayer = (viewState.players || []).find(
      (p) => p.id === viewState.currentPlayerId
    );
    const currentSymbol = currentPlayer ? currentPlayer.symbol : "X";

    const cellsHtml = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const key = `${r}:${c}`;
        const val = viewState.board[r][c];
        const action = legalMap.get(key);
        const canClick = !isSpectator && !gameOver && Boolean(action) && Boolean(onAction);
        const classes = ["ttt-cell"];
        if (lastKey === key) classes.push("ttt-cell--last");
        if (winSet.has(key)) classes.push("ttt-cell--win");

        let inner = "";
        let label = `Hàng ${r + 1}, cột ${c + 1}`;
        if (val === "X") {
          inner = svgX("ttt-mark ttt-mark--x");
          label += " - quân X";
        } else if (val === "O") {
          inner = svgO("ttt-mark ttt-mark--o");
          label += " - quân O";
        } else if (canClick) {
          inner = currentSymbol === "X"
            ? svgX("ttt-ghost ttt-mark--x")
            : svgO("ttt-ghost ttt-mark--o");
          label += " - trống, nhấn để đặt quân";
        } else {
          label += " - trống";
        }

        cellsHtml.push(
          `<button type="button" class="${classes.join(" ")}" data-row="${r}" data-col="${c}"` +
            ` aria-label="${label}" ${canClick ? "" : "disabled"}>${inner}</button>`
        );
      }
    }

    const legendHtml = (viewState.players || [])
      .map((p) => {
        const active = !gameOver && p.id === viewState.currentPlayerId;
        const dotCls = p.symbol === "X" ? "ttt-dot--x" : "ttt-dot--o";
        return `<span class="ttt-pill${active ? " ttt-pill--active" : ""}">` +
          `<span class="ttt-dot ${dotCls}"></span>` +
          `<strong>${escapeHtml(p.symbol)}</strong> ${escapeHtml(p.name)}` +
          `</span>`;
      })
      .join("");

    container.innerHTML =
      `<div class="ttt-wrap">` +
      `<div class="ttt-meta">${legendHtml}</div>` +
      `<div class="ttt-board" role="grid" aria-label="Bàn cờ Tic-Tac-Toe 3×3">${cellsHtml.join("")}</div>` +
      `</div>`;

    if (onAction && !isSpectator && !gameOver) {
      const buttons = container.querySelectorAll(".ttt-cell[data-row]");
      for (let i = 0; i < buttons.length; i++) {
        const btn = buttons[i];
        if (btn.disabled) continue;
        btn.addEventListener("click", () => {
          const r = Number(btn.getAttribute("data-row"));
          const c = Number(btn.getAttribute("data-col"));
          const action = legalMap.get(`${r}:${c}`);
          if (action) onAction(action);
        });
      }
    }
  }

  return { render };
});
