(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-lat"] = root.KOC.GameModules["co-lat"] || {};
    root.KOC.GameModules["co-lat"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const uiStateMap = new WeakMap();

  function getUIState(container) {
    let st = uiStateMap.get(container);
    if (!st) {
      st = { flipped: false };
      uiStateMap.set(container, st);
    }
    return st;
  }

  function svgEl(tag, attrs) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) {
      const keys = Object.keys(attrs);
      for (let i = 0; i < keys.length; i += 1) {
        el.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    return el;
  }

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    const BoardUI = globalThis.KOC && globalThis.KOC.BoardUI;
    const options = opts || {};
    const legalActions = Array.isArray(options.legalActions) ? options.legalActions : [];
    const isSpectator = Boolean(options.isSpectator);
    const onAction = typeof options.onAction === "function" ? options.onAction : null;
    const st = getUIState(container);

    const placeActions = !isSpectator ? legalActions.filter((a) => a && a.type === "place") : [];
    const passAction = !isSpectator ? legalActions.find((a) => a && a.type === "pass") : null;
    const counts = viewState.counts || { B: 0, W: 0 };
    const board = viewState.board || [];
    const flippedSet = new Set(
      (viewState.lastFlipped || []).map((pos) => pos[0] + "," + pos[1])
    );

    const statusBadge = "Đen " + counts.B + " – " + counts.W + " Trắng";

    const extraButtons = [];
    if (passAction && onAction) {
      const passBtn = document.createElement("button");
      passBtn.type = "button";
      passBtn.className = "koc-board-btn";
      passBtn.style.minHeight = "44px";
      passBtn.textContent = "Bỏ lượt (không có nước)";
      passBtn.addEventListener("click", function () {
        onAction(passAction);
      });
      extraButtons.push(passBtn);
    }

    if (BoardUI && typeof BoardUI.renderBoardShell === "function") {
      BoardUI.renderBoardShell(container, {
        rows: 8,
        cols: 8,
        mode: "cells",
        cellSize: 48,
        padding: 18,
        flipped: st.flipped,
        onToggleFlip: function () {
          st.flipped = !st.flipped;
          render(container, viewState, opts);
        },
        viewState,
        lastMove: viewState.lastMove
          ? { row: viewState.lastMove.row, col: viewState.lastMove.col }
          : null,
        legalTargets: placeActions.map((a) => ({ row: a.row, col: a.col, action: a })),
        getPieceAt: function (r, c) {
          const val = board[r] && board[r][c];
          return val ? { color: val, flipped: flippedSet.has(r + "," + c) } : null;
        },
        canSelect: function () {
          return false;
        },
        onSelect: function (r, c) {
          if (!onAction) return;
          const act = placeActions.find((a) => a.row === r && a.col === c);
          if (act) onAction(act);
        },
        renderBackground: function (svg, ctx) {
          const cs = ctx.cellSize;
          const pad = ctx.padding;
          svg.appendChild(svgEl("rect", {
            x: pad - 4,
            y: pad - 4,
            width: 8 * cs + 8,
            height: 8 * cs + 8,
            rx: 8,
            fill: "#1E3A2A",
            stroke: "#120F0D",
            "stroke-width": 3
          }));
          for (let r = 0; r < 8; r += 1) {
            for (let c = 0; c < 8; c += 1) {
              const alt = (r + c) % 2 === 0;
              svg.appendChild(svgEl("rect", {
                x: pad + c * cs,
                y: pad + r * cs,
                width: cs,
                height: cs,
                fill: alt ? "#2D5A3F" : "#264C35",
                stroke: "#162C1E",
                "stroke-width": 1
              }));
            }
          }
        },
        renderPiece: function (piece, x, y, cellSize) {
          const g = svgEl("g");
          const rad = cellSize * 0.39;
          g.appendChild(svgEl("circle", { cx: x, cy: y + 2, r: rad, fill: "#120F0D", opacity: "0.6" }));
          g.appendChild(svgEl("circle", {
            cx: x,
            cy: y,
            r: rad,
            fill: piece.color === "B" ? "#1E1A17" : "#F3E9DC",
            stroke: piece.flipped ? "#F5C542" : "#120F0D",
            "stroke-width": piece.flipped ? 3 : 2
          }));
          g.appendChild(svgEl("circle", {
            cx: x - rad * 0.22,
            cy: y - rad * 0.22,
            r: rad * 0.25,
            fill: piece.color === "B" ? "#433931" : "#FFFFFF",
            opacity: "0.45"
          }));
          return g;
        },
        players: viewState.players || [],
        currentPlayerId:
          viewState.players && viewState.players[viewState.currentPlayerIndex]
            ? viewState.players[viewState.currentPlayerIndex].id
            : null,
        viewerId: options.playerId || viewState.viewerId,
        isSpectator,
        isFinished: viewState.status === "finished",
        clocks: options.clocks || null,
        clockPreset: options.clockPreset || "unlimited",
        pendingDraw: options.pendingDraw || null,
        pendingUndo: options.pendingUndo || null,
        onResign: options.onResign,
        onOfferDraw: options.onOfferDraw,
        onRespondDraw: options.onRespondDraw,
        onOfferUndo: options.onOfferUndo,
        onRespondUndo: options.onRespondUndo,
        moveHistory: options.moveHistory || [],
        replayIndex: options.replayIndex,
        onReplayChange: options.onReplayChange,
        statusBadge,
        extraToolbarButtons: extraButtons
      });
      return;
    }

    container.textContent = statusBadge;
  }

  return { render };
});
