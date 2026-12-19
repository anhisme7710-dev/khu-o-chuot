(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["o-an-quan"] = root.KOC.GameModules["o-an-quan"] || {};
    root.KOC.GameModules["o-an-quan"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const STYLE_ID = "koc-oaq-inline-style";
  const uiStateMap = new WeakMap();

  function getUIState(container) {
    let st = uiStateMap.get(container);
    if (!st) {
      st = {
        selectedPit: null,
        flipped: false,
        animate: true
      };
      uiStateMap.set(container, st);
    }
    return st;
  }

  function ensureStyles() {
    if (typeof document === "undefined") return;
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".oaq-wrap{width:100%;max-width:640px;margin:0 auto;display:flex;flex-direction:column;gap:10px;color:#F3E9DC;font-family:var(--font-body,'Be Vietnam Pro',system-ui,sans-serif);}",
      ".oaq-scores{display:grid;grid-template-columns:1fr 1fr;gap:8px;}",
      ".oaq-score-card{background:#2A241F;border:2px solid #120F0D;border-radius:12px;padding:8px 12px;display:flex;flex-direction:column;gap:2px;box-shadow:0 3px 0 #120F0D;}",
      ".oaq-score-card.active{border-color:#F5C542;}",
      ".oaq-score-name{font-size:12px;font-weight:700;color:#C2B3A3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
      ".oaq-score-val{font-size:20px;font-weight:900;color:#F5C542;font-family:var(--font-mono,monospace);}",
      ".oaq-score-sub{font-size:11px;color:#9C8E80;}",
      ".oaq-board-box{width:100%;background:#3A2C21;border:3px solid #120F0D;border-radius:16px;padding:8px;box-shadow:0 5px 0 #120F0D;overflow:hidden;}",
      ".oaq-svg{display:block;width:100%;height:auto;touch-action:manipulation;}",
      ".oaq-status{background:#241F1B;border:2px solid #120F0D;border-radius:10px;padding:8px 12px;font-size:13px;line-height:1.4;}",
      ".oaq-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}",
      ".oaq-btn{min-height:44px;padding:8px 14px;border:2px solid #120F0D;border-radius:10px;background:#E8743B;color:#1A1410;font-weight:800;font-size:13px;cursor:pointer;box-shadow:0 3px 0 #120F0D;transition:transform 120ms ease;}",
      ".oaq-btn.secondary{background:#362E28;color:#F3E9DC;}",
      ".oaq-btn:disabled{opacity:0.45;cursor:not-allowed;}",
      ".oaq-btn:hover:not(:disabled){transform:translateY(-1px);}",
      ".oaq-dir-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;}",
      "@media (prefers-reduced-motion:reduce){.oaq-btn{transition:none;}}"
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

  function drawStones(group, cx, cy, dan, quan) {
    if (quan > 0) {
      group.appendChild(svgEl("circle", { cx: cx, cy: cy - 8, r: 10.5, fill: "#F5C542", stroke: "#120F0D", "stroke-width": 2 }));
      const qTxt = svgEl("text", { x: cx, y: cy - 4.5, "text-anchor": "middle", "font-size": 10, "font-weight": 900, fill: "#1A1410" });
      qTxt.textContent = "Q";
      group.appendChild(qTxt);
    }
    const show = Math.min(dan, 12);
    const baseY = quan > 0 ? cy + 12 : cy;
    for (let i = 0; i < show; i += 1) {
      const angle = (i / Math.max(show, 1)) * Math.PI * 2;
      const rad = show <= 1 ? 0 : show <= 5 ? 10 : 14;
      const sx = cx + Math.cos(angle) * rad;
      const sy = baseY + Math.sin(angle) * (rad * 0.65);
      group.appendChild(svgEl("circle", { cx: sx, cy: sy, r: 4.3, fill: i % 2 === 0 ? "#F3E9DC" : "#D9C3AA", stroke: "#120F0D", "stroke-width": 1.2 }));
    }
  }

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    ensureStyles();

    const options = opts || {};
    const legalActions = Array.isArray(options.legalActions) ? options.legalActions : [];
    const isSpectator = Boolean(options.isSpectator);
    const onAction = typeof options.onAction === "function" ? options.onAction : null;
    const canAct = !isSpectator && legalActions.length > 0 && Boolean(onAction);

    const st = getUIState(container);
    const players = viewState.players || [];
    const p0 = players[0] || { id: "0", name: "P1", capturedDan: 0, capturedQuan: 0, debt: 0 };
    const p1 = players[1] || { id: "1", name: "P2", capturedDan: 0, capturedQuan: 0, debt: 0 };
    const s0 = p0.capturedDan + p0.capturedQuan * 10 - p0.debt;
    const s1 = p1.capturedDan + p1.capturedQuan * 10 - p1.debt;

    const legalPitSet = new Set(legalActions.map((a) => a.pitIndex));
    if (st.selectedPit !== null && (!canAct || !legalPitSet.has(st.selectedPit))) {
      st.selectedPit = null;
    }

    container.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "oaq-wrap";

    // Scorecards
    const scores = document.createElement("div");
    scores.className = "oaq-scores";
    [
      { p: p0, s: s0, active: viewState.currentPlayerIndex === 0 && viewState.status !== "finished" },
      { p: p1, s: s1, active: viewState.currentPlayerIndex === 1 && viewState.status !== "finished" }
    ].forEach((item) => {
      const card = document.createElement("div");
      card.className = "oaq-score-card" + (item.active ? " active" : "");
      const nm = document.createElement("div");
      nm.className = "oaq-score-name";
      nm.textContent = item.p.name;
      const val = document.createElement("div");
      val.className = "oaq-score-val";
      val.textContent = item.s + " điểm";
      const sub = document.createElement("div");
      sub.className = "oaq-score-sub";
      sub.textContent =
        "Dân: " + item.p.capturedDan + " · Quan: " + item.p.capturedQuan + (item.p.debt > 0 ? " · Nợ: -" + item.p.debt : "");
      card.appendChild(nm);
      card.appendChild(val);
      card.appendChild(sub);
      scores.appendChild(card);
    });
    wrap.appendChild(scores);

    // SVG board (viewBox 560x210)
    const boardBox = document.createElement("div");
    boardBox.className = "oaq-board-box";
    const svg = svgEl("svg", {
      viewBox: "0 0 560 210",
      class: "oaq-svg",
      role: "img",
      "aria-label": "Bàn cờ Ô Ăn Quan"
    });

    const bottomPits = st.flipped ? [6, 7, 8, 9, 10] : [0, 1, 2, 3, 4];
    const topPits = st.flipped ? [4, 3, 2, 1, 0] : [10, 9, 8, 7, 6];
    const leftQuanIdx = st.flipped ? 5 : 11;
    const rightQuanIdx = st.flipped ? 11 : 5;
    const lastPath = (viewState.lastEvent && Array.isArray(viewState.lastEvent.path)) ? viewState.lastEvent.path : [];
    const lastPit = lastPath.length > 0 ? lastPath[lastPath.length - 1] : -1;

    function drawQuan(idx, x) {
      const pit = viewState.pits[idx];
      const g = svgEl("g");
      svgEl("path", {});
      const isLeft = x < 280;
      const d = isLeft
        ? "M " + (x + 70) + " 12 L " + (x + 70) + " 198 A 62 93 0 0 1 " + (x + 70) + " 12 Z"
        : "M " + x + " 12 A 62 93 0 0 1 " + x + " 198 Z";
      g.appendChild(svgEl("path", {
        d,
        fill: idx === lastPit && st.animate ? "#4D3B26" : "#241F1B",
        stroke: "#F5C542",
        "stroke-width": 2.5
      }));
      const cx = isLeft ? x + 39 : x + 31;
      drawStones(g, cx, 100, pit.dan, pit.quan);
      const lbl = svgEl("text", { x: cx, y: 186, "text-anchor": "middle", "font-size": 12, "font-weight": 800, fill: "#F5C542" });
      lbl.textContent = "Q" + pit.quan + " · " + pit.dan;
      g.appendChild(lbl);
      svg.appendChild(g);
    }

    drawQuan(leftQuanIdx, 8);
    drawQuan(rightQuanIdx, 482);

    function drawDanPit(idx, col, row) {
      const pit = viewState.pits[idx];
      const x = 82 + col * 79;
      const y = row === 0 ? 12 : 108;
      const isSelected = st.selectedPit === idx;
      const isLegal = canAct && legalPitSet.has(idx);
      const g = svgEl("g", isLegal ? { style: "cursor:pointer;" } : {});

      g.appendChild(svgEl("rect", {
        x,
        y,
        width: 74,
        height: 88,
        rx: 12,
        fill: isSelected ? "#4E3A26" : idx === lastPit && st.animate ? "#3D3228" : "#2A241F",
        stroke: isSelected ? "#F5C542" : isLegal ? "#E8743B" : "#120F0D",
        "stroke-width": isSelected ? 3 : isLegal ? 2.5 : 2
      }));

      drawStones(g, x + 37, y + 39, pit.dan, 0);

      const cnt = svgEl("text", {
        x: x + 37,
        y: y + 79,
        "text-anchor": "middle",
        "font-size": 13,
        "font-weight": 900,
        fill: "#F3E9DC"
      });
      cnt.textContent = String(pit.dan);
      g.appendChild(cnt);

      if (isLegal) {
        g.addEventListener("click", function () {
          st.selectedPit = st.selectedPit === idx ? null : idx;
          render(container, viewState, opts);
        });
      }
      svg.appendChild(g);
    }

    for (let i = 0; i < 5; i += 1) {
      drawDanPit(topPits[i], i, 0);
      drawDanPit(bottomPits[i], i, 1);
    }

    boardBox.appendChild(svg);
    wrap.appendChild(boardBox);

    // Direction picker when a pit is selected
    if (canAct && st.selectedPit !== null) {
      const dirRow = document.createElement("div");
      dirRow.className = "oaq-dir-row";
      const leftAct = legalActions.find((a) => a.pitIndex === st.selectedPit && a.direction === "left");
      const rightAct = legalActions.find((a) => a.pitIndex === st.selectedPit && a.direction === "right");

      const leftBtn = document.createElement("button");
      leftBtn.type = "button";
      leftBtn.className = "oaq-btn";
      leftBtn.textContent = "← Rải sang trái";
      leftBtn.disabled = !leftAct;
      leftBtn.addEventListener("click", function () {
        if (leftAct && onAction) {
          st.selectedPit = null;
          onAction(leftAct);
        }
      });

      const rightBtn = document.createElement("button");
      rightBtn.type = "button";
      rightBtn.className = "oaq-btn";
      rightBtn.textContent = "Rải sang phải →";
      rightBtn.disabled = !rightAct;
      rightBtn.addEventListener("click", function () {
        if (rightAct && onAction) {
          st.selectedPit = null;
          onAction(rightAct);
        }
      });

      dirRow.appendChild(leftBtn);
      dirRow.appendChild(rightBtn);
      wrap.appendChild(dirRow);
    }

    // Status line
    const status = document.createElement("div");
    status.className = "oaq-status";
    status.textContent =
      (viewState.lastEvent && viewState.lastEvent.text) ||
      (canAct ? "Chọn một ô dân sáng viền để rải." : "Đang chờ đối thủ...");
    wrap.appendChild(status);

    // Controls
    const controls = document.createElement("div");
    controls.className = "oaq-controls";

    const flipBtn = document.createElement("button");
    flipBtn.type = "button";
    flipBtn.className = "oaq-btn secondary";
    flipBtn.textContent = "Lật bàn";
    flipBtn.addEventListener("click", function () {
      st.flipped = !st.flipped;
      render(container, viewState, opts);
    });
    controls.appendChild(flipBtn);

    const animBtn = document.createElement("button");
    animBtn.type = "button";
    animBtn.className = "oaq-btn secondary";
    animBtn.textContent = st.animate ? "Đánh dấu nước cuối: Bật" : "Đánh dấu nước cuối: Tắt";
    animBtn.addEventListener("click", function () {
      st.animate = !st.animate;
      render(container, viewState, opts);
    });
    controls.appendChild(animBtn);

    wrap.appendChild(controls);
    container.appendChild(wrap);
  }

  return { render };
});
