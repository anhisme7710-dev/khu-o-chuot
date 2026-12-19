(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["ba-cao"] = root.KOC.GameModules["ba-cao"] || {};
    root.KOC.GameModules["ba-cao"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["ba-cao"].rules;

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

    // Opponent seats
    if (opponents.length > 0) {
      const oppRow = el("div", { className: "kc-opponents" });
      for (const opp of opponents) {
        const seat = el("div", {
          className: `kc-seat${opp.shownDown ? " is-turn" : ""}`
        });
        const nameText = opp.isDealer ? `👑 ${opp.name} (Cái)` : opp.name;
        seat.appendChild(el("div", { className: "kc-seat-name" }, nameText));

        const meta = el("div", { className: "kc-seat-meta" });
        meta.appendChild(el("span", null, opp.shownDown ? "Đã lật" : `Mở ${opp.revealedCount || 0}/3`));
        if (typeof opp.chips === "number") meta.appendChild(el("span", null, `• ${opp.chips} xu`));
        seat.appendChild(meta);

        const row = el("div", { className: "kc-seat-backs", style: "gap:4px;" });
        const rHand = revealedHands[opp.id];
        for (let i = 0; i < 3; i += 1) {
          if (rHand && rHand[i]) {
            const wrap = el("div", { className: "kc-mini-back", style: "width:38px;height:54px;margin-left:0;" });
            if (CardSVG) wrap.innerHTML = CardSVG.renderCardFaceSVG(rHand[i]);
            else wrap.textContent = rHand[i].id;
            row.appendChild(wrap);
          } else {
            const wrap = el("div", { className: "kc-mini-back", style: "margin-left:0;" });
            if (CardSVG) wrap.innerHTML = CardSVG.renderCardBackSVG();
            row.appendChild(wrap);
          }
        }
        seat.appendChild(row);

        if (rHand && rHand.length === 3) {
          const ev = rules.evaluateHand(rHand);
          seat.appendChild(el("div", { className: "kc-combo-preview" }, ev.label));
        }

        oppRow.appendChild(seat);
      }
      table.appendChild(oppRow);
    }

    // Center info
    const center = el("div", { className: "kc-center" });
    const modeLabel = viewState.config && viewState.config.mode === "chicken" ? "Chơi gà không cái" : "Có nhà cái";
    const statusText =
      (viewState.result && viewState.result.reason) ||
      (viewState.lastEvent && viewState.lastEvent.text) ||
      `${modeLabel} · Cược ${viewState.config ? viewState.config.baseBet : 50} xu`;
    center.appendChild(el("div", { className: "kc-status" }, statusText));
    table.appendChild(center);

    // Results summary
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

    // Viewer interactive Nặn bài area
    const myHand = Array.isArray(viewState.myHand) ? viewState.myHand : [];
    const myRevealed = Array.isArray(viewState.myRevealed) ? viewState.myRevealed : [false, false, false];
    if (!isSpectator && myHand.length === 3) {
      const handArea = el("div", { className: "kc-hand-area" });
      const allOpen = myRevealed.every(Boolean) || viewState.myShownDown || viewState.status === "finished";
      const headerText = allOpen
        ? `Bài của bạn: ${rules.evaluateHand(myHand).label}`
        : "Chạm từng lá để Nặn bài";
      handArea.appendChild(
        el("div", { className: "kc-combo-preview", style: "color:#F5C542;" }, headerText)
      );

      const handScroll = el("div", { className: "kc-hand-scroll", style: "gap:10px;padding-top:10px;" });
      for (let i = 0; i < 3; i += 1) {
        const isOpen = Boolean(myRevealed[i] || viewState.myShownDown || viewState.status === "finished");
        const canFlip =
          canAct &&
          !isOpen &&
          legalActions.some((a) => a.type === "reveal" && Number(a.cardIndex) === i);

        const btn = el("button", {
          type: "button",
          className: `kc-hand-card${isOpen ? "" : " is-selected"}`,
          style: "width:74px;height:104px;flex:0 0 74px;margin-left:0;transform:none;",
          "aria-label": isOpen ? `Lá ${myHand[i].rank} ${myHand[i].suit}` : `Nặn lá thứ ${i + 1}`
        });
        btn.disabled = !canFlip;
        if (CardSVG) {
          btn.innerHTML = isOpen
            ? CardSVG.renderCardFaceSVG(myHand[i])
            : CardSVG.renderCardBackSVG();
        } else {
          btn.textContent = isOpen ? myHand[i].id : `Lá ${i + 1}`;
        }
        btn.addEventListener("click", () => {
          if (canFlip) onAction({ type: "reveal", playerId: viewerId, cardIndex: i });
        });
        handScroll.appendChild(btn);
      }
      handArea.appendChild(handScroll);

      const controls = el("div", { className: "kc-controls" });
      const nextHiddenIdx = myRevealed.findIndex((r) => !r);
      const canRevealNext =
        canAct &&
        nextHiddenIdx !== -1 &&
        legalActions.some((a) => a.type === "reveal" && Number(a.cardIndex) === nextHiddenIdx);

      const squeezeBtn = el(
        "button",
        { type: "button", className: "kc-btn kc-btn--sort" },
        "Nặn bài"
      );
      squeezeBtn.disabled = !canRevealNext;
      squeezeBtn.addEventListener("click", () => {
        if (canRevealNext) {
          onAction({ type: "reveal", playerId: viewerId, cardIndex: nextHiddenIdx });
        }
      });
      controls.appendChild(squeezeBtn);

      const canShowdown = canAct && legalActions.some((a) => a.type === "showdown");
      const showdownBtn = el(
        "button",
        { type: "button", className: "kc-btn kc-btn--play" },
        "Lật bài"
      );
      showdownBtn.disabled = !canShowdown;
      showdownBtn.addEventListener("click", () => {
        if (canShowdown) onAction({ type: "showdown", playerId: viewerId });
      });
      controls.appendChild(showdownBtn);

      handArea.appendChild(controls);
      table.appendChild(handArea);
    }

    container.appendChild(table);
    return table;
  }

  return { render };
});
