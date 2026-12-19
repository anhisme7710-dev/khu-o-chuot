(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-vua"] = root.KOC.GameModules["co-vua"] || {};
    root.KOC.GameModules["co-vua"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const GLYPHS = {
    K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙",
    k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟"
  };

  const uiStates = typeof WeakMap === "function" ? new WeakMap() : null;
  function getUiState(container) {
    const def = { selected: null, flipped: false, showEval: false, hintMove: null, hintLoading: false, pendingPromo: null, replayIndex: null, lastKey: null };
    if (!uiStates) return def;
    let s = uiStates.get(container);
    if (!s) { s = def; uiStates.set(container, s); }
    return s;
  }

  function renderBackground(svg, ctx) {
    const { svgEl, toCoord, cellSize, vbW, vbH } = ctx;
    svg.appendChild(svgEl("rect", { x: 2, y: 2, width: vbW - 4, height: vbH - 4, rx: 12, fill: "#3B281B", stroke: "#6B4E34", "stroke-width": 2 }));
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const pt = toCoord(r, c);
        const isLight = (r + c) % 2 === 0;
        svg.appendChild(svgEl("rect", {
          x: pt.x - cellSize / 2,
          y: pt.y - cellSize / 2,
          width: cellSize,
          height: cellSize,
          fill: isLight ? "#D8BC92" : "#7B5636"
        }));
      }
    }
  }

  function renderPiece(piece, x, y, cellSize, ctx) {
    const { svgEl } = ctx;
    const isWhite = piece === piece.toUpperCase();
    const g = svgEl("g", { class: "cv-piece" });
    g.appendChild(svgEl("circle", {
      cx: x, cy: y + 1, r: cellSize * 0.4,
      fill: isWhite ? "#F7EFE1" : "#241E1A",
      stroke: isWhite ? "#7C5A3C" : "#9E8970",
      "stroke-width": 1.8
    }));
    const t = svgEl("text", {
      x, y: y + cellSize * 0.19,
      "text-anchor": "middle",
      fill: isWhite ? "#1E1A17" : "#F5E9D6",
      "font-size": Math.round(cellSize * 0.56),
      "font-weight": "700",
      "pointer-events": "none"
    });
    t.textContent = GLYPHS[piece] || piece;
    g.appendChild(t);
    return g;
  }

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    const BoardUI = typeof globalThis !== "undefined" && globalThis.KOC && globalThis.KOC.BoardUI;
    if (!BoardUI || typeof BoardUI.renderBoardShell !== "function") {
      container.textContent = "Đang tải bàn cờ Vua...";
      return;
    }

    const rules = typeof globalThis !== "undefined" && globalThis.KOC.GameModules && globalThis.KOC.GameModules["co-vua"] && globalThis.KOC.GameModules["co-vua"].rules;
    const bot = typeof globalThis !== "undefined" && globalThis.KOC.GameModules && globalThis.KOC.GameModules["co-vua"] && globalThis.KOC.GameModules["co-vua"].bot;

    const options = opts || {};
    const ui = getUiState(container);
    const isSpectator = Boolean(options.isSpectator);
    const legalActions = Array.isArray(options.legalActions) ? options.legalActions : [];
    const onAction = typeof options.onAction === "function" ? options.onAction : null;
    const gameOver = Boolean(viewState.winnerId !== null || viewState.isDraw);
    const moveHistory = Array.isArray(options.moveHistory) ? options.moveHistory : [];

    const bKey = JSON.stringify(viewState.board) + ":" + (viewState.turn || "");
    if (ui.lastKey !== bKey) {
      ui.selected = null;
      ui.hintMove = null;
      ui.pendingPromo = null;
      ui.lastKey = bKey;
    }

    const isReplaying = typeof ui.replayIndex === "number" && ui.replayIndex >= -1 && ui.replayIndex < moveHistory.length - 1;
    let displayState = viewState;
    if (isReplaying) {
      if (ui.replayIndex === -1 && options.initialView) displayState = options.initialView;
      else if (ui.replayIndex >= 0 && moveHistory[ui.replayIndex] && moveHistory[ui.replayIndex].viewState) {
        displayState = moveHistory[ui.replayIndex].viewState;
      }
    }

    const board = displayState.board;
    const canInteract = !isSpectator && !gameOver && !isReplaying && legalActions.length > 0 && Boolean(onAction);

    const selectableSet = new Set();
    const legalTargets = [];
    if (canInteract) {
      for (const a of legalActions) selectableSet.add(`${a.fromRow}:${a.fromCol}`);
      if (ui.selected) {
        const seen = new Set();
        for (const a of legalActions) {
          if (a.fromRow === ui.selected.row && a.fromCol === ui.selected.col) {
            const k = `${a.toRow}:${a.toCol}`;
            if (!seen.has(k)) {
              seen.add(k);
              legalTargets.push({ row: a.toRow, col: a.toCol, action: a });
            }
          }
        }
      }
    }

    const rerender = () => render(container, viewState, options);

    const extraButtons = [];
    const evalBtn = document.createElement("button");
    evalBtn.type = "button";
    evalBtn.className = "sb-btn";
    evalBtn.textContent = ui.showEval ? "Ẩn đánh giá" : "Thanh đánh giá";
    evalBtn.addEventListener("click", () => { ui.showEval = !ui.showEval; rerender(); });
    extraButtons.push(evalBtn);

    if (rules && typeof rules.exportPGN === "function") {
      const pgnBtn = document.createElement("button");
      pgnBtn.type = "button";
      pgnBtn.className = "sb-btn";
      pgnBtn.textContent = "↓ PGN";
      pgnBtn.addEventListener("click", () => {
        const text = rules.exportPGN(viewState);
        const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "co-vua.pgn";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
      extraButtons.push(pgnBtn);
    }

    if (canInteract && globalThis.KOC && globalThis.KOC.BoardBotWorker) {
      const hintBtn = document.createElement("button");
      hintBtn.type = "button";
      hintBtn.className = "sb-btn";
      hintBtn.disabled = ui.hintLoading;
      hintBtn.textContent = ui.hintLoading ? "Đang gợi ý..." : "💡 Gợi ý";
      hintBtn.addEventListener("click", () => {
        if (ui.hintLoading) return;
        ui.hintLoading = true;
        rerender();
        globalThis.KOC.BoardBotWorker.requestMove({
          slug: "co-vua",
          state: viewState,
          playerId: options.playerId || viewState.currentPlayerId,
          level: "medium",
          timeLimitMs: 500
        })
          .then((res) => { ui.hintLoading = false; if (res && res.action) ui.hintMove = res.action; rerender(); })
          .catch(() => { ui.hintLoading = false; rerender(); });
      });
      extraButtons.push(hintBtn);
    }

    const tryMove = (fromPos, toPos) => {
      if (!canInteract) return;
      const matches = legalActions.filter(
        (a) => a.fromRow === fromPos.row && a.fromCol === fromPos.col && a.toRow === toPos.row && a.toCol === toPos.col
      );
      if (matches.length === 0) {
        if (selectableSet.has(`${toPos.row}:${toPos.col}`)) {
          ui.selected = { row: toPos.row, col: toPos.col };
          rerender();
        }
        return;
      }
      if (matches.length > 1 && matches[0].promotion) {
        ui.pendingPromo = { fromPos, toPos, matches };
        rerender();
        return;
      }
      ui.selected = null;
      ui.hintMove = null;
      onAction(matches[0]);
    };

    BoardUI.renderBoardShell(container, {
      rows: 8,
      cols: 8,
      mode: "cells",
      cellSize: 56,
      padding: 20,
      flipped: ui.flipped,
      onToggleFlip: () => { ui.flipped = !ui.flipped; rerender(); },
      viewState: displayState,
      lastMove: displayState.lastMove || null,
      hintMove: !isReplaying ? ui.hintMove : null,
      selectedPos: !isReplaying ? ui.selected : null,
      legalTargets,
      getPieceAt: (r, c) => (board[r] ? board[r][c] : null),
      canSelect: (r, c) => selectableSet.has(`${r}:${c}`),
      onSelect: (r, c) => {
        if (!canInteract) return;
        if (ui.selected && ui.selected.row === r && ui.selected.col === c) ui.selected = null;
        else if (selectableSet.has(`${r}:${c}`)) ui.selected = { row: r, col: c };
        else ui.selected = null;
        rerender();
      },
      onMove: tryMove,
      renderBackground,
      renderPiece,
      clocks: options.clocks,
      clockPreset: options.clockPreset || (viewState.config && viewState.config.clockPreset),
      players: options.players || viewState.players,
      currentPlayerId: viewState.currentPlayerId,
      viewerId: options.playerId || viewState.viewerId || null,
      isSpectator,
      isFinished: gameOver,
      canUndo: moveHistory.length > 0 && !gameOver,
      pendingDraw: options.pendingDraw || null,
      pendingUndo: options.pendingUndo || null,
      onResign: options.onResign,
      onOfferDraw: options.onOfferDraw,
      onRespondDraw: options.onRespondDraw,
      onOfferUndo: options.onOfferUndo,
      onRespondUndo: options.onRespondUndo,
      moveHistory,
      replayIndex: ui.replayIndex,
      onReplayChange: (idx) => { ui.replayIndex = idx; ui.selected = null; rerender(); },
      statusBadge: displayState.inCheck && !gameOver ? "Chiếu vua!" : null,
      extraToolbarButtons: extraButtons
    });

    if (ui.showEval && bot && typeof bot.evaluate === "function" && viewState.players && viewState.players[0]) {
      const scoreCp = bot.evaluate(displayState, viewState.players[0].id);
      const pct = Math.max(5, Math.min(95, 50 + Math.round(scoreCp / 25)));
      const bar = document.createElement("div");
      bar.style.cssText = "width:100%;max-width:488px;margin:8px auto 0;height:14px;border-radius:999px;background:#1E1A17;border:1px solid #4A3F35;overflow:hidden;position:relative;";
      const fill = document.createElement("div");
      fill.style.cssText = `width:${pct}%;height:100%;background:#F3E9DC;transition:width 180ms ease;`;
      bar.appendChild(fill);
      container.prepend(bar);
    }

    if (ui.pendingPromo) {
      const modal = document.createElement("div");
      modal.style.cssText = "display:flex;gap:8px;align-items:center;justify-content:center;padding:10px;margin-top:8px;background:#2A241F;border:1px solid #F5C542;border-radius:12px;flex-wrap:wrap;";
      const label = document.createElement("span");
      label.textContent = "Chọn quân phong cấp:";
      label.style.color = "#F3E9DC";
      modal.appendChild(label);
      const side = viewState.turn === "b" ? "b" : "w";
      for (const p of ["Q", "R", "B", "N"]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sb-btn";
        btn.textContent = `${GLYPHS[side === "w" ? p : p.toLowerCase()]} ${p}`;
        btn.addEventListener("click", () => {
          const match = ui.pendingPromo.matches.find((m) => m.promotion === p);
          ui.pendingPromo = null;
          ui.selected = null;
          if (match) onAction(match);
        });
        modal.appendChild(btn);
      }
      container.prepend(modal);
    }
  }

  return { render };
});
