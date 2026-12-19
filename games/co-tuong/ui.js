(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-tuong"] = root.KOC.GameModules["co-tuong"] || {};
    root.KOC.GameModules["co-tuong"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const HAN_LABEL = {
    K: "帥", k: "將",
    A: "仕", a: "士",
    E: "相", e: "象",
    H: "馬", h: "馬",
    R: "車", r: "車",
    C: "炮", c: "砲",
    P: "兵", p: "卒"
  };

  const VIET_LABEL = {
    K: "TƯỚNG", k: "TƯỚNG",
    A: "SĨ", a: "SĨ",
    E: "TƯỢNG", e: "TƯỢNG",
    H: "MÃ", h: "MÃ",
    R: "XE", r: "XE",
    C: "PHÁO", c: "PHÁO",
    P: "TỐT", p: "TỐT"
  };

  // Per-container UI state (selection, script toggle, flip, hint, replay)
  const uiStates = typeof WeakMap === "function" ? new WeakMap() : null;

  function getUiState(container) {
    if (!uiStates) {
      return {
        selected: null,
        flipped: false,
        script: "han",
        hintMove: null,
        hintLoading: false,
        replayIndex: null,
        lastBoardKey: null
      };
    }
    let st = uiStates.get(container);
    if (!st) {
      st = {
        selected: null,
        flipped: false,
        script: "han",
        hintMove: null,
        hintLoading: false,
        replayIndex: null,
        lastBoardKey: null
      };
      uiStates.set(container, st);
    }
    return st;
  }

  function renderBackground(svg, ctx) {
    const { svgEl, toCoord, cellSize, vbW, vbH } = ctx;

    // Warm weathered Saigon wood table backdrop
    const defs = svgEl("defs");
    const grad = svgEl("linearGradient", { id: "ct-wood-grad", x1: "0%", y1: "0%", x2: "100%", y2: "100%" });
    grad.appendChild(svgEl("stop", { offset: "0%", "stop-color": "#4A3423" }));
    grad.appendChild(svgEl("stop", { offset: "50%", "stop-color": "#3C291B" }));
    grad.appendChild(svgEl("stop", { offset: "100%", "stop-color": "#2E1E14" }));
    defs.appendChild(grad);
    svg.appendChild(defs);

    svg.appendChild(
      svgEl("rect", {
        x: 2, y: 2, width: vbW - 4, height: vbH - 4, rx: 14,
        fill: "url(#ct-wood-grad)",
        stroke: "#6B4E34",
        "stroke-width": 2.5
      })
    );

    const tl = toCoord(0, 0);
    const br = toCoord(9, 8);
    const minX = Math.min(tl.x, br.x);
    const maxX = Math.max(tl.x, br.x);
    const minY = Math.min(tl.y, br.y);
    const maxY = Math.max(tl.y, br.y);

    // Inner parchment-warm playing surface
    svg.appendChild(
      svgEl("rect", {
        x: minX - 10, y: minY - 10,
        width: maxX - minX + 20, height: maxY - minY + 20,
        rx: 6,
        fill: "#D8BC92",
        stroke: "#4E341E",
        "stroke-width": 2
      })
    );

    // Horizontal lines (rows 0..9)
    for (let r = 0; r < 10; r++) {
      const a = toCoord(r, 0);
      const b = toCoord(r, 8);
      svg.appendChild(
        svgEl("line", {
          x1: a.x, y1: a.y, x2: b.x, y2: b.y,
          stroke: "#3E2A1A", "stroke-width": r === 0 || r === 9 ? 2 : 1.25
        })
      );
    }

    // Vertical lines (outer files continuous; inner files split at river)
    for (let c = 0; c < 9; c++) {
      if (c === 0 || c === 8) {
        const a = toCoord(0, c);
        const b = toCoord(9, c);
        svg.appendChild(
          svgEl("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: "#3E2A1A", "stroke-width": 2 })
        );
      } else {
        const t1 = toCoord(0, c);
        const t2 = toCoord(4, c);
        const b1 = toCoord(5, c);
        const b2 = toCoord(9, c);
        svg.appendChild(
          svgEl("line", { x1: t1.x, y1: t1.y, x2: t2.x, y2: t2.y, stroke: "#3E2A1A", "stroke-width": 1.25 })
        );
        svg.appendChild(
          svgEl("line", { x1: b1.x, y1: b1.y, x2: b2.x, y2: b2.y, stroke: "#3E2A1A", "stroke-width": 1.25 })
        );
      }
    }

    // Palace diagonals
    const palacePairs = [
      [[0, 3], [2, 5]],
      [[0, 5], [2, 3]],
      [[7, 3], [9, 5]],
      [[7, 5], [9, 3]]
    ];
    for (let i = 0; i < palacePairs.length; i++) {
      const a = toCoord(palacePairs[i][0][0], palacePairs[i][0][1]);
      const b = toCoord(palacePairs[i][1][0], palacePairs[i][1][1]);
      svg.appendChild(
        svgEl("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: "#3E2A1A", "stroke-width": 1.25 })
      );
    }

    // River calligraphy
    const riverMidL = toCoord(4.5, 2);
    const riverMidR = toCoord(4.5, 6);
    const labelL = svgEl("text", {
      x: riverMidL.x, y: riverMidL.y + 6,
      "text-anchor": "middle",
      fill: "#5A3D26",
      "font-size": Math.round(cellSize * 0.42),
      "font-weight": "700",
      "letter-spacing": "2",
      "pointer-events": "none"
    });
    labelL.textContent = "楚 河";
    svg.appendChild(labelL);

    const labelR = svgEl("text", {
      x: riverMidR.x, y: riverMidR.y + 6,
      "text-anchor": "middle",
      fill: "#5A3D26",
      "font-size": Math.round(cellSize * 0.42),
      "font-weight": "700",
      "letter-spacing": "2",
      "pointer-events": "none"
    });
    labelR.textContent = "漢 界";
    svg.appendChild(labelR);
  }

  function renderPieceFactory(script) {
    return function renderPiece(piece, x, y, cellSize, ctx) {
      const { svgEl } = ctx;
      const isRed = piece === piece.toUpperCase();
      const radius = cellSize * 0.43;
      const g = svgEl("g", { class: "ct-piece" });

      // Soft carved shadow
      g.appendChild(
        svgEl("circle", {
          cx: x + 1, cy: y + 2.5, r: radius,
          fill: "rgba(20, 12, 6, 0.42)"
        })
      );

      // Wooden disc
      g.appendChild(
        svgEl("circle", {
          cx: x, cy: y, r: radius,
          fill: isRed ? "#F7E9D2" : "#2D2520",
          stroke: isRed ? "#A63A24" : "#8A7662",
          "stroke-width": 2.2
        })
      );

      // Inner engraved ring
      g.appendChild(
        svgEl("circle", {
          cx: x, cy: y, r: radius * 0.82,
          fill: "none",
          stroke: isRed ? "#C84B31" : "#6F6254",
          "stroke-width": 1.1
        })
      );

      const textVal = script === "vi" ? VIET_LABEL[piece] : HAN_LABEL[piece];
      const fontSize = script === "vi"
        ? (textVal && textVal.length >= 5 ? cellSize * 0.165 : cellSize * 0.21)
        : cellSize * 0.44;
      const t = svgEl("text", {
        x, y: y + fontSize * 0.34,
        "text-anchor": "middle",
        fill: isRed ? "#B62B1D" : "#F3E9DC",
        "font-size": fontSize.toFixed(1),
        "font-weight": "800",
        "font-family": script === "vi" ? "system-ui, sans-serif" : "'Noto Serif SC', 'PMingLiU', serif",
        "pointer-events": "none"
      });
      t.textContent = textVal || piece;
      g.appendChild(t);
      return g;
    };
  }

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    const BoardUI =
      typeof globalThis !== "undefined" && globalThis.KOC && globalThis.KOC.BoardUI
        ? globalThis.KOC.BoardUI
        : null;
    if (!BoardUI || typeof BoardUI.renderBoardShell !== "function") {
      container.textContent = "Đang tải bàn cờ Cờ Tướng...";
      return;
    }

    const options = opts || {};
    const ui = getUiState(container);
    const isSpectator = Boolean(options.isSpectator);
    const legalActions = Array.isArray(options.legalActions) ? options.legalActions : [];
    const onAction = typeof options.onAction === "function" ? options.onAction : null;
    const gameOver = Boolean(viewState.winnerId !== null || viewState.isDraw);
    const moveHistory = Array.isArray(options.moveHistory) ? options.moveHistory : [];

    // Clear stale selection/hint whenever board changes
    const bKey = JSON.stringify(viewState.board) + ":" + (viewState.turn || "");
    if (ui.lastBoardKey !== bKey) {
      ui.selected = null;
      ui.hintMove = null;
      ui.lastBoardKey = bKey;
    }

    const isReplaying =
      typeof ui.replayIndex === "number" &&
      ui.replayIndex >= -1 &&
      ui.replayIndex < moveHistory.length - 1;

    let displayState = viewState;
    if (isReplaying) {
      if (ui.replayIndex === -1 && options.initialView) {
        displayState = options.initialView;
      } else if (ui.replayIndex >= 0 && moveHistory[ui.replayIndex] && moveHistory[ui.replayIndex].viewState) {
        displayState = moveHistory[ui.replayIndex].viewState;
      }
    }

    const board = displayState.board;
    const canInteract = !isSpectator && !gameOver && !isReplaying && legalActions.length > 0 && Boolean(onAction);

    // Build lookup of legal targets from selected piece
    const legalTargets = [];
    if (canInteract && ui.selected) {
      for (let i = 0; i < legalActions.length; i++) {
        const a = legalActions[i];
        if (a && a.fromRow === ui.selected.row && a.fromCol === ui.selected.col) {
          legalTargets.push({ row: a.toRow, col: a.toCol, action: a });
        }
      }
    }

    const selectableSet = new Set();
    if (canInteract) {
      for (let i = 0; i < legalActions.length; i++) {
        const a = legalActions[i];
        if (a) selectableSet.add(`${a.fromRow}:${a.fromCol}`);
      }
    }

    const rerender = () => render(container, viewState, options);

    const extraButtons = [];
    const scriptBtn = document.createElement("button");
    scriptBtn.type = "button";
    scriptBtn.className = "sb-btn";
    scriptBtn.textContent = ui.script === "han" ? "字 Hán / Việt" : "Việt / Hán";
    scriptBtn.addEventListener("click", () => {
      ui.script = ui.script === "han" ? "vi" : "han";
      rerender();
    });
    extraButtons.push(scriptBtn);

    if (canInteract && typeof globalThis !== "undefined" && globalThis.KOC && globalThis.KOC.BoardBotWorker) {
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
          slug: "co-tuong",
          state: viewState,
          playerId: options.playerId || viewState.currentPlayerId,
          level: "medium",
          timeLimitMs: 500
        })
          .then((res) => {
            ui.hintLoading = false;
            if (res && res.action) {
              ui.hintMove = res.action;
            }
            rerender();
          })
          .catch(() => {
            ui.hintLoading = false;
            rerender();
          });
      });
      extraButtons.push(hintBtn);
    }

    BoardUI.renderBoardShell(container, {
      rows: 10,
      cols: 9,
      mode: "intersections",
      cellSize: 52,
      padding: 36,
      flipped: ui.flipped,
      onToggleFlip: () => {
        ui.flipped = !ui.flipped;
        rerender();
      },
      viewState: displayState,
      lastMove: displayState.lastMove || null,
      hintMove: !isReplaying ? ui.hintMove : null,
      selectedPos: !isReplaying ? ui.selected : null,
      legalTargets,
      getPieceAt: (r, c) => (board[r] ? board[r][c] : null),
      canSelect: (r, c) => selectableSet.has(`${r}:${c}`),
      onSelect: (r, c) => {
        if (!canInteract) return;
        if (ui.selected && ui.selected.row === r && ui.selected.col === c) {
          ui.selected = null;
        } else if (selectableSet.has(`${r}:${c}`)) {
          ui.selected = { row: r, col: c };
        } else {
          ui.selected = null;
        }
        rerender();
      },
      onMove: (fromPos, toPos) => {
        if (!canInteract) return;
        const match = legalActions.find(
          (a) =>
            a &&
            a.fromRow === fromPos.row &&
            a.fromCol === fromPos.col &&
            a.toRow === toPos.row &&
            a.toCol === toPos.col
        );
        if (match) {
          ui.selected = null;
          ui.hintMove = null;
          onAction(match);
        } else if (selectableSet.has(`${toPos.row}:${toPos.col}`)) {
          ui.selected = { row: toPos.row, col: toPos.col };
          rerender();
        }
      },
      renderBackground,
      renderPiece: renderPieceFactory(ui.script),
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
      onReplayChange: (idx) => {
        ui.replayIndex = idx;
        ui.selected = null;
        rerender();
      },
      statusBadge: displayState.inCheck && !gameOver ? "Chiếu tướng!" : null,
      extraToolbarButtons: extraButtons
    });
  }

  return { render };
});
