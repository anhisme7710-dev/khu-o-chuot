(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-dam"] = root.KOC.GameModules["co-dam"] || {};
    root.KOC.GameModules["co-dam"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const uiStates = typeof WeakMap === "function" ? new WeakMap() : null;
  function getUiState(container) {
    const def = { selected: null, flipped: false, replayIndex: null, lastKey: null };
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
        const isDark = (r + c) % 2 === 1;
        svg.appendChild(svgEl("rect", {
          x: pt.x - cellSize / 2,
          y: pt.y - cellSize / 2,
          width: cellSize,
          height: cellSize,
          fill: isDark ? "#4E3724" : "#D6BD96"
        }));
      }
    }
  }

  function renderPiece(piece, x, y, cellSize, ctx) {
    const { svgEl } = ctx;
    const isRed = piece === "r" || piece === "R";
    const king = piece === "R" || piece === "B";
    const r = cellSize * 0.39;
    const g = svgEl("g");
    g.appendChild(svgEl("circle", { cx: x, cy: y + 2, r, fill: "rgba(0,0,0,0.35)" }));
    g.appendChild(svgEl("circle", {
      cx: x, cy: y, r,
      fill: isRed ? "#C84B31" : "#251F1B",
      stroke: isRed ? "#F3C39E" : "#9A8772",
      "stroke-width": 2.4
    }));
    g.appendChild(svgEl("circle", {
      cx: x, cy: y, r: r * 0.72,
      fill: "none",
      stroke: isRed ? "#E88B6E" : "#5F5246",
      "stroke-width": 1.2
    }));
    if (king) {
      const crown = svgEl("text", {
        x, y: y + cellSize * 0.14,
        "text-anchor": "middle",
        fill: "#F5C542",
        "font-size": Math.round(cellSize * 0.4),
        "font-weight": "700",
        "pointer-events": "none"
      });
      crown.textContent = "♛";
      g.appendChild(crown);
    }
    return g;
  }

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    const BoardUI = typeof globalThis !== "undefined" && globalThis.KOC && globalThis.KOC.BoardUI;
    if (!BoardUI || typeof BoardUI.renderBoardShell !== "function") {
      container.textContent = "Đang tải bàn cờ Đam...";
      return;
    }

    const options = opts || {};
    const ui = getUiState(container);
    const isSpectator = Boolean(options.isSpectator);
    const legalActions = Array.isArray(options.legalActions) ? options.legalActions : [];
    const onAction = typeof options.onAction === "function" ? options.onAction : null;
    const gameOver = Boolean(viewState.winnerId !== null || viewState.isDraw);
    const moveHistory = Array.isArray(options.moveHistory) ? options.moveHistory : [];

    const bKey = JSON.stringify(viewState.board) + ":" + (viewState.turn || "");
    if (ui.lastKey !== bKey) { ui.selected = null; ui.lastKey = bKey; }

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
    const mustCapture = legalActions.some((a) => Array.isArray(a.captures) && a.captures.length > 0);

    if (canInteract) {
      for (const a of legalActions) selectableSet.add(`${a.fromRow}:${a.fromCol}`);
      if (ui.selected) {
        for (const a of legalActions) {
          if (a.fromRow === ui.selected.row && a.fromCol === ui.selected.col) {
            legalTargets.push({ row: a.toRow, col: a.toCol, action: a });
          }
        }
      }
    }

    const rerender = () => render(container, viewState, options);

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
      onMove: (fromPos, toPos) => {
        if (!canInteract) return;
        const match = legalActions.find(
          (a) => a.fromRow === fromPos.row && a.fromCol === fromPos.col && a.toRow === toPos.row && a.toCol === toPos.col
        );
        if (match) {
          ui.selected = null;
          onAction(match);
        } else if (selectableSet.has(`${toPos.row}:${toPos.col}`)) {
          ui.selected = { row: toPos.row, col: toPos.col };
          rerender();
        }
      },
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
      statusBadge: mustCapture && !gameOver ? "Bắt buộc ăn quân!" : null
    });
  }

  return { render };
});
