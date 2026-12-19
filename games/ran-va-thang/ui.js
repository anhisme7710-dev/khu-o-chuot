(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["ran-va-thang"] = root.KOC.GameModules["ran-va-thang"] || {};
    root.KOC.GameModules["ran-va-thang"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const STYLE_ID = "koc-snl-inline-style";

  const PIP_MAP = {
    1: [[50, 50]],
    2: [[28, 28], [72, 72]],
    3: [[28, 28], [50, 50], [72, 72]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
    6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]]
  };

  function ensureStyles() {
    if (typeof document === "undefined") return;
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".snl-wrap{width:100%;max-width:520px;margin:0 auto;display:flex;flex-direction:column;gap:12px;color:#F3E9DC;font-family:var(--font-body,'Be Vietnam Pro',system-ui,sans-serif);}",
      ".snl-board-box{position:relative;width:100%;aspect-ratio:1/1;background:#2A241F;border:3px solid #120F0D;border-radius:14px;box-shadow:0 5px 0 #120F0D;overflow:hidden;touch-action:manipulation;}",
      ".snl-board-svg{display:block;width:100%;height:100%;}",
      ".snl-controls{display:flex;flex-wrap:wrap;align-items:center;gap:10px;background:#2A241F;border:2px solid #120F0D;border-radius:12px;padding:10px 12px;box-shadow:0 3px 0 #120F0D;}",
      ".snl-dice-box{width:52px;height:52px;min-width:52px;background:#F3E9DC;border:3px solid #120F0D;border-radius:10px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 0 #120F0D;}",
      ".snl-status{flex:1;min-width:140px;font-size:13px;line-height:1.4;color:#F3E9DC;}",
      ".snl-status-sub{color:#C2B3A3;font-size:12px;margin-top:2px;}",
      ".snl-roll-btn{min-height:44px;min-width:132px;padding:10px 18px;border:2px solid #120F0D;border-radius:10px;background:#E8743B;color:#1A1410;font-weight:800;font-size:14px;cursor:pointer;box-shadow:0 3px 0 #120F0D;transition:transform 120ms ease,background 120ms ease;}",
      ".snl-roll-btn:hover:not(:disabled){background:#F2854E;transform:translateY(-1px);}",
      ".snl-roll-btn:active:not(:disabled){transform:translateY(2px);box-shadow:0 1px 0 #120F0D;}",
      ".snl-roll-btn:disabled{opacity:0.45;cursor:not-allowed;}",
      ".snl-legend{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;}",
      ".snl-player-chip{display:flex;align-items:center;gap:8px;padding:6px 10px;background:#241F1B;border:2px solid #120F0D;border-radius:10px;font-size:12px;}",
      ".snl-player-chip.active{border-color:#F5C542;box-shadow:0 0 0 1px #F5C542 inset;}",
      ".snl-dot{width:14px;height:14px;border-radius:50%;border:2px solid #120F0D;flex-shrink:0;}",
      ".snl-p-name{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;}",
      ".snl-p-pos{font-family:var(--font-mono,monospace);font-weight:700;color:#F5C542;}",
      "@media (prefers-reduced-motion:reduce){.snl-roll-btn{transition:none;}}"
    ].join("");
    document.head.appendChild(style);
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

  // Returns cell center in 0..500 SVG coordinate space.
  // Square 1 is bottom-left, alternating direction each row (boustrophedon).
  function squareToCenter(num) {
    const idx = num - 1;
    const rowFromBottom = Math.floor(idx / 10);
    const colInRow = idx % 10;
    const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
    const rowFromTop = 9 - rowFromBottom;
    return {
      x: col * 50 + 25,
      y: rowFromTop * 50 + 25,
      col,
      rowFromTop
    };
  }

  function drawLadder(parent, fromSq, toSq) {
    const a = squareToCenter(fromSq);
    const b = squareToCenter(toSq);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 6.5;
    const ny = (dx / len) * 6.5;

    const g = svgEl("g", { opacity: "0.92" });

    // Rail shadow
    g.appendChild(svgEl("line", { x1: a.x + nx, y1: a.y + ny + 1.5, x2: b.x + nx, y2: b.y + ny + 1.5, stroke: "#120F0D", "stroke-width": 5, "stroke-linecap": "round" }));
    g.appendChild(svgEl("line", { x1: a.x - nx, y1: a.y - ny + 1.5, x2: b.x - nx, y2: b.y - ny + 1.5, stroke: "#120F0D", "stroke-width": 5, "stroke-linecap": "round" }));

    // Rungs
    const steps = Math.max(3, Math.floor(len / 24));
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      const rx = a.x + dx * t;
      const ry = a.y + dy * t;
      g.appendChild(svgEl("line", {
        x1: rx - nx,
        y1: ry - ny,
        x2: rx + nx,
        y2: ry + ny,
        stroke: "#120F0D",
        "stroke-width": 4,
        "stroke-linecap": "round"
      }));
      g.appendChild(svgEl("line", {
        x1: rx - nx,
        y1: ry - ny,
        x2: rx + nx,
        y2: ry + ny,
        stroke: "#F5C542",
        "stroke-width": 2.2,
        "stroke-linecap": "round"
      }));
    }

    // Rails
    g.appendChild(svgEl("line", { x1: a.x + nx, y1: a.y + ny, x2: b.x + nx, y2: b.y + ny, stroke: "#5FAF7A", "stroke-width": 3, "stroke-linecap": "round" }));
    g.appendChild(svgEl("line", { x1: a.x - nx, y1: a.y - ny, x2: b.x - nx, y2: b.y - ny, stroke: "#5FAF7A", "stroke-width": 3, "stroke-linecap": "round" }));

    parent.appendChild(g);
  }

  function drawSnake(parent, headSq, tailSq) {
    const a = squareToCenter(headSq);
    const b = squareToCenter(tailSq);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py = dx / len;
    const amp = 16;

    const c1x = a.x + dx * 0.33 + px * amp;
    const c1y = a.y + dy * 0.33 + py * amp;
    const c2x = a.x + dx * 0.66 - px * amp;
    const c2y = a.y + dy * 0.66 - py * amp;
    const d = "M " + a.x + " " + a.y + " C " + c1x + " " + c1y + ", " + c2x + " " + c2y + ", " + b.x + " " + b.y;

    const g = svgEl("g", { opacity: "0.94" });
    g.appendChild(svgEl("path", { d, fill: "none", stroke: "#120F0D", "stroke-width": 8.5, "stroke-linecap": "round" }));
    g.appendChild(svgEl("path", { d, fill: "none", stroke: "#D64E4E", "stroke-width": 5, "stroke-linecap": "round" }));
    g.appendChild(svgEl("path", { d, fill: "none", stroke: "#E8743B", "stroke-width": 2, "stroke-dasharray": "4 8", "stroke-linecap": "round" }));

    // Head
    g.appendChild(svgEl("circle", { cx: a.x, cy: a.y, r: 7.5, fill: "#D64E4E", stroke: "#120F0D", "stroke-width": 2 }));
    g.appendChild(svgEl("circle", { cx: a.x - 2.3, cy: a.y - 1.5, r: 1.5, fill: "#F5C542" }));
    g.appendChild(svgEl("circle", { cx: a.x + 2.3, cy: a.y - 1.5, r: 1.5, fill: "#F5C542" }));

    // Tail tip
    g.appendChild(svgEl("circle", { cx: b.x, cy: b.y, r: 3, fill: "#120F0D" }));

    parent.appendChild(g);
  }

  function renderDieSvg(value) {
    const svg = svgEl("svg", { viewBox: "0 0 100 100", width: 40, height: 40, "aria-hidden": "true" });
    const pips = PIP_MAP[value] || null;
    if (!pips) {
      const t = svgEl("text", { x: 50, y: 63, "text-anchor": "middle", "font-size": 46, "font-weight": 900, fill: "#1A1410" });
      t.textContent = "?";
      svg.appendChild(t);
      return svg;
    }
    const color = value === 6 || value === 1 ? "#D64E4E" : "#1A1410";
    for (let i = 0; i < pips.length; i += 1) {
      svg.appendChild(svgEl("circle", { cx: pips[i][0], cy: pips[i][1], r: 10.5, fill: color }));
    }
    return svg;
  }

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    ensureStyles();

    const options = opts || {};
    const legalActions = Array.isArray(options.legalActions) ? options.legalActions : [];
    const canRoll = !options.isSpectator && legalActions.some((a) => a && a.type === "roll");
    const onAction = typeof options.onAction === "function" ? options.onAction : null;
    const rollAction = legalActions.find((a) => a && a.type === "roll") || null;

    container.innerHTML = "";

    const wrap = document.createElement("div");
    wrap.className = "snl-wrap";

    // Board container
    const boardBox = document.createElement("div");
    boardBox.className = "snl-board-box";

    const svg = svgEl("svg", {
      viewBox: "0 0 500 500",
      class: "snl-board-svg",
      role: "img",
      "aria-label": "Bàn cờ Rắn và Thang 100 ô"
    });

    // Cells
    for (let num = 1; num <= 100; num += 1) {
      const pos = squareToCenter(num);
      const x = pos.col * 50;
      const y = pos.rowFromTop * 50;
      const alt = (pos.col + pos.rowFromTop) % 2 === 0;
      let fill = alt ? "#2D2621" : "#241E19";
      if (num === 100) fill = "#3B4A38";
      else if (num === 1) fill = "#3E2F26";

      svg.appendChild(svgEl("rect", {
        x,
        y,
        width: 50,
        height: 50,
        fill,
        stroke: "#120F0D",
        "stroke-width": 1
      }));

      const label = svgEl("text", {
        x: x + 4,
        y: y + 12,
        "font-size": num === 100 ? 11 : 10,
        "font-weight": num === 100 || num === 1 ? 800 : 600,
        fill: num === 100 ? "#F5C542" : "#9C8E80"
      });
      label.textContent = String(num);
      svg.appendChild(label);
    }

    // Ladders
    const laddersLayer = svgEl("g");
    const ladders = viewState.ladders || {};
    const ladderKeys = Object.keys(ladders);
    for (let i = 0; i < ladderKeys.length; i += 1) {
      const fromSq = Number(ladderKeys[i]);
      drawLadder(laddersLayer, fromSq, Number(ladders[fromSq]));
    }
    svg.appendChild(laddersLayer);

    // Snakes
    const snakesLayer = svgEl("g");
    const snakes = viewState.snakes || {};
    const snakeKeys = Object.keys(snakes);
    for (let i = 0; i < snakeKeys.length; i += 1) {
      const headSq = Number(snakeKeys[i]);
      drawSnake(snakesLayer, headSq, Number(snakes[headSq]));
    }
    svg.appendChild(snakesLayer);

    // Player tokens grouped by square so multiple players on same square offset cleanly
    const players = Array.isArray(viewState.players) ? viewState.players : [];
    const bySquare = {};
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      if (!bySquare[p.position]) bySquare[p.position] = [];
      bySquare[p.position].push(p);
    }

    const tokensLayer = svgEl("g");
    const offsets = [
      [0, 0],
      [-9, -7],
      [9, -7],
      [-9, 9],
      [9, 9]
    ];
    const sqKeys = Object.keys(bySquare);
    for (let i = 0; i < sqKeys.length; i += 1) {
      const sq = Number(sqKeys[i]);
      const group = bySquare[sq];
      const center = squareToCenter(sq);
      for (let j = 0; j < group.length; j += 1) {
        const p = group[j];
        const off = group.length === 1 ? offsets[0] : offsets[(j + 1) % offsets.length];
        const cx = center.x + off[0];
        const cy = center.y + 4 + off[1];
        const isCurrent = players[viewState.currentPlayerIndex] && players[viewState.currentPlayerIndex].id === p.id && viewState.status !== "finished";
        if (isCurrent) {
          tokensLayer.appendChild(svgEl("circle", {
            cx,
            cy,
            r: 12.5,
            fill: "none",
            stroke: "#F5C542",
            "stroke-width": 2.5
          }));
        }
        tokensLayer.appendChild(svgEl("circle", {
          cx,
          cy,
          r: 9.5,
          fill: p.color || "#E8743B",
          stroke: "#120F0D",
          "stroke-width": 2.5
        }));
        const txt = svgEl("text", {
          x: cx,
          y: cy + 3.5,
          "text-anchor": "middle",
          "font-size": 9.5,
          "font-weight": 800,
          fill: "#1A1410"
        });
        txt.textContent = String(p.seatIndex + 1);
        tokensLayer.appendChild(txt);
      }
    }
    svg.appendChild(tokensLayer);

    boardBox.appendChild(svg);
    wrap.appendChild(boardBox);

    // Controls bar
    const controls = document.createElement("div");
    controls.className = "snl-controls";

    const diceBox = document.createElement("div");
    diceBox.className = "snl-dice-box";
    diceBox.appendChild(renderDieSvg(viewState.lastDice));
    controls.appendChild(diceBox);

    const status = document.createElement("div");
    status.className = "snl-status";
    const evText = viewState.lastEvent && viewState.lastEvent.text ? viewState.lastEvent.text : "Sẵn sàng đổ xúc xắc.";
    const curPlayer = players[viewState.currentPlayerIndex];
    const mainLine = document.createElement("div");
    mainLine.textContent = evText;
    status.appendChild(mainLine);

    const subLine = document.createElement("div");
    subLine.className = "snl-status-sub";
    if (viewState.status === "finished" && viewState.result) {
      subLine.textContent = viewState.result.reason || "Ván đấu đã kết thúc.";
    } else if (curPlayer) {
      subLine.textContent =
        "Lượt: " + curPlayer.name + " · Lượt #" + (viewState.turnCount || 0) + "/" + ((viewState.config && viewState.config.maxTurns) || 400);
    }
    status.appendChild(subLine);
    controls.appendChild(status);

    const rollBtn = document.createElement("button");
    rollBtn.type = "button";
    rollBtn.className = "snl-roll-btn";
    rollBtn.textContent = viewState.status === "finished" ? "Đã kết thúc" : "Đổ xúc xắc";
    rollBtn.disabled = !canRoll || !onAction;
    if (canRoll && onAction && rollAction) {
      rollBtn.addEventListener("click", function () {
        onAction(rollAction);
      });
    }
    controls.appendChild(rollBtn);

    wrap.appendChild(controls);

    // Player legend
    const legend = document.createElement("div");
    legend.className = "snl-legend";
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      const chip = document.createElement("div");
      chip.className = "snl-player-chip" + (i === viewState.currentPlayerIndex && viewState.status !== "finished" ? " active" : "");

      const dot = document.createElement("span");
      dot.className = "snl-dot";
      dot.style.background = p.color || "#E8743B";
      chip.appendChild(dot);

      const nm = document.createElement("span");
      nm.className = "snl-p-name";
      nm.textContent = (p.seatIndex + 1) + ". " + p.name;
      chip.appendChild(nm);

      const pos = document.createElement("span");
      pos.className = "snl-p-pos";
      pos.textContent = "ô " + p.position;
      chip.appendChild(pos);

      legend.appendChild(chip);
    }
    wrap.appendChild(legend);

    container.appendChild(wrap);
  }

  return { render };
});
