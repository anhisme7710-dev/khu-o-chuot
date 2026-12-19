(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["ba-cao"] = root.KOC.GameModules["ba-cao"] || {};
    root.KOC.GameModules["ba-cao"]["rules"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const CardDeck =
    typeof require === "function"
      ? require("../_shared/cards/deck.js")
      : globalThis.KOC.CardDeck;
  const CardChips =
    typeof require === "function"
      ? require("../_shared/cards/chips.js")
      : globalThis.KOC.CardChips;

  const FACE_SET = new Set(["J", "Q", "K"]);
  const TIE_RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  const TIE_RANK_VALUE = Object.fromEntries(TIE_RANKS.map((r, i) => [r, i]));
  const SUIT_VALUE = { S: 0, C: 1, D: 2, H: 3 }; // H > D > C > S

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function cardPoint(rank) {
    if (rank === "A") return 1;
    if (rank === "10" || FACE_SET.has(rank)) return 0;
    const n = Number(rank);
    return Number.isFinite(n) ? n : 0;
  }

  function cardTiePower(card) {
    const rv = TIE_RANK_VALUE[card.rank] !== undefined ? TIE_RANK_VALUE[card.rank] : 0;
    const sv = SUIT_VALUE[card.suit] !== undefined ? SUIT_VALUE[card.suit] : 0;
    return rv * 4 + sv;
  }

  function highestCard(cards) {
    let best = cards[0];
    let bestPow = cardTiePower(best);
    for (let i = 1; i < cards.length; i += 1) {
      const p = cardTiePower(cards[i]);
      if (p > bestPow) {
        best = cards[i];
        bestPow = p;
      }
    }
    return best;
  }

  function evaluateHand(cards) {
    const list = Array.isArray(cards) ? cards : [];
    if (list.length !== 3) {
      return {
        type: "invalid",
        tier: 0,
        score: 0,
        multiplier: 1,
        topCard: list[0] || null,
        topPower: -1,
        label: "Chưa đủ 3 lá"
      };
    }

    const topCard = highestCard(list);
    const topPower = cardTiePower(topCard);

    // 1. Sáp (3 of a kind) - 3x
    if (list[0].rank === list[1].rank && list[1].rank === list[2].rank) {
      return {
        type: "sap",
        tier: 3,
        score: 12,
        sapRank: TIE_RANK_VALUE[list[0].rank] || 0,
        multiplier: 3,
        topCard,
        topPower,
        label: `Sáp ${list[0].rank}`
      };
    }

    // 2. Ba tây (3 J/Q/K) - 2x
    if (list.every((c) => FACE_SET.has(c.rank))) {
      return {
        type: "ba_tay",
        tier: 2,
        score: 11,
        multiplier: 2,
        topCard,
        topPower,
        label: "Ba tây"
      };
    }

    // 3. Normal (sum mod 10) - 1x
    const sum = cardPoint(list[0].rank) + cardPoint(list[1].rank) + cardPoint(list[2].rank);
    const score = sum % 10;
    return {
      type: "normal",
      tier: 1,
      score,
      multiplier: 1,
      topCard,
      topPower,
      label: score === 0 ? "Bù (0 nút)" : `${score} nút`
    };
  }

  function compareHands(evalA, evalB) {
    if (evalA.tier !== evalB.tier) return evalA.tier - evalB.tier;
    if (evalA.tier === 3 && evalA.sapRank !== evalB.sapRank) {
      return evalA.sapRank - evalB.sapRank;
    }
    if (evalA.tier === 1 && evalA.score !== evalB.score) {
      return evalA.score - evalB.score;
    }
    return evalA.topPower - evalB.topPower;
  }

  function isGameOver(state) {
    return Boolean(state && state.status === "finished");
  }

  function getResult(state) {
    if (!isGameOver(state)) return null;
    return state.result ? clone(state.result) : null;
  }

  function settleRound(state) {
    const baseBet = state.config.baseBet;
    const balancesById = {};
    const rawDeltas = {};
    const evals = {};

    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      p.revealed = [true, true, true];
      p.shownDown = true;
      balancesById[p.id] = p.chips;
      rawDeltas[p.id] = 0;
      evals[p.id] = evaluateHand(p.hand);
    }

    let winnerId = null;
    let reason = "";

    if (state.config.mode === "chicken") {
      // Pot to the highest hand
      let bestPlayer = state.players[0];
      for (let i = 1; i < state.players.length; i += 1) {
        const candidate = state.players[i];
        if (compareHands(evals[candidate.id], evals[bestPlayer.id]) > 0) {
          bestPlayer = candidate;
        }
      }
      winnerId = bestPlayer.id;
      const mult = evals[bestPlayer.id].multiplier || 1;
      const stake = baseBet * mult;
      for (let i = 0; i < state.players.length; i += 1) {
        const p = state.players[i];
        if (p.id === bestPlayer.id) continue;
        rawDeltas[p.id] -= stake;
        rawDeltas[bestPlayer.id] += stake;
      }
      reason = `${bestPlayer.name} ăn trọn pot gà với ${evals[bestPlayer.id].label}!`;
    } else {
      // Dealer mode
      const dealer = state.players[state.dealerIndex];
      const dealerEval = evals[dealer.id];
      for (let i = 0; i < state.players.length; i += 1) {
        const p = state.players[i];
        if (p.id === dealer.id) continue;
        const pEval = evals[p.id];
        const cmp = compareHands(pEval, dealerEval);
        if (cmp > 0) {
          const mult = pEval.multiplier || 1;
          const amount = baseBet * mult;
          rawDeltas[p.id] += amount;
          rawDeltas[dealer.id] -= amount;
        } else if (cmp < 0) {
          const mult = dealerEval.multiplier || 1;
          const amount = baseBet * mult;
          rawDeltas[p.id] -= amount;
          rawDeltas[dealer.id] += amount;
        }
      }
      let best = state.players[0];
      for (let i = 1; i < state.players.length; i += 1) {
        if (rawDeltas[state.players[i].id] > rawDeltas[best.id]) {
          best = state.players[i];
        }
      }
      winnerId = best.id;
      reason = `Lật bài hoàn tất! Nhà cái ${dealer.name}: ${dealerEval.label}.`;
    }

    const settled = CardChips.settleZeroSum(balancesById, rawDeltas);
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      p.chips = settled.balances[p.id];
    }

    const rankings = state.players
      .map((p) => ({
        playerId: p.id,
        name: p.name,
        isDealer: state.config.mode === "dealer" && p.id === state.players[state.dealerIndex].id,
        eval: evals[p.id],
        chipDelta: settled.deltas[p.id] || 0,
        chipsAfter: settled.balances[p.id]
      }))
      .sort((a, b) => compareHands(b.eval, a.eval));

    const bestDelta = Math.max(...rankings.map((r) => r.chipDelta));
    const winners = bestDelta > 0
      ? rankings.filter((r) => r.chipDelta === bestDelta).map((r) => r.playerId)
      : [winnerId].filter(Boolean);

    state.status = "finished";
    state.currentPlayerIndex = -1;
    state.currentPlayerId = null;
    state.result = {
      winnerId: winners[0] || winnerId,
      winners,
      isDraw: bestDelta === 0,
      mode: state.config.mode,
      reason,
      rankings,
      chipDeltas: settled.deltas
    };
  }

  function createState(config, players) {
    const cfg = config || {};
    const list = Array.isArray(players) ? players : [];
    if (list.length < 2 || list.length > 8) {
      throw new Error("Ba Cào cần từ 2 đến 8 người chơi.");
    }

    const mode = cfg.mode === "chicken" ? "chicken" : "dealer";
    const baseBet =
      typeof cfg.baseBet === "number" && cfg.baseBet > 0 ? Math.floor(cfg.baseBet) : 50;
    const roundNumber =
      typeof cfg.roundNumber === "number" && cfg.roundNumber >= 1
        ? Math.floor(cfg.roundNumber)
        : 1;
    const turnSeconds =
      typeof cfg.turnSeconds === "number" && cfg.turnSeconds > 0 ? cfg.turnSeconds : 15;

    const dealerIndex = mode === "dealer" ? (roundNumber - 1) % list.length : -1;

    const deck = CardDeck.cryptoShuffle(CardDeck.createDeck(), cfg.rng);
    const dealt = CardDeck.deal(deck, list.length, 3);

    const statePlayers = list.map((p, idx) => ({
      id: String(p.id),
      name: p.name || `Người chơi ${idx + 1}`,
      seatIndex: idx,
      chips: typeof p.chips === "number" && p.chips >= 0 ? Math.floor(p.chips) : 1000,
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || "medium",
      isDealer: mode === "dealer" && idx === dealerIndex,
      hand: dealt.hands[idx] || [],
      revealed: [false, false, false],
      shownDown: false
    }));

    return {
      game: "ba-cao",
      status: "playing",
      config: {
        mode,
        baseBet,
        roundNumber,
        turnSeconds
      },
      players: statePlayers,
      dealerIndex,
      currentPlayerIndex: 0,
      currentPlayerId: statePlayers[0] ? statePlayers[0].id : null,
      turnCount: 0,
      lastEvent: {
        type: "deal",
        text:
          mode === "chicken"
            ? `Ván ${roundNumber} (Chơi gà): Cược ${baseBet} xu. Hãy nặn bài!`
            : `Ván ${roundNumber} (Có cái): Nhà cái ${statePlayers[dealerIndex].name}. Hãy nặn bài!`
      },
      result: null
    };
  }

  function getLegalActions(state, playerId) {
    if (!state || state.status !== "playing") return [];
    const pid = String(playerId);
    const player = state.players.find((p) => p.id === pid);
    if (!player || player.shownDown) return [];

    const actions = [];
    for (let i = 0; i < 3; i += 1) {
      if (!player.revealed[i]) {
        actions.push({ type: "reveal", playerId: pid, cardIndex: i });
      }
    }
    actions.push({ type: "showdown", playerId: pid });
    return actions;
  }

  function applyAction(state, action) {
    if (!state || state.status !== "playing") {
      throw new Error("Ván bài đã kết thúc.");
    }
    if (!action || !action.type) {
      throw new Error("Hành động không hợp lệ.");
    }

    const pid = String(action.playerId);
    const player = state.players.find((p) => p.id === pid);
    if (!player) {
      throw new Error(`Không tìm thấy người chơi ${pid}.`);
    }

    const legal = getLegalActions(state, pid);
    const isValid = legal.some(
      (a) =>
        a.type === action.type &&
        (action.type !== "reveal" || a.cardIndex === Number(action.cardIndex))
    );
    if (!isValid) {
      throw new Error(`Hành động ${action.type} không hợp lệ cho người chơi ${pid}.`);
    }

    const next = clone(state);
    const nextPlayer = next.players.find((p) => p.id === pid);
    next.turnCount += 1;

    if (action.type === "reveal") {
      const idx = Number(action.cardIndex);
      nextPlayer.revealed[idx] = true;
      const nextPendingIdx = next.players.findIndex((p) => !p.shownDown);
      next.currentPlayerIndex = nextPendingIdx;
      next.currentPlayerId = nextPendingIdx >= 0 ? next.players[nextPendingIdx].id : null;
      next.lastEvent = {
        type: "reveal",
        playerId: pid,
        cardIndex: idx,
        text: `${nextPlayer.name} đang nặn lá thứ ${idx + 1}.`
      };
      return next;
    }

    if (action.type === "showdown") {
      nextPlayer.revealed = [true, true, true];
      nextPlayer.shownDown = true;
      next.lastEvent = {
        type: "showdown",
        playerId: pid,
        text: `${nextPlayer.name} đã lật bài!`
      };

      const nextPendingIdx = next.players.findIndex((p) => !p.shownDown);
      if (nextPendingIdx === -1) {
        settleRound(next);
      } else {
        next.currentPlayerIndex = nextPendingIdx;
        next.currentPlayerId = next.players[nextPendingIdx].id;
      }
      return next;
    }

    return next;
  }

  function getPlayerView(state, playerId) {
    const viewerId = playerId === null || playerId === undefined ? null : String(playerId);
    const viewer = viewerId ? state.players.find((p) => p.id === viewerId) : null;
    const over = isGameOver(state);

    const revealedHands = {};
    const players = state.players.map((p) => {
      const isViewer = viewerId !== null && p.id === viewerId;
      const isFullyVisible = over || p.shownDown;
      if (isFullyVisible) {
        revealedHands[p.id] = clone(p.hand);
      }

      // For strict privacy, never expose unrevealed opponent cards.
      const visibleCards = p.hand.map((card, idx) => {
        if (over || p.shownDown || isViewer) {
          return clone(card);
        }
        return p.revealed[idx] ? null : null;
      });

      return {
        id: p.id,
        name: p.name,
        seatIndex: p.seatIndex,
        chips: p.chips,
        isBot: p.isBot,
        botLevel: p.botLevel,
        isDealer: p.isDealer,
        shownDown: p.shownDown,
        revealed: p.revealed.slice(),
        cardCount: p.hand.length,
        revealedCount: p.revealed.filter(Boolean).length,
        eval: isFullyVisible ? evaluateHand(p.hand) : null,
        hasVisibleCards: isFullyVisible || isViewer,
        visibleCount: visibleCards.filter(Boolean).length
      };
    });

    const myHand = viewer ? clone(viewer.hand) : [];
    const myRevealed = viewer ? viewer.revealed.slice() : [false, false, false];
    const allMyRevealed = myRevealed.every(Boolean);

    return {
      game: "ba-cao",
      viewerId,
      status: state.status,
      config: clone(state.config),
      players,
      dealerIndex: state.dealerIndex,
      dealerId:
        state.dealerIndex >= 0 && state.players[state.dealerIndex]
          ? state.players[state.dealerIndex].id
          : null,
      currentPlayerIndex:
        typeof state.currentPlayerIndex === "number" ? state.currentPlayerIndex : -1,
      currentPlayerId: state.currentPlayerId || null,
      myHand,
      myRevealed,
      myShownDown: viewer ? viewer.shownDown : false,
      myEval: viewer && (allMyRevealed || viewer.shownDown || over) ? evaluateHand(myHand) : null,
      revealedHands,
      pendingPlayerIds: state.players.filter((p) => !p.shownDown).map((p) => p.id),
      turnCount: state.turnCount,
      lastEvent: state.lastEvent ? clone(state.lastEvent) : null,
      result: over ? clone(state.result) : null
    };
  }

  return {
    TIE_RANKS,
    TIE_RANK_VALUE,
    SUIT_VALUE,
    cardPoint,
    cardTiePower,
    highestCard,
    evaluateHand,
    compareHands,
    createState,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
