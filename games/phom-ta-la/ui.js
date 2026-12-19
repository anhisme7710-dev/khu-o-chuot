(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["phom-ta-la"] = root.KOC.GameModules["phom-ta-la"] || {};
    root.KOC.GameModules["phom-ta-la"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["phom-ta-la"].rules;

  const uiStateMap = new WeakMap();

  function getUIState(container) {
    let st = uiStateMap.get(container);
    if (!st) {
      st = {
        selectedCardId: null,
        showPhomHint: true,
        sortMode: "rank",
        revealedTurnKey: null
      };
      uiStateMap.set(container, st);
    }
    return st;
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

  function formatDelta(val) {
    if (val > 0) return "+" + val + " xu";
    return String(val) + " xu";
  }

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    const CardSVG = globalThis.KOC && globalThis.KOC.CardSVG;
    const CardChips = globalThis.KOC && globalThis.KOC.CardChips;
    const options = opts || {};
    const onAction = typeof options.onAction === "function" ? options.onAction : null;
    const legalActions = Array.isArray(options.legalActions) ? options.legalActions : [];
    const isSpectator = Boolean(options.isSpectator);
    const isPassAndPlay = Boolean(options.isPassAndPlay);
    const viewerId = String(
      (isPassAndPlay && options.passAndPlayTurnPlayerId) ||
        options.playerId ||
        viewState.viewerId ||
        ""
    );
    const canAct = !isSpectator && legalActions.length > 0 && Boolean(onAction);
    const st = getUIState(container);

    const players = Array.isArray(viewState.players) ? viewState.players : [];
    const curPlayer = players.find((p) => String(p.id) === String(viewState.currentPlayerId));
    const me = players.find((p) => String(p.id) === viewerId);
    const turnKey = String(viewState.turnCount || 0) + ":" + String(viewState.currentPlayerId || "");

    const rawHand = Array.isArray(viewState.myHand) ? viewState.myHand : [];
    const hand = st.sortMode === "suit" ? rules.sortBySuit(rawHand) : rules.sortCards(rawHand);
    if (st.selectedCardId && !hand.some((c) => c.id === st.selectedCardId)) {
      st.selectedCardId = null;
    }

    const eatenSet = new Set(me && me.eatenCardIds ? me.eatenCardIds : []);
    const bestInfo = rules.findBestPhoms(hand, eatenSet);
    const hintIds = new Set();
    if (st.showPhomHint) {
      for (const p of bestInfo.phoms) {
        for (const c of p) hintIds.add(c.id);
      }
    }

    container.innerHTML = "";
    const table = el("div", { className: "kc-table" });

    // Notice pill
    table.appendChild(
      el(
        "div",
        { className: "kc-notice" },
        (CardChips && CardChips.NOTICE_TEXT) ||
          "Chip ảo, chỉ để giải trí — không có tiền thật, không nạp/rút, không quy đổi."
      )
    );

    // Pass-and-play privacy handoff
    if (isPassAndPlay && !isSpectator && viewState.status !== "finished" && curPlayer && st.revealedTurnKey !== turnKey) {
      const overlay = el("div", { className: "kc-handoff-overlay" });
      overlay.appendChild(el("div", { className: "kc-handoff-title" }, "Đến lượt " + curPlayer.name));
      overlay.appendChild(el("p", null, "Chuyển máy cho người chơi này trước khi xem bài."));
      const btn = el("button", { type: "button", className: "kc-btn kc-btn--play", style: "min-height:44px;" }, "Xem bài của tôi");
      btn.addEventListener("click", () => {
        st.revealedTurnKey = turnKey;
        render(container, viewState, opts);
      });
      overlay.appendChild(btn);
      table.appendChild(overlay);
      container.appendChild(table);
      return;
    }

    // Opponents
    const oppRow = el("div", { className: "kc-opponents" });
    for (const p of players) {
      if (String(p.id) === viewerId && !isSpectator) continue;
      const isTurn = viewState.status !== "finished" && String(p.id) === String(viewState.currentPlayerId);
      const seat = el("div", { className: "kc-seat" + (isTurn ? " is-turn" : "") });
      seat.appendChild(el("div", { className: "kc-seat-name" }, p.name));
      const meta = el("div", { className: "kc-seat-meta" });
      meta.appendChild(el("span", null, (p.cardCount || 0) + " lá"));
      meta.appendChild(el("span", null, "• Hạ " + (p.melds ? p.melds.length : 0)));
      if (typeof p.chips === "number") meta.appendChild(el("span", null, "• " + p.chips + " xu"));
      if (p.chay) meta.appendChild(el("span", { className: "kc-badge-pass" }, "Cháy"));
      seat.appendChild(meta);

      // Show opponent melds if any
      if (Array.isArray(p.melds) && p.melds.length > 0) {
        const meldText = p.melds
          .map((m) => m.map((c) => rules.cardLabel(c)).join(" "))
          .join(" | ");
        seat.appendChild(el("div", { style: "font-size:11px;color:#5EC47C;margin-top:2px;font-weight:700;" }, "Phỏm: " + meldText));
      }
      oppRow.appendChild(seat);
    }
    table.appendChild(oppRow);

    // Center deck + last discard
    const center = el("div", { className: "kc-center" });
    const pile = el("div", { className: "kc-pile", style: "gap:12px;" });

    const deckSlot = el("div", { style: "display:flex;flex-direction:column;align-items:center;gap:2px;" });
    const deckWrap = el("div", { className: "kc-pile-card" });
    if (CardSVG) deckWrap.innerHTML = CardSVG.renderCardBackSVG();
    else deckWrap.textContent = "Nọc";
    deckSlot.appendChild(deckWrap);
    deckSlot.appendChild(el("span", { style: "font-size:11px;color:#F6EBDA;font-weight:700;" }, "Nọc: " + (viewState.deckCount || 0)));
    pile.appendChild(deckSlot);

    if (viewState.lastDiscard && viewState.lastDiscard.card) {
      const eatSlot = el("div", { style: "display:flex;flex-direction:column;align-items:center;gap:2px;" });
      const eatWrap = el("div", { className: "kc-pile-card" });
      if (CardSVG) eatWrap.innerHTML = CardSVG.renderCardFaceSVG(viewState.lastDiscard.card);
      else eatWrap.textContent = viewState.lastDiscard.card.id;
      eatSlot.appendChild(eatWrap);
      eatSlot.appendChild(el("span", { style: "font-size:11px;color:#F5C542;font-weight:700;" }, "Vừa đánh"));
      pile.appendChild(eatSlot);
    }
    center.appendChild(pile);

    const statusText = (viewState.lastEvent && viewState.lastEvent.text) || "Pha: " + viewState.phase;
    center.appendChild(el("div", { className: "kc-status" }, statusText));
    table.appendChild(center);

    // Own melds
    if (me && Array.isArray(me.melds) && me.melds.length > 0) {
      const myMeldRow = el("div", {
        style: "text-align:center;font-size:12px;color:#5EC47C;font-weight:700;margin:4px 0;"
      }, "Phỏm đã hạ: " + me.melds.map((m) => m.map((c) => rules.cardLabel(c)).join(" ")).join(" | "));
      table.appendChild(myMeldRow);
    }

    // Results summary
    if (viewState.result && Array.isArray(viewState.result.rankings)) {
      const resList = el("div", { className: "kc-result-list" });
      for (const r of viewState.result.rankings) {
        const row = el("div", { className: "kc-result-row" });
        row.appendChild(
          el("span", null, r.rankLabel + " · " + r.name + " (" + r.deadwoodPoints + "đ rác)")
        );
        row.appendChild(
          el(
            "span",
            { className: r.chipDelta > 0 ? "kc-delta-pos" : r.chipDelta < 0 ? "kc-delta-neg" : "" },
            formatDelta(r.chipDelta)
          )
        );
        resList.appendChild(row);
      }
      table.appendChild(resList);
    }

    // Player hand & controls
    if (!isSpectator && hand.length > 0) {
      const handArea = el("div", { className: "kc-hand-area" });
      handArea.appendChild(
        el(
          "div",
          { className: "kc-combo-preview" },
          "Rác ước tính: " +
            bestInfo.deadwoodPoints +
            " điểm" +
            (bestInfo.phoms.length > 0 ? " · Gợi ý " + bestInfo.phoms.length + " phỏm" : "")
        )
      );

      const scroll = el("div", { className: "kc-hand-scroll" });
      for (const card of hand) {
        const isSel = st.selectedCardId === card.id;
        const inHint = hintIds.has(card.id);
        const btn = el("button", {
          type: "button",
          className: "kc-hand-card" + (isSel ? " is-selected" : ""),
          "aria-pressed": isSel ? "true" : "false",
          "aria-label": "Lá " + card.rank + " " + card.suit,
          style: inHint ? "outline:2px solid #5EC47C;outline-offset:1px;" : ""
        });
        if (CardSVG) btn.innerHTML = CardSVG.renderCardFaceSVG(card);
        else btn.textContent = card.id;
        btn.addEventListener("click", () => {
          st.selectedCardId = isSel ? null : card.id;
          render(container, viewState, opts);
        });
        scroll.appendChild(btn);
      }
      handArea.appendChild(scroll);

      const controls = el("div", { className: "kc-controls", style: "flex-wrap:wrap;gap:6px;" });

      const sortBtn = el(
        "button",
        { type: "button", className: "kc-btn kc-btn--sort", style: "min-height:44px;" },
        st.sortMode === "rank" ? "Xếp chất" : "Xếp số"
      );
      sortBtn.addEventListener("click", () => {
        st.sortMode = st.sortMode === "rank" ? "suit" : "rank";
        render(container, viewState, opts);
      });
      controls.appendChild(sortBtn);

      const hintBtn = el(
        "button",
        { type: "button", className: "kc-btn kc-btn--sort", style: "min-height:44px;" },
        st.showPhomHint ? "Ẩn gợi ý" : "Gợi ý phỏm"
      );
      hintBtn.addEventListener("click", () => {
        st.showPhomHint = !st.showPhomHint;
        render(container, viewState, opts);
      });
      controls.appendChild(hintBtn);

      const drawAction = legalActions.find((a) => a.type === "draw");
      if (drawAction) {
        const b = el("button", { type: "button", className: "kc-btn kc-btn--play", style: "min-height:44px;min-width:80px;" }, "Bốc");
        b.disabled = !canAct;
        b.addEventListener("click", () => onAction && onAction(drawAction));
        controls.appendChild(b);
      }

      const eatAction = legalActions.find((a) => a.type === "eat");
      if (eatAction) {
        const b = el("button", { type: "button", className: "kc-btn kc-btn--play", style: "min-height:44px;min-width:80px;background:#F5C542;color:#1E1610;" }, "Ăn");
        b.disabled = !canAct;
        b.addEventListener("click", () => onAction && onAction(eatAction));
        controls.appendChild(b);
      }

      const meldAction = legalActions.find((a) => a.type === "meld");
      if (meldAction) {
        const b = el("button", { type: "button", className: "kc-btn kc-btn--play", style: "min-height:44px;min-width:80px;" }, "Hạ phỏm");
        b.disabled = !canAct;
        b.addEventListener("click", () => onAction && onAction(meldAction));
        controls.appendChild(b);
      }

      const layoffAction = st.selectedCardId
        ? legalActions.find((a) => a.type === "layoff" && a.cardId === st.selectedCardId)
        : legalActions.find((a) => a.type === "layoff");
      if (layoffAction) {
        const b = el("button", { type: "button", className: "kc-btn kc-btn--play", style: "min-height:44px;min-width:80px;" }, "Gửi");
        b.disabled = !canAct;
        b.addEventListener("click", () => {
          st.selectedCardId = null;
          onAction && onAction(layoffAction);
        });
        controls.appendChild(b);
      }

      const skipAction = legalActions.find((a) => a.type === "skip");
      if (skipAction) {
        const b = el("button", { type: "button", className: "kc-btn kc-btn--pass", style: "min-height:44px;min-width:80px;" }, "Bỏ qua");
        b.disabled = !canAct;
        b.addEventListener("click", () => onAction && onAction(skipAction));
        controls.appendChild(b);
      }

      const discardAction = st.selectedCardId
        ? legalActions.find((a) => a.type === "discard" && a.cardId === st.selectedCardId)
        : null;
      if (legalActions.some((a) => a.type === "discard")) {
        const b = el("button", { type: "button", className: "kc-btn kc-btn--play", style: "min-height:44px;min-width:88px;" }, "Đánh");
        b.disabled = !(canAct && discardAction);
        b.addEventListener("click", () => {
          if (!discardAction) return;
          st.selectedCardId = null;
          onAction && onAction(discardAction);
        });
        controls.appendChild(b);
      }

      handArea.appendChild(controls);
      table.appendChild(handArea);
    }

    container.appendChild(table);
    return table;
  }

  return { render };
});
