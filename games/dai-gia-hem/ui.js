(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["dai-gia-hem"] = root.KOC.GameModules["dai-gia-hem"] || {};
    root.KOC.GameModules["dai-gia-hem"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DATA =
    typeof require === "function"
      ? require("./data.js")
      : globalThis.KOC.GameModules["dai-gia-hem"].data;
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["dai-gia-hem"].rules;

  const uiStateMap = new WeakMap();

  function getUIState(container) {
    let st = uiStateMap.get(container);
    if (!st) {
      st = {
        zoom: 1,
        tilted: false,
        muted: false,
        selectedTile: 0,
        modal: null, // null | "manage" | "trade"
        lastDiceKey: "",
        rolling: false,
        autoFitted: false
      };
      uiStateMap.set(container, st);
    }
    return st;
  }

  // Subtle Web Audio API SFX (safe no-op if unavailable or muted)
  function playTone(freq, duration, muted) {
    if (muted) return;
    try {
      const AC =
        typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (_err) {
      // Ignore audio errors
    }
  }

  // 6 custom Saigon-alley inline SVG tokens
  function renderTokenSVG(tokenId, color) {
    const c = color || "#E8743B";
    switch (tokenId) {
      case "ba-gac":
        return `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="9" width="13" height="7" rx="2" fill="${c}" stroke="#120F0D" stroke-width="1.6"/><path d="M16 11 L20 11 L21 15 L16 15 Z" fill="#F5C542" stroke="#120F0D" stroke-width="1.4"/><circle cx="7" cy="17.5" r="2.2" fill="#2A241F" stroke="#120F0D" stroke-width="1.3"/><circle cx="18" cy="17.5" r="2.2" fill="#2A241F" stroke="#120F0D" stroke-width="1.3"/></svg>`;
      case "non-la":
        return `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,3 2,17 22,17" fill="${c}" stroke="#120F0D" stroke-width="1.7" stroke-linejoin="round"/><line x1="6" y1="13" x2="18" y2="13" stroke="#120F0D" stroke-width="1.2"/></svg>`;
      case "tra-da":
        return `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="14" rx="2" fill="${c}" stroke="#120F0D" stroke-width="1.6"/><rect x="8" y="3" width="8" height="3" rx="1" fill="#F5C542" stroke="#120F0D" stroke-width="1.4"/><rect x="9" y="10" width="6" height="5" rx="1" fill="#F6EBDA" opacity="0.85"/></svg>`;
      case "meo-hoang":
        return `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="5,10 7,4 11,8" fill="${c}" stroke="#120F0D" stroke-width="1.4"/><polygon points="19,10 17,4 13,8" fill="${c}" stroke="#120F0D" stroke-width="1.4"/><circle cx="12" cy="13" r="6.5" fill="${c}" stroke="#120F0D" stroke-width="1.6"/><circle cx="9.8" cy="12.5" r="1.2" fill="#120F0D"/><circle cx="14.2" cy="12.5" r="1.2" fill="#120F0D"/><path d="M10.5 15.5 Q12 17 13.5 15.5" fill="none" stroke="#120F0D" stroke-width="1.3"/></svg>`;
      case "dep-to-ong":
        return `<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="6" ry="9" fill="${c}" stroke="#120F0D" stroke-width="1.6"/><circle cx="10" cy="8" r="1" fill="#120F0D"/><circle cx="14" cy="8" r="1" fill="#120F0D"/><circle cx="12" cy="11" r="1" fill="#120F0D"/><circle cx="10" cy="14" r="1" fill="#120F0D"/><circle cx="14" cy="14" r="1" fill="#120F0D"/></svg>`;
      case "chuot-tien":
      default:
        return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="7" r="3" fill="${c}" stroke="#120F0D" stroke-width="1.4"/><circle cx="17" cy="7" r="3" fill="${c}" stroke="#120F0D" stroke-width="1.4"/><circle cx="12" cy="13" r="6" fill="${c}" stroke="#120F0D" stroke-width="1.6"/><circle cx="10" cy="12" r="1" fill="#120F0D"/><circle cx="14" cy="12" r="1" fill="#120F0D"/><circle cx="12" cy="14.6" r="1.4" fill="#F5C542"/></svg>`;
    }
  }

  // Perimeter coordinate for 36 tiles on 10x10 CSS grid (1-indexed)
  function tileGridPos(index) {
    if (index >= 0 && index <= 9) {
      // Bottom row: 0 bottom-right (10,10) -> 9 bottom-left (10,1)
      return { row: 10, col: 10 - index };
    }
    if (index >= 10 && index <= 18) {
      // Left col: 10 (9,1) -> 18 top-left (1,1)
      return { row: 10 - (index - 9), col: 1 };
    }
    if (index >= 19 && index <= 27) {
      // Top row: 19 (1,2) -> 27 top-right (1,10)
      return { row: 1, col: index - 17 };
    }
    // Right col: 28 (2,10) -> 35 (9,10)
    return { row: index - 26, col: 10 };
  }

  function el(tag, attrs, text) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === "className") node.className = v;
        else node.setAttribute(k, v === true ? "" : String(v));
      }
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function playerColor(player, idx) {
    const t = DATA.TOKENS[idx % DATA.TOKENS.length];
    if (player && player.tokenId) {
      const found = DATA.TOKENS.find((tk) => tk.id === player.tokenId);
      if (found) return found.color;
    }
    return t ? t.color : "#E8743B";
  }

  function tokenIdForPlayer(player, idx) {
    if (player && player.tokenId) return player.tokenId;
    return DATA.TOKENS[idx % DATA.TOKENS.length].id;
  }

  function renderHousesBar(count) {
    const bar = el("div", { className: "dgh-tile-houses" });
    if (count === 5) {
      bar.appendChild(el("span", { className: "dgh-storefront-dot", title: "Mặt tiền (5)" }));
    } else if (count > 0) {
      for (let i = 0; i < count; i += 1) {
        bar.appendChild(el("span", { className: "dgh-house-dot", title: `${count} căn nhà` }));
      }
    }
    return bar;
  }

  function openManageModal(container, viewState, viewerId, legalActions, onAction, rerender) {
    const st = getUIState(container);
    const props = viewState.properties || {};
    const myTiles = DATA.TILES.filter(
      (t) => props[t.index] && props[t.index].ownerId === viewerId
    );

    const backdrop = el("div", { className: "dgh-modal-backdrop" });
    const modal = el("div", { className: "dgh-modal" });
    modal.appendChild(el("div", { className: "dgh-panel-title" }, "Quản lý nhà đất của bạn"));

    if (myTiles.length === 0) {
      modal.appendChild(el("div", null, "Bạn chưa sở hữu ô đất nào."));
    } else {
      const list = el("div", { className: "dgh-prop-list" });
      for (const tile of myTiles) {
        const p = props[tile.index];
        const row = el("div", { className: "dgh-prop-row" });
        const info = el("div", null);
        const housesTxt = p.houses === 5 ? "Mặt tiền" : `${p.houses || 0} nhà`;
        info.appendChild(el("div", { style: "font-weight:800;font-size:0.86rem;" }, tile.name));
        info.appendChild(
          el(
            "div",
            { style: "font-size:0.74rem;opacity:0.8;" },
            `${p.mortgaged ? "Đang thế chấp" : housesTxt} · Giá ${tile.price} xu`
          )
        );
        row.appendChild(info);

        const acts = el("div", { style: "display:flex;gap:4px;flex-wrap:wrap;" });
        const canBuild = legalActions.some(
          (a) => a.type === "build_house" && Number(a.tileIndex) === tile.index
        );
        const canSell = legalActions.some(
          (a) => a.type === "sell_house" && Number(a.tileIndex) === tile.index
        );
        const canMort = legalActions.some(
          (a) => a.type === "mortgage" && Number(a.tileIndex) === tile.index
        );
        const canUnmort = legalActions.some(
          (a) => a.type === "unmortgage" && Number(a.tileIndex) === tile.index
        );

        if (canBuild) {
          const b = el("button", { type: "button", className: "dgh-chip-btn is-active" }, "+Nhà");
          b.addEventListener("click", () => {
            onAction({ type: "build_house", playerId: viewerId, tileIndex: tile.index });
            playTone(587, 0.12, st.muted);
          });
          acts.appendChild(b);
        }
        if (canSell) {
          const b = el("button", { type: "button", className: "dgh-chip-btn" }, "−Nhà");
          b.addEventListener("click", () => {
            onAction({ type: "sell_house", playerId: viewerId, tileIndex: tile.index });
          });
          acts.appendChild(b);
        }
        if (canMort) {
          const b = el("button", { type: "button", className: "dgh-chip-btn" }, "Thế chấp");
          b.addEventListener("click", () => {
            onAction({ type: "mortgage", playerId: viewerId, tileIndex: tile.index });
          });
          acts.appendChild(b);
        }
        if (canUnmort) {
          const b = el("button", { type: "button", className: "dgh-chip-btn is-active" }, "Chuộc");
          b.addEventListener("click", () => {
            onAction({ type: "unmortgage", playerId: viewerId, tileIndex: tile.index });
          });
          acts.appendChild(b);
        }
        row.appendChild(acts);
        list.appendChild(row);
      }
      modal.appendChild(list);
    }

    const closeBtn = el("button", { type: "button", className: "dgh-btn dgh-btn--gold" }, "Đóng");
    closeBtn.addEventListener("click", () => {
      st.modal = null;
      rerender();
    });
    modal.appendChild(closeBtn);
    backdrop.appendChild(modal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) {
        st.modal = null;
        rerender();
      }
    });
    return backdrop;
  }

  function openTradeModal(container, viewState, viewerId, onAction, rerender) {
    const st = getUIState(container);
    const props = viewState.properties || {};
    const me = (viewState.players || []).find((p) => p.id === viewerId);
    const others = (viewState.players || []).filter((p) => !p.bankrupt && p.id !== viewerId);

    const backdrop = el("div", { className: "dgh-modal-backdrop" });
    const modal = el("div", { className: "dgh-modal" });
    modal.appendChild(el("div", { className: "dgh-panel-title" }, "Đề nghị giao dịch"));

    if (!me || others.length === 0) {
      modal.appendChild(el("div", null, "Không có đối thủ để giao dịch."));
    } else {
      const targetWrap = el("label", { className: "dgh-field" }, "Chọn người giao dịch:");
      const targetSel = el("select");
      for (const o of others) {
        targetSel.appendChild(el("option", { value: o.id }, `${o.name} (${o.cash} xu)`));
      }
      targetWrap.appendChild(targetSel);
      modal.appendChild(targetWrap);

      const giveCashWrap = el("label", { className: "dgh-field" }, "Xu bạn trả:");
      const giveCashInput = el("input", { type: "number", min: "0", max: String(me.cash), value: "0" });
      giveCashWrap.appendChild(giveCashInput);
      modal.appendChild(giveCashWrap);

      const wantCashWrap = el("label", { className: "dgh-field" }, "Xu bạn muốn nhận:");
      const wantCashInput = el("input", { type: "number", min: "0", value: "0" });
      wantCashWrap.appendChild(wantCashInput);
      modal.appendChild(wantCashWrap);

      const mySellable = DATA.TILES.filter(
        (t) => props[t.index] && props[t.index].ownerId === viewerId && !props[t.index].houses
      );
      const giveTileWrap = el("label", { className: "dgh-field" }, "Đất bạn đưa:");
      const giveTileSel = el("select");
      giveTileSel.appendChild(el("option", { value: "" }, "— Không —"));
      for (const t of mySellable) {
        giveTileSel.appendChild(el("option", { value: String(t.index) }, t.name));
      }
      giveTileWrap.appendChild(giveTileSel);
      modal.appendChild(giveTileWrap);

      const wantTileWrap = el("label", { className: "dgh-field" }, "Đất bạn muốn lấy:");
      const wantTileSel = el("select");
      function refreshWantTiles() {
        wantTileSel.innerHTML = "";
        wantTileSel.appendChild(el("option", { value: "" }, "— Không —"));
        const tid = targetSel.value;
        const theirTiles = DATA.TILES.filter(
          (t) => props[t.index] && props[t.index].ownerId === tid && !props[t.index].houses
        );
        for (const t of theirTiles) {
          wantTileSel.appendChild(el("option", { value: String(t.index) }, t.name));
        }
      }
      refreshWantTiles();
      targetSel.addEventListener("change", refreshWantTiles);
      wantTileWrap.appendChild(wantTileSel);
      modal.appendChild(wantTileWrap);

      const sendBtn = el("button", { type: "button", className: "dgh-btn dgh-btn--primary" }, "Gửi đề nghị");
      sendBtn.addEventListener("click", () => {
        const giveTiles = giveTileSel.value ? [Number(giveTileSel.value)] : [];
        const wantTiles = wantTileSel.value ? [Number(wantTileSel.value)] : [];
        const giveCash = Math.max(0, Math.floor(Number(giveCashInput.value) || 0));
        const wantCash = Math.max(0, Math.floor(Number(wantCashInput.value) || 0));
        onAction({
          type: "propose_trade",
          playerId: viewerId,
          toPlayerId: targetSel.value,
          giveTiles,
          giveCash,
          wantTiles,
          wantCash,
          giveJailCards: 0,
          wantJailCards: 0
        });
        st.modal = null;
        rerender();
      });
      modal.appendChild(sendBtn);
    }

    const closeBtn = el("button", { type: "button", className: "dgh-btn" }, "Hủy");
    closeBtn.addEventListener("click", () => {
      st.modal = null;
      rerender();
    });
    modal.appendChild(closeBtn);
    backdrop.appendChild(modal);
    return backdrop;
  }

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    const options = opts || {};
    const onAction = typeof options.onAction === "function" ? options.onAction : null;
    const legalActions = Array.isArray(options.legalActions) ? options.legalActions : [];
    const isSpectator = Boolean(options.isSpectator);
    const viewerId = String(options.playerId || viewState.viewerId || "");
    const canAct = !isSpectator && Boolean(onAction) && legalActions.length > 0;
    const st = getUIState(container);

    // Auto-fit zoom on narrow mobile viewports once
    if (!st.autoFitted && typeof container.clientWidth === "number" && container.clientWidth > 0 && container.clientWidth < 500) {
      st.zoom = Math.max(0.5, Math.min(1, Number(((container.clientWidth - 28) / 660).toFixed(2))));
      st.autoFitted = true;
    }

    const diceArr = Array.isArray(viewState.lastDice) ? viewState.lastDice : [0, 0];
    const diceKey = `${viewState.turnNumber || 0}:${diceArr[0]}:${diceArr[1]}`;
    const justRolled = diceKey !== st.lastDiceKey && diceArr[0] > 0;
    if (justRolled) {
      st.lastDiceKey = diceKey;
      playTone(440, 0.08, st.muted);
    }

    const rerender = () => render(container, viewState, options);
    container.innerHTML = "";

    const rootEl = el("div", { className: "dgh-root" });
    const players = Array.isArray(viewState.players) ? viewState.players : [];
    const props = viewState.properties || {};

    // Top toolbar
    const toolbar = el("div", { className: "dgh-toolbar" });
    const leftTools = el("div", { className: "dgh-toolbar-group" });
    leftTools.appendChild(
      el("span", { className: "dgh-bank-pill" }, `Ngân hàng: ${viewState.bankCash || 0} xu`)
    );
    leftTools.appendChild(
      el("span", { className: "dgh-bank-pill" }, `Lượt ${viewState.turnNumber || 1}`)
    );
    toolbar.appendChild(leftTools);

    const rightTools = el("div", { className: "dgh-toolbar-group" });
    const zoomOut = el("button", { type: "button", className: "dgh-chip-btn", "aria-label": "Thu nhỏ" }, "−");
    zoomOut.addEventListener("click", () => {
      st.zoom = Math.max(0.45, Number((st.zoom - 0.1).toFixed(2)));
      rerender();
    });
    const zoomFit = el("button", { type: "button", className: "dgh-chip-btn" }, "Vừa màn");
    zoomFit.addEventListener("click", () => {
      const w = container.clientWidth || 680;
      st.zoom = Math.max(0.48, Math.min(1, Number(((w - 28) / 660).toFixed(2))));
      rerender();
    });
    const zoomIn = el("button", { type: "button", className: "dgh-chip-btn", "aria-label": "Phóng to" }, "+");
    zoomIn.addEventListener("click", () => {
      st.zoom = Math.min(1.3, Number((st.zoom + 0.1).toFixed(2)));
      rerender();
    });
    const tiltBtn = el(
      "button",
      { type: "button", className: `dgh-chip-btn${st.tilted ? " is-active" : ""}` },
      "Nghiêng 3D"
    );
    tiltBtn.addEventListener("click", () => {
      st.tilted = !st.tilted;
      rerender();
    });
    const muteBtn = el(
      "button",
      { type: "button", className: `dgh-chip-btn${st.muted ? " is-active" : ""}` },
      st.muted ? "Bật tiếng" : "Tắt tiếng"
    );
    muteBtn.addEventListener("click", () => {
      st.muted = !st.muted;
      rerender();
    });
    rightTools.appendChild(zoomOut);
    rightTools.appendChild(zoomFit);
    rightTools.appendChild(zoomIn);
    rightTools.appendChild(tiltBtn);
    rightTools.appendChild(muteBtn);
    toolbar.appendChild(rightTools);
    rootEl.appendChild(toolbar);

    // Main layout
    const layout = el("div", { className: "dgh-layout" });

    // Board viewport
    const viewport = el("div", { className: "dgh-board-viewport" });
    const stage = el("div", { className: `dgh-board-stage${st.tilted ? " is-tilted" : ""}` });
    const zoomWrap = el("div", {
      className: "dgh-board-zoom-wrap",
      style: `transform: scale(${st.zoom}); width: 660px; height: ${Math.round(660 * st.zoom)}px;`
    });
    const board = el("div", { className: "dgh-board", role: "grid", "aria-label": "Bàn cờ Đại Gia Hẻm" });

    // Build player token buckets per tile
    const tokensByTile = {};
    players.forEach((p, idx) => {
      if (p.bankrupt) return;
      const pos = Number(p.position) || 0;
      if (!tokensByTile[pos]) tokensByTile[pos] = [];
      tokensByTile[pos].push({ player: p, idx });
    });

    // Render 36 perimeter tiles
    for (let i = 0; i < DATA.TILES.length; i += 1) {
      const tile = DATA.TILES[i];
      const gp = tileGridPos(i);
      const pState = props[i];
      const isCorner = tile.type === "go" || tile.type === "jail" || tile.type === "parking" || tile.type === "go_to_jail";
      const cls = [
        "dgh-tile",
        isCorner ? "is-corner" : "",
        tile.type === "card" ? "is-card" : "",
        tile.type === "tax" ? "is-tax" : "",
        tile.type === "station" ? "is-station" : "",
        tile.type === "utility" ? "is-utility" : "",
        pState && pState.mortgaged ? "is-mortgaged" : "",
        st.selectedTile === i ? "is-selected" : ""
      ]
        .filter(Boolean)
        .join(" ");

      const tileEl = el("div", {
        className: cls,
        style: `grid-row: ${gp.row}; grid-column: ${gp.col};`,
        title: tile.name
      });

      if (tile.group) {
        const bar = el("div", { className: `dgh-tile-bar dgh-group-${tile.group}` });
        if (pState && pState.houses > 0) {
          bar.appendChild(renderHousesBar(pState.houses));
        }
        tileEl.appendChild(bar);
      }

      tileEl.appendChild(el("div", { className: "dgh-tile-name" }, tile.name));

      if (tile.price) {
        tileEl.appendChild(el("div", { className: "dgh-tile-price" }, `${tile.price}đ`));
      } else if (tile.amount) {
        tileEl.appendChild(el("div", { className: "dgh-tile-price" }, `-${tile.amount}`));
      }

      if (pState && pState.ownerId) {
        const ownerIdx = players.findIndex((pl) => pl.id === pState.ownerId);
        const owner = players[ownerIdx];
        if (owner) {
          tileEl.appendChild(
            el("span", {
              className: "dgh-tile-owner",
              style: `background:${playerColor(owner, ownerIdx)};`,
              title: `Chủ: ${owner.name}`
            })
          );
        }
      }

      if (pState && pState.mortgaged) {
        tileEl.appendChild(el("span", { className: "dgh-tile-mort-badge" }, "TC"));
      }

      const tList = tokensByTile[i];
      if (tList && tList.length > 0) {
        const tWrap = el("div", { className: "dgh-tile-tokens" });
        for (const item of tList) {
          const badge = el("div", {
            className: "dgh-token-wrap",
            style: `border-color:${playerColor(item.player, item.idx)};`,
            title: item.player.name
          });
          badge.innerHTML = renderTokenSVG(
            tokenIdForPlayer(item.player, item.idx),
            playerColor(item.player, item.idx)
          );
          tWrap.appendChild(badge);
        }
        tileEl.appendChild(tWrap);
      }

      tileEl.addEventListener("click", () => {
        st.selectedTile = i;
        rerender();
      });

      board.appendChild(tileEl);
    }

    // Center hub
    const center = el("div", { className: "dgh-center" });
    const lights = el("div", { className: "dgh-string-lights" });
    for (let b = 0; b < 9; b += 1) lights.appendChild(el("span", { className: "dgh-bulb" }));
    center.appendChild(lights);

    const header = el("div", { className: "dgh-center-header" });
    header.appendChild(el("div", { className: "dgh-center-logo" }, "ĐẠI GIA HẺM"));
    const curPlayer = players.find((p) => p.id === viewState.currentPlayerId);
    header.appendChild(
      el(
        "div",
        { className: "dgh-center-sub" },
        viewState.phase === "over"
          ? "Ván đấu đã kết thúc!"
          : curPlayer
          ? `Đến lượt: ${curPlayer.name}`
          : "Đang chờ..."
      )
    );
    center.appendChild(header);

    // Dice
    const diceRow = el("div", { className: "dgh-dice-area" });
    for (let d = 0; d < 2; d += 1) {
      const die = el(
        "div",
        { className: `dgh-die${justRolled ? " is-rolling" : ""}` },
        diceArr[d] > 0 ? String(diceArr[d]) : "🎲"
      );
      diceRow.appendChild(die);
    }
    center.appendChild(diceRow);

    // Active phase banner (auction / trade / debt)
    if (viewState.phase === "auction" && viewState.auction) {
      const t = DATA.TILES[viewState.auction.tileIndex];
      center.appendChild(
        el(
          "div",
          { className: "dgh-center-banner" },
          `Đấu giá ${t ? t.name : ""} · Giá hiện tại: ${viewState.auction.currentBid} xu`
        )
      );
    } else if (viewState.phase === "trade" && viewState.pendingTrade) {
      const from = players.find((p) => p.id === viewState.pendingTrade.fromPlayerId);
      const to = players.find((p) => p.id === viewState.pendingTrade.toPlayerId);
      center.appendChild(
        el(
          "div",
          { className: "dgh-center-banner" },
          `Giao dịch: ${from ? from.name : ""} → ${to ? to.name : ""}`
        )
      );
    } else if (viewState.phase === "debt" && viewState.debt) {
      center.appendChild(
        el(
          "div",
          { className: "dgh-center-banner", style: "border-color:#C83E37;" },
          `Đang nợ ${viewState.debt.amount} xu — cần trả nợ hoặc phá sản`
        )
      );
    }

    // Event log
    const logBox = el("div", { className: "dgh-center-log" });
    const logs = Array.isArray(viewState.log) ? viewState.log.slice(-12).reverse() : [];
    if (logs.length === 0) {
      logBox.appendChild(el("div", { className: "dgh-log-line" }, "Chào mừng tới khu hẻm Sài Gòn!"));
    } else {
      for (const entry of logs) {
        logBox.appendChild(el("div", { className: "dgh-log-line" }, entry.text || String(entry)));
      }
    }
    center.appendChild(logBox);
    board.appendChild(center);

    zoomWrap.appendChild(board);
    stage.appendChild(zoomWrap);
    viewport.appendChild(stage);
    layout.appendChild(viewport);

    // Side panel: Assets + Selected Tile
    const side = el("div", { className: "dgh-side" });

    // Players assets
    const pPanel = el("div", { className: "dgh-panel" });
    pPanel.appendChild(el("div", { className: "dgh-panel-title" }, "Tài sản người chơi"));
    players.forEach((p, idx) => {
      const isTurn = p.id === viewState.currentPlayerId && viewState.phase !== "over";
      const card = el("div", {
        className: `dgh-player-card${isTurn ? " is-turn" : ""}${p.bankrupt ? " is-bankrupt" : ""}`
      });
      const top = el("div", { className: "dgh-player-top" });
      const nw = el("div", { className: "dgh-player-name-wrap" });
      nw.appendChild(
        el("span", { className: "dgh-player-dot", style: `background:${playerColor(p, idx)};` })
      );
      nw.appendChild(el("span", { className: "dgh-player-name" }, p.name));
      if (p.tempBot) {
        nw.appendChild(el("span", { className: "dgh-bot-badge is-temp" }, "BOT (tạm thay)"));
      } else if (p.isBot) {
        nw.appendChild(el("span", { className: "dgh-bot-badge" }, "BOT"));
      }
      top.appendChild(nw);
      top.appendChild(el("span", { className: "dgh-player-cash" }, `${p.cash} xu`));
      card.appendChild(top);

      const ownedCount = Object.values(props).filter((pr) => pr && pr.ownerId === p.id).length;
      const meta = el("div", { className: "dgh-player-meta" });
      meta.appendChild(el("span", null, `Đất: ${ownedCount}`));
      if (p.inJail) meta.appendChild(el("span", { style: "color:#E8743B;font-weight:800;" }, "Đồn phạt"));
      if ((p.jailFreeCards || 0) > 0) meta.appendChild(el("span", null, `Thẻ miễn phạt: ${p.jailFreeCards}`));
      if (p.bankrupt) meta.appendChild(el("span", { style: "color:#C83E37;" }, "Phá sản"));
      card.appendChild(meta);
      pPanel.appendChild(card);
    });
    side.appendChild(pPanel);

    // Selected tile details
    const selTile = DATA.TILES[st.selectedTile] || DATA.TILES[0];
    const tPanel = el("div", { className: "dgh-panel" });
    tPanel.appendChild(el("div", { className: "dgh-panel-title" }, selTile.name));
    const selProp = props[selTile.index];
    if (selTile.type === "property") {
      tPanel.appendChild(el("div", { style: "font-size:0.8rem;" }, `Giá mua: ${selTile.price} xu · Xây nhà: ${selTile.houseCost} xu · Thế chấp: ${selTile.mortgage} xu`));
      tPanel.appendChild(
        el(
          "div",
          { style: "font-size:0.76rem;opacity:0.85;" },
          `Tiền thuê: [${selTile.rent.join(" / ")}]`
        )
      );
    } else if (selTile.type === "station") {
      tPanel.appendChild(el("div", { style: "font-size:0.8rem;" }, `Bến xe: ${selTile.price} xu · Thuê: 25 / 50 / 100 / 200`));
    } else if (selTile.type === "utility") {
      tPanel.appendChild(el("div", { style: "font-size:0.8rem;" }, `Tiện ích: ${selTile.price} xu · Thuê: 4× / 10× xúc xắc`));
    } else {
      tPanel.appendChild(el("div", { style: "font-size:0.8rem;opacity:0.85;" }, selTile.type === "tax" ? `Nộp thuế ${selTile.amount} xu` : "Ô sự kiện hẻm phố"));
    }
    if (selProp && selProp.ownerId) {
      const ow = players.find((p) => p.id === selProp.ownerId);
      tPanel.appendChild(el("div", { style: "font-size:0.78rem;color:#F5C542;font-weight:700;" }, `Chủ sở hữu: ${ow ? ow.name : selProp.ownerId}`));
    }
    side.appendChild(tPanel);

    layout.appendChild(side);
    rootEl.appendChild(layout);

    // Sticky bottom action bar (always accessible on 375px mobile)
    if (!isSpectator && viewState.phase !== "over") {
      const bar = el("div", { className: "dgh-sticky-bar" });
      const byType = (t) => legalActions.filter((a) => a.type === t);

      if (byType("roll").length > 0) {
        const b = el("button", { type: "button", className: "dgh-btn dgh-btn--primary" }, "🎲 Đổ xúc xắc");
        b.disabled = !canAct;
        b.addEventListener("click", () => onAction({ type: "roll", playerId: viewerId }));
        bar.appendChild(b);
      }
      if (byType("roll_jail").length > 0) {
        const b = el("button", { type: "button", className: "dgh-btn dgh-btn--primary" }, "🎲 Đổ đôi ra đồn");
        b.addEventListener("click", () => onAction({ type: "roll_jail", playerId: viewerId }));
        bar.appendChild(b);
      }
      if (byType("pay_jail").length > 0) {
        const b = el("button", { type: "button", className: "dgh-btn dgh-btn--gold" }, `Nộp phạt (${DATA.JAIL_FINE} xu)`);
        b.addEventListener("click", () => onAction({ type: "pay_jail", playerId: viewerId }));
        bar.appendChild(b);
      }
      if (byType("use_jail_card").length > 0) {
        const b = el("button", { type: "button", className: "dgh-btn dgh-btn--green" }, "Dùng thẻ miễn phạt");
        b.addEventListener("click", () => onAction({ type: "use_jail_card", playerId: viewerId }));
        bar.appendChild(b);
      }
      if (byType("buy").length > 0) {
        const act = byType("buy")[0];
        const tile = DATA.TILES[act.tileIndex];
        const b = el(
          "button",
          { type: "button", className: "dgh-btn dgh-btn--green" },
          `Mua ${tile ? tile.name : ""} (${tile ? tile.price : ""} xu)`
        );
        b.addEventListener("click", () => {
          onAction(act);
          playTone(660, 0.14, st.muted);
        });
        bar.appendChild(b);
      }
      if (byType("decline_buy").length > 0) {
        const act = byType("decline_buy")[0];
        const b = el("button", { type: "button", className: "dgh-btn" }, "Bỏ qua / Đấu giá");
        b.addEventListener("click", () => onAction(act));
        bar.appendChild(b);
      }
      for (const bidAct of byType("bid")) {
        const b = el("button", { type: "button", className: "dgh-btn dgh-btn--gold" }, `Trả ${bidAct.amount} xu`);
        b.addEventListener("click", () => onAction(bidAct));
        bar.appendChild(b);
      }
      if (byType("pass_bid").length > 0) {
        const b = el("button", { type: "button", className: "dgh-btn" }, "Bỏ đấu giá");
        b.addEventListener("click", () => onAction({ type: "pass_bid", playerId: viewerId }));
        bar.appendChild(b);
      }
      if (byType("accept_trade").length > 0) {
        const b = el("button", { type: "button", className: "dgh-btn dgh-btn--green" }, "Chấp nhận GD");
        b.addEventListener("click", () => onAction({ type: "accept_trade", playerId: viewerId }));
        bar.appendChild(b);
      }
      if (byType("decline_trade").length > 0) {
        const b = el("button", { type: "button", className: "dgh-btn dgh-btn--danger" }, "Từ chối GD");
        b.addEventListener("click", () => onAction({ type: "decline_trade", playerId: viewerId }));
        bar.appendChild(b);
      }
      if (byType("pay_debt").length > 0) {
        const b = el("button", { type: "button", className: "dgh-btn dgh-btn--green" }, "Trả nợ");
        b.addEventListener("click", () => onAction({ type: "pay_debt", playerId: viewerId }));
        bar.appendChild(b);
      }
      if (byType("declare_bankruptcy").length > 0) {
        const b = el("button", { type: "button", className: "dgh-btn dgh-btn--danger" }, "Phá sản");
        b.addEventListener("click", () => onAction({ type: "declare_bankruptcy", playerId: viewerId }));
        bar.appendChild(b);
      }
      if (byType("end_turn").length > 0) {
        const b = el("button", { type: "button", className: "dgh-btn dgh-btn--primary" }, "Hết lượt");
        b.addEventListener("click", () => onAction({ type: "end_turn", playerId: viewerId }));
        bar.appendChild(b);
      }

      // Property management & Trade popup triggers
      if (onAction) {
        const mBtn = el("button", { type: "button", className: "dgh-btn dgh-btn--gold" }, "Quản lý đất");
        mBtn.addEventListener("click", () => {
          st.modal = "manage";
          rerender();
        });
        bar.appendChild(mBtn);

        if (viewState.phase !== "trade" && viewState.phase !== "auction" && viewState.phase !== "debt") {
          const tBtn = el("button", { type: "button", className: "dgh-btn" }, "Giao dịch");
          tBtn.addEventListener("click", () => {
            st.modal = "trade";
            rerender();
          });
          bar.appendChild(tBtn);
        }
      }

      rootEl.appendChild(bar);
    }

    // Active modal
    if (st.modal === "manage") {
      rootEl.appendChild(openManageModal(container, viewState, viewerId, legalActions, onAction || (() => {}), rerender));
    } else if (st.modal === "trade") {
      rootEl.appendChild(openTradeModal(container, viewState, viewerId, onAction || (() => {}), rerender));
    }

    container.appendChild(rootEl);
    return rootEl;
  }

  return {
    render,
    renderTokenSVG,
    tileGridPos
  };
});
