(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["tien-len"] = root.KOC.GameModules["tien-len"] || {};
    root.KOC.GameModules["tien-len"]["ui"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["tien-len"].rules;

  const uiStateMap = new WeakMap();

  function getUIState(container) {
    let st = uiStateMap.get(container);
    if (!st) {
      st = {
        selectedIds: new Set(),
        sortMode: "rank", // "rank" | "suit"
        revealedTurnKey: null,
        lastHandKey: ""
      };
      uiStateMap.set(container, st);
    }
    return st;
  }

  function sortByMode(cards, mode) {
    const copy = cards.slice();
    if (mode === "suit") {
      return copy.sort((a, b) => {
        const sa = rules.SUIT_VALUE[a.suit] || 0;
        const sb = rules.SUIT_VALUE[b.suit] || 0;
        if (sa !== sb) return sa - sb;
        return rules.cardPower(a) - rules.cardPower(b);
      });
    }
    return rules.sortCards(copy);
  }

  function formatDelta(val) {
    if (val > 0) return "+" + val + " xu";
    return String(val) + " xu";
  }

  function render(container, viewState, opts) {
    if (!container || !viewState) return;
    const CardsUI = globalThis.KOC && globalThis.KOC.CardsUI;
    const CardChips = globalThis.KOC && globalThis.KOC.CardChips;
    const CardSVG = globalThis.KOC && globalThis.KOC.CardSVG;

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
    const canPass = canAct && legalActions.some((a) => a.type === "pass");
    const targetCombo = viewState.lastPlay ? viewState.lastPlay.combo : null;
    const mustPlayCardId = !targetCombo ? viewState.mustPlayCardId : null;

    const st = getUIState(container);
    const rawHand = Array.isArray(viewState.myHand) ? viewState.myHand : [];
    const handKey = rawHand.map((c) => c.id).join(",");
    if (handKey !== st.lastHandKey) {
      // Prune any selected cards no longer in hand
      const validSet = new Set(rawHand.map((c) => c.id));
      for (const id of Array.from(st.selectedIds)) {
        if (!validSet.has(id)) st.selectedIds.delete(id);
      }
      st.lastHandKey = handKey;
    }

    const sortedHand = sortByMode(rawHand, st.sortMode);
    const selectedCards = sortedHand.filter((c) => st.selectedIds.has(c.id));

    let comboPreview = "";
    let selectionValid = false;
    if (selectedCards.length > 0) {
      const combo = rules.classifyCombo(selectedCards);
      if (!combo) {
        comboPreview = "Bộ không hợp lệ (" + selectedCards.length + " lá)";
      } else if (mustPlayCardId && !combo.cards.some((c) => c.id === mustPlayCardId)) {
        comboPreview = rules.comboValueLabel(combo) + " — lượt đầu cần có 3♠";
      } else if (targetCombo && !rules.canBeat(combo, targetCombo)) {
        comboPreview = rules.comboValueLabel(combo) + " — chưa đủ chặt";
      } else {
        comboPreview = rules.comboValueLabel(combo) + " ✓";
        selectionValid = true;
      }
    } else if (mustPlayCardId && canAct) {
      comboPreview = "Lượt đầu tiên: chọn bộ có chứa lá 3♠";
    } else if (canAct && !targetCombo) {
      comboPreview = "Vòng mới: chọn bộ bất kỳ để đánh";
    } else if (canAct && targetCombo) {
      comboPreview = "Chọn bộ chặt " + rules.comboValueLabel(targetCombo) + " hoặc Bỏ lượt";
    }

    const players = Array.isArray(viewState.players) ? viewState.players : [];
    const passedSet = new Set(viewState.passedPlayerIds || []);
    const opponents = players
      .filter((p) => String(p.id) !== viewerId || isSpectator)
      .map((p) => ({
        id: p.id,
        name: p.name,
        handCount:
          viewState.handCounts && typeof viewState.handCounts[p.id] === "number"
            ? viewState.handCounts[p.id]
            : p.cardCount || 0,
        chips: p.chips,
        isTurn: viewState.status !== "finished" && String(p.id) === String(viewState.currentPlayerId),
        passed: passedSet.has(p.id)
      }));

    // Pass-and-play privacy handoff overlay
    const turnKey = String(viewState.turnCount || 0) + ":" + String(viewState.currentPlayerId || "");
    const curPlayer = players.find((p) => String(p.id) === String(viewState.currentPlayerId));
    const showHandoff =
      isPassAndPlay &&
      !isSpectator &&
      viewState.status !== "finished" &&
      curPlayer &&
      st.revealedTurnKey !== turnKey;

    // Result rows (rank + chip delta + chop/thối breakdown)
    let resultRows = null;
    if (viewState.result && Array.isArray(viewState.result.rankings)) {
      resultRows = viewState.result.rankings.map((r) => ({
        label: r.rankLabel + " · " + r.name + (r.cardsLeft > 0 ? " (còn " + r.cardsLeft + " lá)" : ""),
        delta: r.chipDelta,
        deltaText: formatDelta(r.chipDelta)
      }));
      if (Array.isArray(viewState.result.chopEvents)) {
        viewState.result.chopEvents.forEach((ev) => {
          resultRows.push({
            label: "Chặt: " + ev.label,
            delta: 0,
            deltaText: ev.amount + " xu"
          });
        });
      }
      if (Array.isArray(viewState.result.thoiEvents)) {
        viewState.result.thoiEvents.forEach((ev) => {
          resultRows.push({
            label: "Thối: " + ev.label,
            delta: 0,
            deltaText: ev.amount + " xu"
          });
        });
      }
    }

    const statusText =
      (viewState.lastEvent && viewState.lastEvent.text) ||
      (viewState.lastPlay
        ? viewState.lastPlay.playerName + " đánh " + rules.comboValueLabel(viewState.lastPlay.combo)
        : "Sẵn sàng đánh bài");

    if (CardsUI && typeof CardsUI.renderCardsTable === "function") {
      CardsUI.renderCardsTable(container, {
        noticeText: CardChips
          ? CardChips.NOTICE_TEXT
          : "Chip ảo, chỉ để giải trí — không có tiền thật, không nạp/rút, không quy đổi.",
        handoffPlayerName: showHandoff ? curPlayer.name : null,
        onRevealHand: function () {
          st.revealedTurnKey = turnKey;
          render(container, viewState, opts);
        },
        opponents,
        centerCards: viewState.lastPlay && Array.isArray(viewState.lastPlay.cards) ? viewState.lastPlay.cards : [],
        statusText,
        resultRows,
        hand: sortedHand,
        selectedIds: st.selectedIds,
        comboPreview,
        isSpectator,
        canPlay: canAct && selectionValid,
        canPass,
        onToggleCard: function (cardId) {
          if (st.selectedIds.has(cardId)) st.selectedIds.delete(cardId);
          else st.selectedIds.add(cardId);
          render(container, viewState, opts);
        },
        onSetSelected: function (cardId, selected) {
          if (selected) st.selectedIds.add(cardId);
          else st.selectedIds.delete(cardId);
          render(container, viewState, opts);
        },
        onSort: function () {
          st.sortMode = st.sortMode === "rank" ? "suit" : "rank";
          render(container, viewState, opts);
        },
        onPlay: function () {
          if (!onAction || !selectionValid) return;
          const cardsToPlay = selectedCards.slice();
          st.selectedIds.clear();
          onAction({
            type: "play",
            playerId: viewerId,
            cards: cardsToPlay
          });
        },
        onPass: function () {
          if (!onAction || !canPass) return;
          st.selectedIds.clear();
          onAction({
            type: "pass",
            playerId: viewerId
          });
        }
      });
      return;
    }

    // Minimal fallback if CardsUI is not loaded
    container.innerHTML = "";
    const box = document.createElement("div");
    box.style.cssText = "padding:12px;color:#F3E9DC;background:#2A241F;border:2px solid #120F0D;border-radius:12px;";
    const p = document.createElement("div");
    p.textContent = statusText;
    box.appendChild(p);
    if (CardSVG && sortedHand.length > 0) {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;flex-wrap:wrap;gap:4px;margin-top:8px;";
      sortedHand.forEach((c) => {
        const span = document.createElement("span");
        span.innerHTML = CardSVG.renderCardFaceSVG ? CardSVG.renderCardFaceSVG(c) : c.id;
        row.appendChild(span);
      });
      box.appendChild(row);
    }
    container.appendChild(box);
  }

  return { render };
});
