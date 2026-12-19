(function (root, factory) {
  const api = factory(
    typeof require === "function" ? require("./card-svg.js") : (root.KOC && root.KOC.CardSVG),
    typeof require === "function" ? require("./chips.js") : (root.KOC && root.KOC.CardChips)
  );
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.KOC = root.KOC || {};
  root.KOC.CardsUI = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (CardSVG, CardChips) {
  const DEFAULT_NOTICE =
    (CardChips && CardChips.NOTICE_TEXT) ||
    "Chip ảo, chỉ để giải trí — không có tiền thật, không nạp/rút, không quy đổi.";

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

  function renderCardsTable(container, opts = {}) {
    if (!container) return;
    container.innerHTML = "";

    const svg = CardSVG || (typeof window !== "undefined" && window.KOC && window.KOC.CardSVG);
    const table = el("div", { className: "kc-table" });

    // Notice pill
    table.appendChild(el("div", { className: "kc-notice" }, opts.noticeText || DEFAULT_NOTICE));

    // Pass-and-play privacy handoff overlay
    if (opts.handoffPlayerName) {
      const overlay = el("div", { className: "kc-handoff-overlay" });
      overlay.appendChild(el("div", { className: "kc-handoff-title" }, `Đến lượt ${opts.handoffPlayerName}`));
      overlay.appendChild(el("p", null, "Chuyển máy cho người chơi này trước khi xem bài."));
      const revealBtn = el("button", { type: "button", className: "kc-btn kc-btn--play" }, "Xem bài của tôi");
      revealBtn.addEventListener("click", () => opts.onRevealHand && opts.onRevealHand());
      overlay.appendChild(revealBtn);
      table.appendChild(overlay);
      container.appendChild(table);
      return;
    }

    // Opponent seats
    const opponents = Array.isArray(opts.opponents) ? opts.opponents : [];
    if (opponents.length > 0) {
      const oppRow = el("div", { className: "kc-opponents" });
      for (const opp of opponents) {
        const seat = el("div", {
          className: `kc-seat${opp.isTurn ? " is-turn" : ""}${opp.passed ? " is-passed" : ""}`
        });
        seat.appendChild(el("div", { className: "kc-seat-name" }, opp.name || opp.id));
        const meta = el("div", { className: "kc-seat-meta" });
        meta.appendChild(el("span", null, `${opp.handCount || 0} lá`));
        if (typeof opp.chips === "number") {
          meta.appendChild(el("span", null, `• ${opp.chips} xu`));
        }
        if (opp.passed) {
          meta.appendChild(el("span", { className: "kc-badge-pass" }, "Bỏ lượt"));
        }
        seat.appendChild(meta);

        const backs = el("div", { className: "kc-seat-backs" });
        const visibleBacks = Math.min(5, opp.handCount || 0);
        for (let i = 0; i < visibleBacks; i += 1) {
          const wrap = el("div", { className: "kc-mini-back" });
          if (svg) wrap.innerHTML = svg.renderCardBackSVG();
          backs.appendChild(wrap);
        }
        seat.appendChild(backs);
        oppRow.appendChild(seat);
      }
      table.appendChild(oppRow);
    }

    // Center play pile
    const center = el("div", { className: "kc-center" });
    const pileCards = Array.isArray(opts.centerCards) ? opts.centerCards : [];
    if (pileCards.length > 0) {
      const pile = el("div", { className: "kc-pile" });
      for (const card of pileCards) {
        const wrap = el("div", { className: "kc-pile-card" });
        if (svg) wrap.innerHTML = svg.renderCardFaceSVG(card);
        else wrap.textContent = card.id;
        pile.appendChild(wrap);
      }
      center.appendChild(pile);
    }
    if (opts.statusText) {
      center.appendChild(el("div", { className: "kc-status" }, opts.statusText));
    }
    table.appendChild(center);

    // Finish summary (if provided)
    if (Array.isArray(opts.resultRows) && opts.resultRows.length > 0) {
      const resList = el("div", { className: "kc-result-list" });
      for (const row of opts.resultRows) {
        const item = el("div", { className: "kc-result-row" });
        item.appendChild(el("span", null, row.label));
        const deltaSpan = el(
          "span",
          { className: row.delta > 0 ? "kc-delta-pos" : row.delta < 0 ? "kc-delta-neg" : "" },
          row.deltaText || `${row.delta >= 0 ? "+" : ""}${row.delta} xu`
        );
        item.appendChild(deltaSpan);
        resList.appendChild(item);
      }
      table.appendChild(resList);
    }

    // Player hand & controls
    const hand = Array.isArray(opts.hand) ? opts.hand : [];
    const selectedSet = opts.selectedIds instanceof Set ? opts.selectedIds : new Set(opts.selectedIds || []);

    if (!opts.isSpectator && (hand.length > 0 || opts.canPlay || opts.canPass)) {
      const handArea = el("div", { className: "kc-hand-area" });
      if (opts.comboPreview) {
        handArea.appendChild(el("div", { className: "kc-combo-preview" }, opts.comboPreview));
      }

      const handScroll = el("div", { className: "kc-hand-scroll" });
      let dragSelecting = false;
      let dragMode = true; // true = select, false = deselect

      for (const card of hand) {
        const isSel = selectedSet.has(card.id);
        const btn = el("button", {
          type: "button",
          className: `kc-hand-card${isSel ? " is-selected" : ""}`,
          "aria-pressed": isSel ? "true" : "false",
          "aria-label": `Lá ${card.rank} ${card.suit}`
        });
        if (svg) btn.innerHTML = svg.renderCardFaceSVG(card);
        else btn.textContent = card.id;

        btn.addEventListener("pointerdown", () => {
          dragSelecting = true;
          dragMode = !selectedSet.has(card.id);
        });
        btn.addEventListener("pointerenter", () => {
          if (dragSelecting && typeof opts.onSetSelected === "function") {
            opts.onSetSelected(card.id, dragMode);
          }
        });
        btn.addEventListener("click", () => {
          if (typeof opts.onToggleCard === "function") opts.onToggleCard(card.id);
        });
        handScroll.appendChild(btn);
      }

      handScroll.addEventListener("pointerup", () => {
        dragSelecting = false;
      });
      handScroll.addEventListener("pointerleave", () => {
        dragSelecting = false;
      });

      handArea.appendChild(handScroll);

      const controls = el("div", { className: "kc-controls" });
      if (typeof opts.onSort === "function") {
        const sortBtn = el("button", { type: "button", className: "kc-btn kc-btn--sort" }, "Xếp bài");
        sortBtn.addEventListener("click", () => opts.onSort());
        controls.appendChild(sortBtn);
      }
      if (typeof opts.onPlay === "function") {
        const playBtn = el("button", { type: "button", className: "kc-btn kc-btn--play" }, "Đánh bài");
        playBtn.disabled = !opts.canPlay;
        playBtn.addEventListener("click", () => opts.onPlay());
        controls.appendChild(playBtn);
      }
      if (typeof opts.onPass === "function") {
        const passBtn = el("button", { type: "button", className: "kc-btn kc-btn--pass" }, "Bỏ lượt");
        passBtn.disabled = !opts.canPass;
        passBtn.addEventListener("click", () => opts.onPass());
        controls.appendChild(passBtn);
      }
      handArea.appendChild(controls);
      table.appendChild(handArea);
    }

    container.appendChild(table);
    return table;
  }

  return {
    renderCardsTable
  };
});
