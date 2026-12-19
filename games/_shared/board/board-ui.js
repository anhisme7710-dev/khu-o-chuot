(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.KOC = root.KOC || {};
  root.KOC.BoardUI = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, text) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === "className") node.className = v;
        else if (k === "textContent") node.textContent = v;
        else node.setAttribute(k, v === true ? "" : String(v));
      }
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null) continue;
        node.setAttribute(k, String(v));
      }
    }
    return node;
  }

  function formatClock(ms) {
    if (ms === null || ms === undefined || !Number.isFinite(ms)) return "∞";
    const clamped = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  /**
   * Reusable SVG/HTML board component for grid/intersection board games.
   *
   * opts:
   *  - rows, cols, mode ("cells" | "intersections"), padding, cellSize
   *  - flipped (boolean), onToggleFlip()
   *  - viewState (current or replayed state)
   *  - lastMove ({ fromRow, fromCol, toRow, toCol } or { row, col })
   *  - hintMove ({ fromRow, fromCol, toRow, toCol })
   *  - selectedPos ({ row, col })
   *  - legalTargets (Array<{ row, col, action }>)
   *  - getPieceAt(row, col) -> piece | null
   *  - canSelect(row, col, piece) -> boolean
   *  - onSelect(row, col)
   *  - onMove(fromPos, toPos)
   *  - renderBackground(svg, ctx)
   *  - renderPiece(piece, x, y, cellSize, ctx) -> SVGElement
   *  - clocks, clockPreset, players, currentPlayerId, viewerId, isSpectator, isFinished
   *  - pendingDraw, pendingUndo
   *  - onResign, onOfferDraw, onRespondDraw, onOfferUndo, onRespondUndo
   *  - moveHistory, replayIndex, onReplayChange(index | null)
   *  - statusBadge (optional text e.g. "Chiếu tướng!")
   *  - extraToolbarButtons (optional Array<HTMLElement>)
   */
  function renderBoardShell(container, opts = {}) {
    if (!container) return;
    container.innerHTML = "";

    const rows = opts.rows || 10;
    const cols = opts.cols || 9;
    const mode = opts.mode === "cells" ? "cells" : "intersections";
    const cellSize = opts.cellSize || 52;
    const padding = opts.padding !== undefined ? opts.padding : 34;
    const flipped = Boolean(opts.flipped);

    const gridW = mode === "cells" ? cols * cellSize : (cols - 1) * cellSize;
    const gridH = mode === "cells" ? rows * cellSize : (rows - 1) * cellSize;
    const vbW = gridW + padding * 2;
    const vbH = gridH + padding * 2;

    function toCoord(row, col) {
      const dr = flipped ? rows - 1 - row : row;
      const dc = flipped ? cols - 1 - col : col;
      if (mode === "cells") {
        return {
          x: padding + dc * cellSize + cellSize / 2,
          y: padding + dr * cellSize + cellSize / 2
        };
      }
      return {
        x: padding + dc * cellSize,
        y: padding + dr * cellSize
      };
    }

    function fromClientPoint(svg, clientX, clientY) {
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const x = ((clientX - rect.left) / rect.width) * vbW;
      const y = ((clientY - rect.top) / rect.height) * vbH;
      let dr, dc;
      if (mode === "cells") {
        dc = Math.floor((x - padding) / cellSize);
        dr = Math.floor((y - padding) / cellSize);
      } else {
        dc = Math.round((x - padding) / cellSize);
        dr = Math.round((y - padding) / cellSize);
      }
      if (dr < 0 || dr >= rows || dc < 0 || dc >= cols) return null;
      return {
        row: flipped ? rows - 1 - dr : dr,
        col: flipped ? cols - 1 - dc : dc
      };
    }

    const ctx = {
      rows,
      cols,
      mode,
      cellSize,
      padding,
      flipped,
      vbW,
      vbH,
      gridW,
      gridH,
      toCoord,
      svgEl
    };

    const shell = el("div", { className: "sb-shell" });

    // --- Chess clocks strip (if clockPreset !== "unlimited" and clocks provided) ---
    if (
      opts.clockPreset &&
      opts.clockPreset !== "unlimited" &&
      opts.clocks &&
      Array.isArray(opts.players) &&
      opts.players.length > 0
    ) {
      const clocksRow = el("div", { className: "sb-clocks" });
      for (const p of opts.players) {
        const ms = opts.clocks[p.id];
        const isActive = !opts.isFinished && opts.currentPlayerId === p.id;
        const isLow = typeof ms === "number" && ms > 0 && ms <= 30000;
        const card = el("div", {
          className: `sb-clock-card${isActive ? " is-active" : ""}${isLow ? " is-low" : ""}`,
          "data-clock-player": p.id
        });
        card.appendChild(el("span", { className: "sb-clock-name" }, p.name || p.id));
        card.appendChild(el("span", { className: "sb-clock-time" }, formatClock(ms)));
        clocksRow.appendChild(card);
      }
      shell.appendChild(clocksRow);
    }

    // --- Pending draw / undo offer banners ---
    const viewerId = opts.viewerId || null;
    if (opts.pendingDraw && !opts.isFinished) {
      const banner = el("div", { className: "sb-banner" });
      if (opts.pendingDraw.by === viewerId) {
        banner.appendChild(el("span", null, "Đã gửi lời mời hòa. Đang chờ đối thủ trả lời..."));
      } else if (!opts.isSpectator && viewerId) {
        banner.appendChild(el("span", null, `${opts.pendingDraw.byName || "Đối thủ"} mời hòa.`));
        const actions = el("div", { className: "sb-banner-actions" });
        const acc = el("button", { type: "button", className: "sb-btn sb-btn--primary" }, "Đồng ý hòa");
        acc.addEventListener("click", () => opts.onRespondDraw && opts.onRespondDraw("accept"));
        const dec = el("button", { type: "button", className: "sb-btn" }, "Từ chối");
        dec.addEventListener("click", () => opts.onRespondDraw && opts.onRespondDraw("decline"));
        actions.append(acc, dec);
        banner.appendChild(actions);
      }
      shell.appendChild(banner);
    }

    if (opts.pendingUndo && !opts.isFinished) {
      const banner = el("div", { className: "sb-banner" });
      if (opts.pendingUndo.by === viewerId) {
        banner.appendChild(el("span", null, "Đã xin đi lại. Đang chờ đối thủ đồng ý..."));
      } else if (!opts.isSpectator && viewerId) {
        banner.appendChild(el("span", null, `${opts.pendingUndo.byName || "Đối thủ"} xin đi lại.`));
        const actions = el("div", { className: "sb-banner-actions" });
        const acc = el("button", { type: "button", className: "sb-btn sb-btn--accent" }, "Cho đi lại");
        acc.addEventListener("click", () => opts.onRespondUndo && opts.onRespondUndo("accept"));
        const dec = el("button", { type: "button", className: "sb-btn" }, "Từ chối");
        dec.addEventListener("click", () => opts.onRespondUndo && opts.onRespondUndo("decline"));
        actions.append(acc, dec);
        banner.appendChild(actions);
      }
      shell.appendChild(banner);
    }

    // --- Toolbar ---
    const toolbar = el("div", { className: "sb-toolbar" });
    const leftGroup = el("div", { className: "sb-toolbar-group" });
    const rightGroup = el("div", { className: "sb-toolbar-group" });

    if (opts.statusBadge) {
      leftGroup.appendChild(el("span", { className: "sb-check-badge" }, opts.statusBadge));
    }

    const flipBtn = el("button", { type: "button", className: "sb-btn" }, flipped ? "↕ Đã lật" : "↕ Lật bàn");
    flipBtn.addEventListener("click", () => opts.onToggleFlip && opts.onToggleFlip());
    leftGroup.appendChild(flipBtn);

    if (Array.isArray(opts.extraToolbarButtons)) {
      for (const btn of opts.extraToolbarButtons) leftGroup.appendChild(btn);
    }

    if (!opts.isSpectator && !opts.isFinished) {
      if (opts.onOfferUndo) {
        const undoBtn = el("button", { type: "button", className: "sb-btn" }, "↩ Xin đi lại");
        undoBtn.disabled = !opts.canUndo || Boolean(opts.pendingUndo);
        undoBtn.addEventListener("click", () => opts.onOfferUndo());
        rightGroup.appendChild(undoBtn);
      }
      if (opts.onOfferDraw) {
        const drawBtn = el("button", { type: "button", className: "sb-btn" }, "🤝 Cầu hòa");
        drawBtn.disabled = Boolean(opts.pendingDraw);
        drawBtn.addEventListener("click", () => opts.onOfferDraw());
        rightGroup.appendChild(drawBtn);
      }
      if (opts.onResign) {
        const resignBtn = el("button", { type: "button", className: "sb-btn sb-btn--danger" }, "🏳 Xin thua");
        resignBtn.addEventListener("click", () => opts.onResign());
        rightGroup.appendChild(resignBtn);
      }
    }

    toolbar.append(leftGroup, rightGroup);
    shell.appendChild(toolbar);

    // --- Replay active banner ---
    const isReplaying =
      typeof opts.replayIndex === "number" &&
      Array.isArray(opts.moveHistory) &&
      opts.replayIndex >= -1 &&
      opts.replayIndex < opts.moveHistory.length - 1;

    if (isReplaying) {
      const repBanner = el("div", { className: "sb-banner" });
      repBanner.appendChild(
        el(
          "span",
          null,
          `Đang xem lại nước ${opts.replayIndex + 1}/${opts.moveHistory.length}`
        )
      );
      const backBtn = el("button", { type: "button", className: "sb-btn sb-btn--accent" }, "Trở về ván");
      backBtn.addEventListener("click", () => opts.onReplayChange && opts.onReplayChange(null));
      repBanner.appendChild(backBtn);
      shell.appendChild(repBanner);
    }

    // --- SVG Board ---
    const boardWrap = el("div", { className: "sb-board-wrap" });
    const svg = svgEl("svg", {
      class: "sb-board-svg",
      viewBox: `0 0 ${vbW} ${vbH}`,
      role: "img",
      "aria-label": opts.ariaLabel || "Bàn cờ"
    });

    if (typeof opts.renderBackground === "function") {
      opts.renderBackground(svg, ctx);
    } else {
      svg.appendChild(
        svgEl("rect", { x: 0, y: 0, width: vbW, height: vbH, rx: 12, fill: "#3B2D20" })
      );
      for (let r = 0; r < rows; r += 1) {
        const p1 = toCoord(r, 0);
        const p2 = toCoord(r, cols - 1);
        svg.appendChild(
          svgEl("line", { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, stroke: "#1E1610", "stroke-width": 1.6 })
        );
      }
      for (let c = 0; c < cols; c += 1) {
        const p1 = toCoord(0, c);
        const p2 = toCoord(rows - 1, c);
        svg.appendChild(
          svgEl("line", { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, stroke: "#1E1610", "stroke-width": 1.6 })
        );
      }
    }

    // Last move highlight
    if (opts.lastMove) {
      const lm = opts.lastMove;
      if (typeof lm.fromRow === "number" && typeof lm.fromCol === "number") {
        const fp = toCoord(lm.fromRow, lm.fromCol);
        svg.appendChild(
          svgEl("circle", {
            cx: fp.x,
            cy: fp.y,
            r: cellSize * 0.22,
            fill: "rgba(245, 197, 66, 0.35)",
            stroke: "#F5C542",
            "stroke-width": 2
          })
        );
      }
      if (typeof lm.toRow === "number" && typeof lm.toCol === "number") {
        const tp = toCoord(lm.toRow, lm.toCol);
        svg.appendChild(
          svgEl("circle", {
            cx: tp.x,
            cy: tp.y,
            r: cellSize * 0.45,
            fill: "rgba(245, 197, 66, 0.22)",
            stroke: "#F5C542",
            "stroke-width": 2.5
          })
        );
      }
    }

    // Hint move highlight
    if (opts.hintMove && typeof opts.hintMove.fromRow === "number") {
      const hf = toCoord(opts.hintMove.fromRow, opts.hintMove.fromCol);
      const ht = toCoord(opts.hintMove.toRow, opts.hintMove.toCol);
      svg.appendChild(
        svgEl("line", {
          x1: hf.x,
          y1: hf.y,
          x2: ht.x,
          y2: ht.y,
          stroke: "#5FAF7A",
          "stroke-width": 5,
          "stroke-linecap": "round",
          "stroke-dasharray": "6 6",
          opacity: 0.9
        })
      );
      svg.appendChild(
        svgEl("circle", {
          cx: ht.x,
          cy: ht.y,
          r: cellSize * 0.42,
          fill: "none",
          stroke: "#5FAF7A",
          "stroke-width": 3
        })
      );
    }

    // Pieces layer
    const piecesLayer = svgEl("g", { class: "sb-pieces" });
    const getPieceAt = typeof opts.getPieceAt === "function" ? opts.getPieceAt : () => null;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const piece = getPieceAt(r, c);
        if (!piece) continue;
        const pos = toCoord(r, c);
        const isSelected =
          opts.selectedPos && opts.selectedPos.row === r && opts.selectedPos.col === c;
        if (isSelected) {
          piecesLayer.appendChild(
            svgEl("circle", {
              cx: pos.x,
              cy: pos.y,
              r: cellSize * 0.46,
              fill: "rgba(95, 175, 122, 0.3)",
              stroke: "#5FAF7A",
              "stroke-width": 3
            })
          );
        }
        if (typeof opts.renderPiece === "function") {
          const g = opts.renderPiece(piece, pos.x, pos.y, cellSize, ctx);
          if (g) piecesLayer.appendChild(g);
        }
      }
    }
    svg.appendChild(piecesLayer);

    // Legal targets layer (drawn above pieces so capture rings are crisp)
    const targetsLayer = svgEl("g", { class: "sb-targets" });
    const legalTargets = Array.isArray(opts.legalTargets) ? opts.legalTargets : [];
    for (const t of legalTargets) {
      const tp = toCoord(t.row, t.col);
      const occupied = Boolean(getPieceAt(t.row, t.col));
      targetsLayer.appendChild(
        svgEl("circle", {
          cx: tp.x,
          cy: tp.y,
          r: occupied ? cellSize * 0.44 : cellSize * 0.17,
          fill: occupied ? "rgba(214, 78, 78, 0.18)" : "rgba(95, 175, 122, 0.85)",
          stroke: occupied ? "#E8743B" : "#120F0D",
          "stroke-width": occupied ? 3 : 2
        })
      );
    }
    svg.appendChild(targetsLayer);

    // Pointer tap + drag-and-drop handling
    let dragFrom = null;
    let dragMoved = false;
    let startClient = null;

    svg.addEventListener("pointerdown", (ev) => {
      if (isReplaying || opts.isSpectator || opts.isFinished) return;
      const cell = fromClientPoint(svg, ev.clientX, ev.clientY);
      if (!cell) return;
      const piece = getPieceAt(cell.row, cell.col);
      if (piece && typeof opts.canSelect === "function" && opts.canSelect(cell.row, cell.col, piece)) {
        dragFrom = cell;
        dragMoved = false;
        startClient = { x: ev.clientX, y: ev.clientY };
      } else {
        dragFrom = null;
        startClient = null;
      }
    });

    svg.addEventListener("pointermove", (ev) => {
      if (!dragFrom || !startClient) return;
      const dx = ev.clientX - startClient.x;
      const dy = ev.clientY - startClient.y;
      if (Math.hypot(dx, dy) > 8) dragMoved = true;
    });

    svg.addEventListener("pointerup", (ev) => {
      if (isReplaying || opts.isSpectator || opts.isFinished) return;
      const cell = fromClientPoint(svg, ev.clientX, ev.clientY);
      if (dragFrom && dragMoved && cell && (cell.row !== dragFrom.row || cell.col !== dragFrom.col)) {
        if (typeof opts.onMove === "function") opts.onMove(dragFrom, cell);
      } else if (cell && typeof opts.onSelect === "function") {
        opts.onSelect(cell.row, cell.col);
      }
      dragFrom = null;
      dragMoved = false;
      startClient = null;
    });

    svg.addEventListener("pointercancel", () => {
      dragFrom = null;
      dragMoved = false;
      startClient = null;
    });

    boardWrap.appendChild(svg);
    shell.appendChild(boardWrap);

    // --- Replay Controls & Move History ---
    const history = Array.isArray(opts.moveHistory) ? opts.moveHistory : [];
    if (history.length > 0 && typeof opts.onReplayChange === "function") {
      const currentIdx =
        typeof opts.replayIndex === "number" ? opts.replayIndex : history.length - 1;

      const replayBar = el("div", { className: "sb-replay-bar" });
      const firstBtn = el("button", { type: "button", className: "sb-btn", "aria-label": "Về đầu ván" }, "|<");
      const prevBtn = el("button", { type: "button", className: "sb-btn", "aria-label": "Nước trước" }, "<");
      const nextBtn = el("button", { type: "button", className: "sb-btn", "aria-label": "Nước sau" }, ">");
      const lastBtn = el("button", { type: "button", className: "sb-btn", "aria-label": "Nước cuối" }, ">|");

      firstBtn.disabled = currentIdx <= -1;
      prevBtn.disabled = currentIdx <= -1;
      nextBtn.disabled = currentIdx >= history.length - 1;
      lastBtn.disabled = currentIdx >= history.length - 1;

      firstBtn.addEventListener("click", () => opts.onReplayChange(-1));
      prevBtn.addEventListener("click", () => opts.onReplayChange(Math.max(-1, currentIdx - 1)));
      nextBtn.addEventListener("click", () => {
        const next = Math.min(history.length - 1, currentIdx + 1);
        opts.onReplayChange(next >= history.length - 1 ? null : next);
      });
      lastBtn.addEventListener("click", () => opts.onReplayChange(null));

      const label = el(
        "span",
        { className: "sb-replay-label" },
        `${currentIdx + 1}/${history.length}`
      );
      replayBar.append(firstBtn, prevBtn, label, nextBtn, lastBtn);
      shell.appendChild(replayBar);

      const histPanel = el("div", { className: "sb-history-panel" });
      histPanel.appendChild(
        el("div", { className: "sb-history-head" }, `Biên bản (${history.length} nước)`)
      );
      const list = el("div", { className: "sb-history-list" });
      history.forEach((entry, idx) => {
        const chip = el(
          "button",
          {
            type: "button",
            className: `sb-move-chip${idx === currentIdx ? " is-active" : ""}`
          },
          `${idx + 1}. ${entry.notation || "..."}`
        );
        chip.addEventListener("click", () =>
          opts.onReplayChange(idx >= history.length - 1 ? null : idx)
        );
        list.appendChild(chip);
      });
      histPanel.appendChild(list);
      shell.appendChild(histPanel);
    }

    container.appendChild(shell);
    return { svg, shell };
  }

  return {
    renderBoardShell,
    formatClock,
    svgEl
  };
});
