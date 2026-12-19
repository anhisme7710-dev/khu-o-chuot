(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["cat-te"] = root.KOC.GameModules["cat-te"] || {};
    root.KOC.GameModules["cat-te"]["rules"] = factory();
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

  // Cát tê rank order: 2 (lowest) < ... < K < A (highest)
  const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  const SUITS = ["S", "C", "D", "H"];
  const RANK_VALUE = {};
  for (let i = 0; i < RANKS.length; i += 1) {
    RANK_VALUE[RANKS[i]] = i;
  }
  const SUIT_VALUE = { S: 0, C: 1, D: 2, H: 3 };
  const SUIT_SYMBOL = { S: "♠", C: "♣", D: "♦", H: "♥" };

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function rankValue(card) {
    if (!card || !Object.prototype.hasOwnProperty.call(RANK_VALUE, card.rank)) return -1;
    return RANK_VALUE[card.rank];
  }

  function sortCards(cards) {
    return cards.slice().sort((a, b) => {
      const sa = SUIT_VALUE[a.suit] !== undefined ? SUIT_VALUE[a.suit] : 9;
      const sb = SUIT_VALUE[b.suit] !== undefined ? SUIT_VALUE[b.suit] : 9;
      if (sa !== sb) return sa - sb;
      return rankValue(a) - rankValue(b);
    });
  }

  function cardLabel(card) {
    if (!card) return "?";
    return card.rank + (SUIT_SYMBOL[card.suit] || card.suit);
  }

  function activePlayers(state) {
    return state.players.filter((p) => !p.eliminated);
  }

  function getCurrentWinningPlay(trick) {
    if (!Array.isArray(trick) || trick.length === 0) return null;
    const lead = trick.find((p) => !p.faceDown && p.card);
    if (!lead) return null;
    const leadSuit = lead.card.suit;
    let best = lead;
    for (let i = 0; i < trick.length; i += 1) {
      const entry = trick[i];
      if (entry.faceDown || !entry.card) continue;
      if (entry.card.suit !== leadSuit) continue;
      if (rankValue(entry.card) > rankValue(best.card)) {
        best = entry;
      }
    }
    return best;
  }

  function settleGame(state, winnerId, winType) {
    const baseBet = Math.max(10, Math.floor(Number(state.config.baseBet) || 50));
    const balancesById = {};
    const rawDeltas = {};

    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      balancesById[p.id] = typeof p.chips === "number" ? Math.max(0, Math.floor(p.chips)) : 1000;
      rawDeltas[p.id] = 0;
    }

    // Zero-sum settlement:
    // Each eliminated (chết/tùng) player pays 2 * baseBet.
    // Each non-winning survivor pays 1 * baseBet.
    // Winner collects the total.
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      if (p.id === winnerId) continue;
      const penalty = p.eliminated ? baseBet * 2 : baseBet;
      rawDeltas[p.id] -= penalty;
      rawDeltas[winnerId] += penalty;
    }

    const settled = CardChips.settleZeroSum(balancesById, rawDeltas);
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      p.chips = settled.balances[p.id];
    }

    const sortedPlayers = state.players.slice().sort((a, b) => {
      if (a.id === winnerId) return -1;
      if (b.id === winnerId) return 1;
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (b.roundWins !== a.roundWins) return b.roundWins - a.roundWins;
      return a.seatIndex - b.seatIndex;
    });

    const winner = state.players.find((p) => p.id === winnerId);
    const rankings = sortedPlayers.map((p, idx) => ({
      playerId: p.id,
      name: p.name,
      rank: idx + 1,
      rankLabel: p.id === winnerId ? "Tới" : p.eliminated ? "Chết" : "Sống",
      roundWins: p.roundWins,
      eliminated: p.eliminated,
      chipDelta: settled.deltas[p.id] || 0,
      chipsAfter: settled.balances[p.id]
    }));

    const reason =
      winType === "tung"
        ? (winner ? winner.name : winnerId) + " thắng TÙNG (những người khác đều chết sau vòng 4)!"
        : (winner ? winner.name : winnerId) + " TỚI ở vòng 6!";

    state.status = "finished";
    state.result = {
      winnerId,
      winners: [winnerId],
      isDraw: false,
      winType,
      reason,
      rankings,
      chipDeltas: settled.deltas
    };
  }

  function createState(config, players) {
    const cfg = config || {};
    const list = Array.isArray(players) ? players.slice(0, 6) : [];
    if (list.length < 2) {
      throw new Error("Cát Tê cần từ 2 đến 6 người chơi.");
    }

    const baseBet = Math.max(10, Math.floor(Number(cfg.baseBet) || 50));
    const turnSeconds = Math.max(10, Math.floor(Number(cfg.turnSeconds) || 20));
    const rng = typeof cfg.rng === "function" ? cfg.rng : undefined;

    const deck = CardDeck.cryptoShuffle(CardDeck.createDeck({ jokers: false }), rng);
    const dealt = CardDeck.deal(deck, list.length, 6);

    const normalizedPlayers = list.map((p, idx) => ({
      id: String(p.id),
      name: p.name ? String(p.name) : "Người chơi " + (idx + 1),
      seatIndex: idx,
      chips: typeof p.chips === "number" ? Math.max(0, Math.floor(p.chips)) : 1000,
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || "medium",
      hand: sortCards(dealt.hands[idx] || []),
      roundWins: 0,
      eliminated: false
    }));

    let startIdx = 0;
    if (cfg.previousWinnerId) {
      const prevIdx = normalizedPlayers.findIndex((p) => p.id === String(cfg.previousWinnerId));
      if (prevIdx >= 0) startIdx = prevIdx;
    } else if (typeof cfg.roundNumber === "number" && cfg.roundNumber > 1) {
      startIdx = (cfg.roundNumber - 1) % normalizedPlayers.length;
    }

    return {
      game: "cat-te",
      config: { baseBet, turnSeconds },
      players: normalizedPlayers,
      round: 1,
      leadPlayerId: normalizedPlayers[startIdx].id,
      currentPlayerIndex: startIdx,
      currentTrick: [],
      trickHistory: [],
      turnOrder: [],
      turnOrderPos: 0,
      turnCount: 0,
      status: "playing",
      result: null,
      lastEvent: {
        type: "start",
        playerId: normalizedPlayers[startIdx].id,
        text: "Bắt đầu Vòng 1! " + normalizedPlayers[startIdx].name + " đi đầu."
      }
    };
  }

  function isGameOver(state) {
    return !state || state.status === "finished" || Boolean(state.result);
  }

  function getResult(state) {
    if (!isGameOver(state)) return null;
    return clone(state.result);
  }

  function getLegalActions(state, playerId) {
    if (!state || isGameOver(state)) return [];
    const current = state.players[state.currentPlayerIndex];
    if (!current || current.eliminated) return [];
    if (playerId !== undefined && playerId !== null && String(playerId) !== current.id) {
      return [];
    }

    const hand = current.hand || [];
    if (hand.length === 0) return [];

    const actions = [];
    const isLeading = state.currentTrick.length === 0;

    if (isLeading) {
      for (let i = 0; i < hand.length; i += 1) {
        actions.push({
          type: "play",
          playerId: current.id,
          cardId: hand[i].id,
          faceDown: false
        });
      }
      return actions;
    }

    const best = getCurrentWinningPlay(state.currentTrick);
    const leadSuit = best && best.card ? best.card.suit : null;
    const bestVal = best && best.card ? rankValue(best.card) : -1;

    for (let i = 0; i < hand.length; i += 1) {
      const c = hand[i];
      if (leadSuit && c.suit === leadSuit && rankValue(c) > bestVal) {
        actions.push({
          type: "play",
          playerId: current.id,
          cardId: c.id,
          faceDown: false
        });
      }
      actions.push({
        type: "play",
        playerId: current.id,
        cardId: c.id,
        faceDown: true
      });
    }

    return actions;
  }

  function buildRoundOrder(state, leadId) {
    const n = state.players.length;
    const leadIdx = Math.max(0, state.players.findIndex((p) => p.id === leadId));
    const order = [];
    for (let step = 0; step < n; step += 1) {
      const p = state.players[(leadIdx + step) % n];
      if (!p.eliminated) order.push(p.id);
    }
    return order;
  }

  function applyAction(state, action) {
    if (!state || isGameOver(state)) {
      throw new Error("Ván bài đã kết thúc.");
    }
    if (!action || action.type !== "play") {
      throw new Error("Hành động không hợp lệ.");
    }

    const next = clone(state);
    const current = next.players[next.currentPlayerIndex];
    if (!current || current.eliminated) {
      throw new Error("Người chơi không hợp lệ.");
    }
    if (String(action.playerId) !== current.id) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    const cardIdx = current.hand.findIndex((c) => c.id === action.cardId);
    if (cardIdx < 0) {
      throw new Error("Không tìm thấy lá bài trong tay.");
    }
    const card = current.hand[cardIdx];
    const isLeading = next.currentTrick.length === 0;
    const faceDown = Boolean(action.faceDown);

    if (isLeading && faceDown) {
      throw new Error("Người đi đầu vòng phải đánh ngửa.");
    }

    if (!isLeading && !faceDown) {
      const best = getCurrentWinningPlay(next.currentTrick);
      if (!best || !best.card || card.suit !== best.card.suit || rankValue(card) <= rankValue(best.card)) {
        throw new Error("Chỉ được đè bằng lá cùng chất lớn hơn lá cao nhất hiện tại.");
      }
    }

    // Initialize turn order for this round if empty
    if (!Array.isArray(next.turnOrder) || next.turnOrder.length === 0) {
      next.turnOrder = buildRoundOrder(next, next.leadPlayerId);
      next.turnOrderPos = 0;
    }

    // Remove card from hand & push to trick
    current.hand.splice(cardIdx, 1);
    next.currentTrick.push({
      playerId: current.id,
      playerName: current.name,
      card,
      faceDown,
      round: next.round
    });
    next.turnCount += 1;

    next.lastEvent = {
      type: faceDown ? "discard" : isLeading ? "lead" : "beat",
      playerId: current.id,
      text: faceDown
        ? current.name + " úp 1 lá."
        : isLeading
          ? current.name + " ra " + cardLabel(card) + "."
          : current.name + " đè bằng " + cardLabel(card) + "!"
    };

    const nextPos = next.turnOrderPos + 1;
    if (nextPos < next.turnOrder.length) {
      next.turnOrderPos = nextPos;
      const nextId = next.turnOrder[nextPos];
      next.currentPlayerIndex = next.players.findIndex((p) => p.id === nextId);
      return next;
    }

    // Round finished — determine winner
    const winnerEntry = getCurrentWinningPlay(next.currentTrick);
    const roundWinner = next.players.find((p) => p.id === (winnerEntry ? winnerEntry.playerId : next.leadPlayerId));
    if (roundWinner) {
      roundWinner.roundWins += 1;
    }

    next.trickHistory.push({
      round: next.round,
      winnerId: roundWinner ? roundWinner.id : null,
      winnerName: roundWinner ? roundWinner.name : null,
      plays: clone(next.currentTrick)
    });

    const completedRound = next.round;
    next.currentTrick = [];
    next.turnOrder = [];
    next.turnOrderPos = 0;

    if (completedRound === 4) {
      // Eliminate anyone with 0 wins
      const eliminatedNames = [];
      for (let i = 0; i < next.players.length; i += 1) {
        if (next.players[i].roundWins === 0) {
          next.players[i].eliminated = true;
          eliminatedNames.push(next.players[i].name);
        }
      }
      const survivors = activePlayers(next);
      if (survivors.length === 1) {
        settleGame(next, survivors[0].id, "tung");
        next.lastEvent = {
          type: "tung",
          playerId: survivors[0].id,
          text: survivors[0].name + " thắng TÙNG sau vòng 4!"
        };
        return next;
      }
      // Round 5 starts with round 4 winner (always a survivor since roundWins >= 1)
      next.round = 5;
      next.leadPlayerId = roundWinner.id;
      next.currentPlayerIndex = next.players.findIndex((p) => p.id === roundWinner.id);
      next.lastEvent = {
        type: "round_end",
        playerId: roundWinner.id,
        text:
          roundWinner.name +
          " thắng vòng 4" +
          (eliminatedNames.length > 0 ? " (Chết: " + eliminatedNames.join(", ") + ")" : "") +
          ". Bắt đầu Vòng 5 (Chưng)!"
      };
      return next;
    }

    if (completedRound === 6) {
      settleGame(next, roundWinner.id, "toi");
      next.lastEvent = {
        type: "toi",
        playerId: roundWinner.id,
        text: roundWinner.name + " TỚI ở vòng 6!"
      };
      return next;
    }

    // Advance to next round (1->2, 2->3, 3->4, 5->6)
    next.round = completedRound + 1;
    next.leadPlayerId = roundWinner.id;
    next.currentPlayerIndex = next.players.findIndex((p) => p.id === roundWinner.id);
    next.lastEvent = {
      type: "round_end",
      playerId: roundWinner.id,
      text:
        roundWinner.name +
        " thắng vòng " +
        completedRound +
        (winnerEntry && winnerEntry.card ? " (" + cardLabel(winnerEntry.card) + ")" : "") +
        ". Bắt đầu Vòng " +
        next.round +
        "!"
    };
    return next;
  }

  function sanitizeTrickEntry(entry, viewerId, over) {
    const isOwner = viewerId && entry.playerId === viewerId;
    const hideCard = entry.faceDown && !over && !isOwner;
    return {
      playerId: entry.playerId,
      playerName: entry.playerName,
      faceDown: entry.faceDown,
      round: entry.round,
      card: hideCard ? null : clone(entry.card)
    };
  }

  function getPlayerView(state, playerId) {
    const viewerId = playerId === null || playerId === undefined ? null : String(playerId);
    const viewer = viewerId ? state.players.find((p) => p.id === viewerId) : null;
    const over = isGameOver(state);
    const current = state.players[state.currentPlayerIndex] || null;

    const handCounts = {};
    const revealedHands = over ? {} : null;
    const players = state.players.map((p) => {
      handCounts[p.id] = p.hand.length;
      if (over) {
        revealedHands[p.id] = clone(p.hand);
      }
      return {
        id: p.id,
        name: p.name,
        seatIndex: p.seatIndex,
        chips: p.chips,
        isBot: p.isBot,
        botLevel: p.botLevel,
        roundWins: p.roundWins,
        eliminated: p.eliminated,
        cardCount: p.hand.length
      };
    });

    return {
      game: "cat-te",
      viewerId,
      status: state.status,
      config: clone(state.config),
      players,
      round: state.round,
      leadPlayerId: state.leadPlayerId,
      currentPlayerIndex: state.currentPlayerIndex,
      currentPlayerId: current ? current.id : null,
      myHand: viewer ? clone(viewer.hand) : [],
      handCounts,
      currentTrick: (state.currentTrick || []).map((e) => sanitizeTrickEntry(e, viewerId, over)),
      trickHistory: (state.trickHistory || []).map((t) => ({
        round: t.round,
        winnerId: t.winnerId,
        winnerName: t.winnerName,
        plays: (t.plays || []).map((e) => sanitizeTrickEntry(e, viewerId, over))
      })),
      turnCount: state.turnCount,
      lastEvent: state.lastEvent ? clone(state.lastEvent) : null,
      revealedHands,
      result: over ? clone(state.result) : null
    };
  }

  return {
    RANKS,
    SUITS,
    RANK_VALUE,
    SUIT_VALUE,
    SUIT_SYMBOL,
    rankValue,
    sortCards,
    cardLabel,
    getCurrentWinningPlay,
    createState,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
