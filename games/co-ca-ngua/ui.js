(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-ca-ngua"] = root.KOC.GameModules["co-ca-ngua"] || {};
    root.KOC.GameModules["co-ca-ngua"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const STYLE_ID = "koc-ccn-inline-style";

  const PIP_MAP = {
    1: [[50, 50]],
    2: [[28, 28], [72, 72]],
    3: [[28, 28], [50, 50], [72, 72]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
    6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]]
  };

  // Exact 56-tile orthogonal clockwise cross track on a 15x15 grid (0..14)
  const TRACK_COORDS = [
    // Seat 0 start (offset 0) -> 13
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 6],
    [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6], [14, 7],
    // Seat 1 start (offset 14) -> 27
    [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8], [8, 8],
    [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14], [7, 14],
    // Seat 2 start (offset 28) -> 41
    [6, 14], [6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [6, 8],
    [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8], [0, 7],
    // Seat 3 start (offset 42) -> 55
    [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6],
    [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0], [7, 0]
  ];

  // Home stairs (1..6) for each seat
  const HOME_COORDS = [
    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]], // Seat 0 (top)
    [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]], // Seat 1 (right)
    [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]], // Seat 2 (bottom)
    [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]] // Seat 3 (left)
  ];

  // Barn box corners and horse slots (4 per barn)
  const BARNS = [
    { x: 9, y: 0, color: "#E8743B", slots: [[10.7, 1.7], [13.3, 1.7], [10.7, 4.3], [13.3, 4.3]] },
    { x: 9, y: 9, color: "#F5C542", slots: [[10.7, 10.7], [13.3, 10.7], [10.7, 13.3], [13.3, 13.3]] },
    { x: 0, y: 9, color: "#5FAF7A", slots: [[1.7, 10.7], [4.3, 10.7], [1.7, 13.3], [4.3, 13.3]] },
    { x: 0, y: 0, color: "#7A9BB0", slots: [[1.7, 1.7], [4.3, 1.7], [1.7, 4.3], [4.3, 4.3]] }
  ];

  const SEAT_COLORS = ["#E8743B", "#F5C542", "#5FAF7A", "#7A9BB0"];

  function ensureStyles() {
    if (typeof document === "undefined") return;
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".ccn-wrap{width:100%;max-width:520px;margin:0 auto;display:flex;flex-direction:column;gap:12px;color:#F3E9DC;font-family:var(--font-body,'Be Vietnam Pro',system-ui,sans-serif);}",
      ".ccn-board-box{position:relative;width:100%;aspect-ratio:1/1;background:#2A241F;border:3px solid #120F0D;border-radius:14px;box-shadow:0 5px 0 #120F0D;overflow:hidden;touch-action:manipulation;}",
      ".ccn-board-svg{display:block;width:100%;height:100%;}",
      ".ccn-controls{display:flex;flex-wrap:wrap;align-items:center;gap:10px;background:#2A241F;border:2px solid #120F0D;border-radius:12px;padding:10px 12px;box-shadow:0 3px 0 #120F0D;}",
      ".ccn-dice-box{width:52px;height:52px;min-width:52px;background:#F3E9DC;border:3px solid #120F0D;border-radius:10px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 0 #120F0D;}",
      ".ccn-status{flex:1;min-width:140px;font-size:13px;line-height:1.4;color:#F3E9DC;}",
      ".ccn-status-sub{color:#C2B3A3;font-size:12px;margin-top:2px;}",
      ".ccn-btn{min-height:44px;padding:10px 14px;border:2px solid #120F0D;border-radius:10px;background:#E8743B;color:#1A1410;font-weight:800;font-size:13px;cursor:pointer;box-shadow:0 3px 0 #120F0D;transition:transform 120ms ease,background 120ms ease;}",
      ".ccn-btn:hover:not(:disabled){background:#F2854E;transform:translateY(-1px);}",
      ".ccn-btn:active:not(:disabled){transform:translateY(2px);box-shadow:0 1px 0 #120F0D;}",
      ".ccn-btn:disabled{opacity:0.45;cursor:not-allowed;}",
      ".ccn-btn.secondary{background:#362E28;color:#F3E9DC;}",
      ".ccn-btn.secondary:hover:not(:disabled){background:#433931;}",
      ".ccn-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;}",
      ".ccn-action-btn{min-height:44px;padding:8px 12px;border:2px solid #120F0D;border-radius:10px;background:#F5C542;color:#1A1410;font-weight:800;font-size:13px;cursor:pointer;box-shadow:0 3px 0 #120F0D;text-align:left;display:flex;align-items:center;gap:8px;}",
      ".ccn-action-btn:hover{background:#FFD35E;}",
      ".ccn-legend{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;}",
      ".ccn-player-chip{display:flex;align-items:center;gap:8px;padding:6px 10px;background:#241F1B;border:2px solid #120F0D;border-radius:10px;font-size:12px;}",
      ".ccn-player-chip.active{border-color:#F5C542;box-shadow:0 0 0 1px #F5C542 inset;}",
      ".ccn-dot{width:14px;height:14px;border-radius:50%;border:2px solid #120F0D;flex-shrink:0;}",
      ".ccn-p-name{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;}",
      ".ccn-p-score{font-family:var(--font-mono,monospace);font-weight:700;color:#F5C542;}",
      "@media (prefers-reduced-motion:reduce){.ccn-btn,.ccn-action-btn{transition:none;}}"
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

  function describeAction(action) {
    if (action.type === "exit") {
      return "Ngựa #" + (action.horseId + 1) + ": Xuất chuồng";
    }
    if (action.type === "move" && action.to === "home") {
      return "Ngựa #" + (action.horseId + 1) + ": Vào bậc " + action.targetStep;
    }
    if (action.type === "move" && action.to === "track") {
      return "Ngựa #" + (action.horseId + 1) + ": Đi ô " + action.targetStep;
    }
    if (action.type === "pass") {
      return "Bỏ lượt";
    }
    return "Đổ xúc xắc";
  }

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    ensureStyles();

    const options = opts || {};
    const legalActions = Array.isArray(options.legalActions) ? options.legalActions : [];
    const isSpectator = Boolean(options.isSpectator);
    const onAction = typeof options.onAction === "function" ? options.onAction : null;
    const players = Array.isArray(viewState.players) ? viewState.players : [];
    const curPlayer = players[viewState.currentPlayerIndex] || null;
    const rollAction = !isSpectator ? legalActions.find((a) => a && a.type === "roll") : null;
    const moveActions = !isSpectator ? legalActions.filter((a) => a && a.type !== "roll") : [];

    const cell = 30;
    const size = 15 * cell; // 450

    container.innerHTML = "";

    const wrap = document.createElement("div");
    wrap.className = "ccn-wrap";

    const boardBox = document.createElement("div");
    boardBox.className = "ccn-board-box";

    const svg = svgEl("svg", {
      viewBox: "0 0 " + size + " " + size,
      class: "ccn-board-svg",
      role: "img",
      "aria-label": "Bàn cờ Cá Ngựa 56 ô"
    });

    // Subtle alley base
    svg.appendChild(svgEl("rect", { x: 0, y: 0, width: size, height: size, fill: "#1E1A17" }));

    // 4 Barns
    for (let s = 0; s < 4; s += 1) {
      const b = BARNS[s];
      svg.appendChild(svgEl("rect", {
        x: b.x * cell + 3,
        y: b.y * cell + 3,
        width: 6 * cell - 6,
        height: 6 * cell - 6,
        rx: 12,
        fill: "#2A241F",
        stroke: b.color,
        "stroke-width": 4
      }));
      // Inner yard
      svg.appendChild(svgEl("rect", {
        x: (b.x + 0.7) * cell,
        y: (b.y + 0.7) * cell,
        width: 4.6 * cell,
        height: 4.6 * cell,
        rx: 8,
        fill: "#221C18",
        stroke: "#120F0D",
        "stroke-width": 2
      }));
      // 4 slot pads
      for (let k = 0; k < 4; k += 1) {
        svg.appendChild(svgEl("circle", {
          cx: b.slots[k][0] * cell,
          cy: b.slots[k][1] * cell,
          r: cell * 0.42,
          fill: "#171411",
          stroke: b.color,
          "stroke-width": 1.8
        }));
      }
    }

    // Center diamond finish
    svg.appendChild(svgEl("rect", {
      x: 7 * cell,
      y: 7 * cell,
      width: cell,
      height: cell,
      rx: 4,
      fill: "#362E28",
      stroke: "#F5C542",
      "stroke-width": 2.5
    }));
    const star = svgEl("text", {
      x: 7.5 * cell,
      y: 7.66 * cell,
      "text-anchor": "middle",
      "font-size": 14,
      "font-weight": 900,
      fill: "#F5C542"
    });
    star.textContent = "★";
    svg.appendChild(star);

    // 56 Track cells
    for (let idx = 0; idx < TRACK_COORDS.length; idx += 1) {
      const c = TRACK_COORDS[idx];
      const isStart = idx % 14 === 0;
      const seat = Math.floor(idx / 14);
      const isEntry = idx % 14 === 13;
      const entrySeat = (seat + 1) % 4;
      let fill = "#2F2822";
      if (isStart) fill = SEAT_COLORS[seat];
      else if (isEntry) fill = "#3B322A";

      svg.appendChild(svgEl("rect", {
        x: c[0] * cell + 1,
        y: c[1] * cell + 1,
        width: cell - 2,
        height: cell - 2,
        rx: 4,
        fill,
        stroke: isEntry ? SEAT_COLORS[entrySeat] : "#120F0D",
        "stroke-width": isEntry ? 2 : 1.5
      }));

      if (isStart) {
        svg.appendChild(svgEl("circle", {
          cx: (c[0] + 0.5) * cell,
          cy: (c[1] + 0.5) * cell,
          r: 4,
          fill: "#120F0D",
          opacity: "0.45"
        }));
      }
    }

    // Home stairs (1..6) for each seat
    for (let s = 0; s < 4; s += 1) {
      const stairs = HOME_COORDS[s];
      for (let st = 0; st < stairs.length; st += 1) {
        const c = stairs[st];
        svg.appendChild(svgEl("rect", {
          x: c[0] * cell + 1.5,
          y: c[1] * cell + 1.5,
          width: cell - 3,
          height: cell - 3,
          rx: 4,
          fill: SEAT_COLORS[s],
          opacity: st >= 2 ? "0.48" : "0.28",
          stroke: SEAT_COLORS[s],
          "stroke-width": 1.2
        }));
        const lbl = svgEl("text", {
          x: (c[0] + 0.5) * cell,
          y: (c[1] + 0.65) * cell,
          "text-anchor": "middle",
          "font-size": 10,
          "font-weight": 800,
          fill: "#F3E9DC",
          opacity: "0.85"
        });
        lbl.textContent = String(st + 1);
        svg.appendChild(lbl);
      }
    }

    // Draw horses (clickable if they match a legal move action)
    const movableByKey = {};
    for (let i = 0; i < moveActions.length; i += 1) {
      const a = moveActions[i];
      if (a.type === "exit" || a.type === "move") {
        movableByKey[a.playerId + ":" + a.horseId] = a;
      }
    }

    const horsesLayer = svgEl("g");
    for (let pi = 0; pi < players.length; pi += 1) {
      const p = players[pi];
      const seat = p.seatIndex % 4;
      const color = p.color || SEAT_COLORS[seat];
      for (let hi = 0; hi < p.horses.length; hi += 1) {
        const h = p.horses[hi];
        let cx = 0;
        let cy = 0;
        if (h.pos === "barn") {
          cx = BARNS[seat].slots[hi][0] * cell;
          cy = BARNS[seat].slots[hi][1] * cell;
        } else if (h.pos === "track") {
          const trackIdx = (p.startOffset + h.step) % 56;
          const tc = TRACK_COORDS[trackIdx];
          cx = (tc[0] + 0.5) * cell;
          cy = (tc[1] + 0.5) * cell;
        } else if (h.pos === "home") {
          const hc = HOME_COORDS[seat][h.step - 1];
          cx = (hc[0] + 0.5) * cell;
          cy = (hc[1] + 0.5) * cell;
        }

        const key = p.id + ":" + h.id;
        const actionForHorse = movableByKey[key] || null;
        const g = svgEl("g", actionForHorse && onAction ? { style: "cursor:pointer;" } : {});

        if (actionForHorse) {
          g.appendChild(svgEl("circle", {
            cx,
            cy,
            r: 13.5,
            fill: "none",
            stroke: "#F5C542",
            "stroke-width": 2.5
          }));
        }

        g.appendChild(svgEl("circle", {
          cx,
          cy: cy + 1.5,
          r: 10.5,
          fill: "#120F0D"
        }));
        g.appendChild(svgEl("circle", {
          cx,
          cy,
          r: 10.5,
          fill: color,
          stroke: "#120F0D",
          "stroke-width": 2.2
        }));
        const num = svgEl("text", {
          x: cx,
          y: cy + 3.5,
          "text-anchor": "middle",
          "font-size": 10,
          "font-weight": 900,
          fill: "#1A1410"
        });
        num.textContent = String(hi + 1);
        g.appendChild(num);

        if (actionForHorse && onAction) {
          g.addEventListener("click", function () {
            onAction(actionForHorse);
          });
        }
        horsesLayer.appendChild(g);
      }
    }
    svg.appendChild(horsesLayer);

    boardBox.appendChild(svg);
    wrap.appendChild(boardBox);

    // Controls bar
    const controls = document.createElement("div");
    controls.className = "ccn-controls";

    const diceBox = document.createElement("div");
    diceBox.className = "ccn-dice-box";
    diceBox.appendChild(renderDieSvg(viewState.dice !== null && viewState.dice !== undefined ? viewState.dice : viewState.lastDice));
    controls.appendChild(diceBox);

    const status = document.createElement("div");
    status.className = "ccn-status";
    const evText = viewState.lastEvent && viewState.lastEvent.text ? viewState.lastEvent.text : "Sẵn sàng đổ xúc xắc.";
    const mainLine = document.createElement("div");
    mainLine.textContent = evText;
    status.appendChild(mainLine);

    const subLine = document.createElement("div");
    subLine.className = "ccn-status-sub";
    if (viewState.status === "finished" && viewState.result) {
      subLine.textContent = viewState.result.reason || "Ván đấu đã kết thúc.";
    } else if (curPlayer) {
      const ruleHint = viewState.config && viewState.config.exitDice === "6only" ? "Ra: 6" : "Ra: 1 hoặc 6";
      subLine.textContent =
        "Lượt: " + curPlayer.name + " · " + ruleHint + " · Lượt #" + (viewState.turnCount || 0) + "/" + ((viewState.config && viewState.config.maxTurns) || 800);
    }
    status.appendChild(subLine);
    controls.appendChild(status);

    const rollBtn = document.createElement("button");
    rollBtn.type = "button";
    rollBtn.className = "ccn-btn";
    rollBtn.textContent = viewState.status === "finished" ? "Đã kết thúc" : "Đổ xúc xắc";
    rollBtn.disabled = !rollAction || !onAction;
    if (rollAction && onAction) {
      rollBtn.addEventListener("click", function () {
        onAction(rollAction);
      });
    }
    controls.appendChild(rollBtn);
    wrap.appendChild(controls);

    // Clickable horse action buttons (>=44px tap target for easy mobile play)
    if (moveActions.length > 0 && onAction) {
      const actionsGrid = document.createElement("div");
      actionsGrid.className = "ccn-actions";
      for (let i = 0; i < moveActions.length; i += 1) {
        const a = moveActions[i];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ccn-action-btn";
        const dot = document.createElement("span");
        dot.className = "ccn-dot";
        dot.style.background = (curPlayer && curPlayer.color) || "#E8743B";
        btn.appendChild(dot);

        const label = document.createElement("span");
        label.textContent = describeAction(a);
        btn.appendChild(label);

        btn.addEventListener("click", function () {
          onAction(a);
        });
        actionsGrid.appendChild(btn);
      }
      wrap.appendChild(actionsGrid);
    }

    // Player legend
    const legend = document.createElement("div");
    legend.className = "ccn-legend";
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      const homeCount = p.horses.filter((h) => h.pos === "home").length;
      const chip = document.createElement("div");
      chip.className = "ccn-player-chip" + (i === viewState.currentPlayerIndex && viewState.status !== "finished" ? " active" : "");

      const dot = document.createElement("span");
      dot.className = "ccn-dot";
      dot.style.background = p.color || SEAT_COLORS[p.seatIndex % 4];
      chip.appendChild(dot);

      const nm = document.createElement("span");
      nm.className = "ccn-p-name";
      nm.textContent = p.name;
      chip.appendChild(nm);

      const sc = document.createElement("span");
      sc.className = "ccn-p-score";
      sc.textContent = homeCount + "/4 nhà";
      chip.appendChild(sc);

      legend.appendChild(chip);
    }
    wrap.appendChild(legend);

    container.appendChild(wrap);
  }

  return { render };
});
