(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["cat-te"] = root.KOC.GameModules["cat-te"] || {};
    root.KOC.GameModules["cat-te"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["cat-te"].rules;

  const uiStateMap = new WeakMap();

  function getUIState(container) {
    let st = uiStateMap.get(container);
    if (!st) {
      st = {
        selectedCardId: null,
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
    const turnKey = String(viewState.turnCount || 0) + ":" + String(viewState.currentPlayerId || "");

    const hand = rules.sortCards(Array.isArray(viewState.myHand) ? viewState.myHand : []);
    if (st.selectedCardId && !hand.some((c) => c.id === st.selectedCardId)) {
      st.selectedCardId = null;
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

    // Round tracker: Vòng 1..6
    const roundBar = el("div", {
      style: "display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin:6px 0;"
    });
    for (let r = 1; r <= 6; r += 1) {
      const active = viewState.round === r && viewState.status !== "finished";
      const done = viewState.round > r || viewState.status === "finished";
      const label = r === 5 ? "V5 Chưng" : r === 6 ? "V6 Tới" : "Vòng " + r;
      roundBar.appendChild(
        el(
          "span",
          {
            style:
              "padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;border:2px solid #1E1610;" +
              (active
                ? "background:#F5C542;color:#1E1610;"
                : done
                  ? "background:#3D5A45;color:#F6EBDA;"
                  : "background:#2A241F;color:#CBB28D;")
          },
          label
        )
      );
    }
    table.appendChild(roundBar);

    // Opponents
    const oppRow = el("div", { className: "kc-opponents" });
    for (const p of players) {
      if (String(p.id) === viewerId && !isSpectator) continue;
      const isTurn = viewState.status !== "finished" && String(p.id) === String(viewState.currentPlayerId);
      const seat = el("div", {
        className: "kc-seat" + (isTurn ? " is-turn" : "") + (p.eliminated ? " is-passed" : "")
      });
      seat.appendChild(el("div", { className: "kc-seat-name" }, p.name));
      const meta = el("div", { className: "kc-seat-meta" });
      meta.appendChild(el("span", null, (p.cardCount || 0) + " lá"));
      meta.appendChild(el("span", null, "• Thắng " + (p.roundWins || 0)));
      if (typeof p.chips === "number") meta.appendChild(el("span", null, "• " + p.chips + " xu"));
      if (p.eliminated) meta.appendChild(el("span", { className: "kc-badge-pass" }, "Chết"));
      seat.appendChild(meta);
      oppRow.appendChild(seat);
    }
    table.appendChild(oppRow);

    // Center trick display
    const center = el("div", { className: "kc-center" });
    const trick = Array.isArray(viewState.currentTrick) ? viewState.currentTrick : [];
    if (trick.length > 0) {
      const pile = el("div", { className: "kc-pile" });
      for (const play of trick) {
        const slot = el("div", {
          style: "display:flex;flex-direction:column;align-items:center;gap:2px;"
        });
        const cardWrap = el("div", { className: "kc-pile-card" });
        if (CardSVG) {
          cardWrap.innerHTML = play.card
            ? CardSVG.renderCardFaceSVG(play.card)
            : CardSVG.renderCardBackSVG();
        } else {
          cardWrap.textContent = play.card ? play.card.id : "Úp";
        }
        slot.appendChild(cardWrap);
        slot.appendChild(
          el(
            "span",
            { style: "font-size:11px;color:#F6EBDA;font-weight:700;" },
            play.playerName + (play.faceDown ? " (Úp)" : "")
          )
        );
        pile.appendChild(slot);
      }
      center.appendChild(pile);
    }
    const statusText = (viewState.lastEvent && viewState.lastEvent.text) || "Sẵn sàng vòng " + (viewState.round || 1);
    center.appendChild(el("div", { className: "kc-status" }, statusText));
    table.appendChild(center);

    // Results summary
    if (viewState.result && Array.isArray(viewState.result.rankings)) {
      const resList = el("div", { className: "kc-result-list" });
      for (const r of viewState.result.rankings) {
        const row = el("div", { className: "kc-result-row" });
        row.appendChild(
          el("span", null, r.rankLabel + " · " + r.name + " (thắng " + r.roundWins + " vòng)")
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
      const selectedBeatAction = st.selectedCardId
        ? legalActions.find((a) => a.cardId === st.selectedCardId && !a.faceDown)
        : null;
      const selectedFoldAction = st.selectedCardId
        ? legalActions.find((a) => a.cardId === st.selectedCardId && a.faceDown)
        : null;

      let hint = "";
      if (canAct) {
        if (trick.length === 0) hint = "Bạn đi đầu — chọn 1 lá rồi bấm Đè.";
        else if (!st.selectedCardId) hint = "Chọn 1 lá để Đè (cùng chất cao hơn) hoặc Úp.";
        else if (selectedBeatAction) hint = "Có thể Đè hoặc Úp lá này.";
        else if (selectedFoldAction) hint = "Lá này chỉ có thể Úp.";
      }
      if (hint) handArea.appendChild(el("div", { className: "kc-combo-preview" }, hint));

      const scroll = el("div", { className: "kc-hand-scroll" });
      for (const card of hand) {
        const isSel = st.selectedCardId === card.id;
        const canBeatWith = legalActions.some((a) => a.cardId === card.id && !a.faceDown);
        const btn = el("button", {
          type: "button",
          className: "kc-hand-card" + (isSel ? " is-selected" : ""),
          "aria-pressed": isSel ? "true" : "false",
          "aria-label": "Lá " + card.rank + " " + card.suit,
          style: canAct && canBeatWith ? "outline:2px solid #F5C542;outline-offset:1px;" : ""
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

      const controls = el("div", { className: "kc-controls" });
      const beatBtn = el(
        "button",
        { type: "button", className: "kc-btn kc-btn--play", style: "min-height:44px;min-width:96px;" },
        trick.length === 0 ? "Ra bài" : "Đè"
      );
      beatBtn.disabled = !(canAct && selectedBeatAction);
      beatBtn.addEventListener("click", () => {
        if (!onAction || !selectedBeatAction) return;
        st.selectedCardId = null;
        onAction(selectedBeatAction);
      });
      controls.appendChild(beatBtn);

      const foldBtn = el(
        "button",
        { type: "button", className: "kc-btn kc-btn--pass", style: "min-height:44px;min-width:96px;" },
        "Úp"
      );
      foldBtn.disabled = !(canAct && selectedFoldAction);
      foldBtn.addEventListener("click", () => {
        if (!onAction || !selectedFoldAction) return;
        st.selectedCardId = null;
        onAction(selectedFoldAction);
      });
      controls.appendChild(foldBtn);

      handArea.appendChild(controls);
      table.appendChild(handArea);
    }

    container.appendChild(table);
    return table;
  }

  return { render };
});
