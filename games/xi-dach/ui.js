(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["xi-dach"] = root.KOC.GameModules["xi-dach"] || {};
    root.KOC.GameModules["xi-dach"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["xi-dach"].rules;

  const DEFAULT_NOTICE = "Chip ảo, chỉ để giải trí — không có tiền thật, không nạp/rút, không quy đổi.";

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

  function renderCardsRow(cards, isRevealed, CardSVG) {
    const row = el("div", { className: "kc-seat-backs", style: "gap:4px;flex-wrap:wrap;" });
    if (isRevealed && Array.isArray(cards) && cards.length > 0) {
      for (const card of cards) {
        const wrap = el("div", { className: "kc-mini-back", style: "width:38px;height:54px;margin-left:0;" });
        if (CardSVG) wrap.innerHTML = CardSVG.renderCardFaceSVG(card);
        else wrap.textContent = card.id;
        row.appendChild(wrap);
      }
    } else {
      const count = Array.isArray(cards) ? cards.length : Number(cards) || 0;
      for (let i = 0; i < Math.min(5, count); i += 1) {
        const wrap = el("div", { className: "kc-mini-back" });
        if (CardSVG) wrap.innerHTML = CardSVG.renderCardBackSVG();
        row.appendChild(wrap);
      }
    }
    return row;
  }

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    container.innerHTML = "";

    const CardSVG = globalThis.KOC && globalThis.KOC.CardSVG;
    const CardChips = globalThis.KOC && globalThis.KOC.CardChips;
    const options = opts || {};
    const onAction = typeof options.onAction === "function" ? options.onAction : null;
    const legalActions = Array.isArray(options.legalActions) ? options.legalActions : [];
    const isSpectator = Boolean(options.isSpectator);
    const viewerId = String(options.playerId || viewState.viewerId || "");
    const canAct = !isSpectator && legalActions.length > 0 && Boolean(onAction);

    const table = el("div", { className: "kc-table" });
    table.appendChild(
      el("div", { className: "kc-notice" }, (CardChips && CardChips.NOTICE_TEXT) || DEFAULT_NOTICE)
    );

    const players = Array.isArray(viewState.players) ? viewState.players : [];
    const opponents = players.filter((p) => String(p.id) !== viewerId || isSpectator);
    const revealedHands = viewState.revealedHands || {};

    // Opponents / Dealer seats
    if (opponents.length > 0) {
      const oppRow = el("div", { className: "kc-opponents" });
      for (const opp of opponents) {
        const isTurn = String(opp.id) === String(viewState.currentPlayerId) && viewState.status === "playing";
        const seat = el("div", { className: `kc-seat${isTurn ? " is-turn" : ""}` });
        const nameText = opp.isDealer ? `👑 ${opp.name} (Cái)` : opp.name;
        seat.appendChild(el("div", { className: "kc-seat-name" }, nameText));

        const meta = el("div", { className: "kc-seat-meta" });
        meta.appendChild(el("span", null, `${opp.cardCount || 0} lá`));
        if (typeof opp.chips === "number") meta.appendChild(el("span", null, `• ${opp.chips} xu`));
        seat.appendChild(meta);

        const rHand = revealedHands[opp.id];
        seat.appendChild(renderCardsRow(rHand || opp.cardCount, Boolean(rHand), CardSVG));

        if (rHand) {
          const ev = rules.evaluateHand(rHand);
          seat.appendChild(el("div", { className: "kc-combo-preview" }, ev.label));
        } else if (opp.status === "standing" && !opp.isDealer) {
          seat.appendChild(el("span", { className: "kc-badge-pass", style: "background:#5FAF7A;color:#120F0D;" }, "Đã dằn"));
        }

        // Dealer single-check button
        const canCheckThis =
          canAct && legalActions.some((a) => a.type === "check" && String(a.targetId) === String(opp.id));
        if (canCheckThis) {
          const chkBtn = el(
            "button",
            {
              type: "button",
              className: "kc-btn kc-btn--sort",
              style: "min-height:44px;width:100%;margin-top:4px;font-size:0.8rem;"
            },
            "Xét bài"
          );
          chkBtn.addEventListener("click", () =>
            onAction({ type: "check", playerId: viewerId, targetId: opp.id })
          );
          seat.appendChild(chkBtn);
        }

        oppRow.appendChild(seat);
      }
      table.appendChild(oppRow);
    }

    // Center status
    const center = el("div", { className: "kc-center" });
    const statusText =
      (viewState.result && viewState.result.reason) ||
      (viewState.lastEvent && viewState.lastEvent.text) ||
      `Ván ${viewState.config ? viewState.config.roundNumber : 1} · Cược ${viewState.config ? viewState.config.baseBet : 50} xu`;
    center.appendChild(el("div", { className: "kc-status" }, statusText));

    if (viewState.status === "playing") {
      const current = players.find((p) => String(p.id) === String(viewState.currentPlayerId));
      if (current) {
        const phaseLabel = viewState.phase === "dealer" ? "Lượt nhà cái" : "Lượt nhà con";
        center.appendChild(
          el("div", { className: "kc-combo-preview", style: "color:#F5C542;" }, `${phaseLabel}: ${current.name}`)
        );
      }
    }
    table.appendChild(center);

    // Results table
    if (viewState.result && Array.isArray(viewState.result.rankings)) {
      const resList = el("div", { className: "kc-result-list" });
      for (const row of viewState.result.rankings) {
        const item = el("div", { className: "kc-result-row" });
        const roleTag = row.isDealer ? " (Cái)" : "";
        item.appendChild(
          el("span", null, `${row.name}${roleTag} — ${row.eval ? row.eval.label : ""}`)
        );
        const deltaStr = `${row.chipDelta >= 0 ? "+" : ""}${row.chipDelta} xu`;
        item.appendChild(
          el(
            "span",
            { className: row.chipDelta > 0 ? "kc-delta-pos" : row.chipDelta < 0 ? "kc-delta-neg" : "" },
            deltaStr
          )
        );
        resList.appendChild(item);
      }
      table.appendChild(resList);
    }

    // Player hand & controls
    const myHand = Array.isArray(viewState.myHand) ? viewState.myHand : [];
    if (!isSpectator && myHand.length > 0) {
      const me = players.find((p) => String(p.id) === viewerId);
      const handArea = el("div", { className: "kc-hand-area" });
      const ev = rules.evaluateHand(myHand);
      const role = me && me.isDealer ? " · Nhà cái" : "";
      handArea.appendChild(
        el("div", { className: "kc-combo-preview", style: "color:#F5C542;" }, `Bài của bạn${role}: ${ev.label}`)
      );

      const handScroll = el("div", { className: "kc-hand-scroll", style: "gap:6px;" });
      for (const card of myHand) {
        const wrap = el("div", {
          className: "kc-hand-card",
          style: "margin-left:0;cursor:default;"
        });
        if (CardSVG) wrap.innerHTML = CardSVG.renderCardFaceSVG(card);
        else wrap.textContent = card.id;
        handScroll.appendChild(wrap);
      }
      handArea.appendChild(handScroll);

      const controls = el("div", { className: "kc-controls" });
      const canHit = canAct && legalActions.some((a) => a.type === "hit");
      const canStand = canAct && legalActions.some((a) => a.type === "stand");
      const canCheckAll = canAct && legalActions.some((a) => a.type === "checkAll");

      const hitBtn = el("button", { type: "button", className: "kc-btn kc-btn--play" }, "Rút");
      hitBtn.disabled = !canHit;
      hitBtn.addEventListener("click", () => onAction && onAction({ type: "hit", playerId: viewerId }));
      controls.appendChild(hitBtn);

      const standBtn = el("button", { type: "button", className: "kc-btn kc-btn--pass" }, "Dằn");
      standBtn.disabled = !canStand;
      standBtn.addEventListener("click", () => onAction && onAction({ type: "stand", playerId: viewerId }));
      controls.appendChild(standBtn);

      if (me && me.isDealer) {
        const checkAllBtn = el(
          "button",
          { type: "button", className: "kc-btn kc-btn--sort" },
          "Xét bài"
        );
        checkAllBtn.disabled = !canCheckAll;
        checkAllBtn.addEventListener("click", () =>
          onAction && onAction({ type: "checkAll", playerId: viewerId })
        );
        controls.appendChild(checkAllBtn);
      }

      handArea.appendChild(controls);
      table.appendChild(handArea);
    }

    container.appendChild(table);
    return table;
  }

  return { render };
});
