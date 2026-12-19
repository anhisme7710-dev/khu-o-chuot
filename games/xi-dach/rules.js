(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["xi-dach"] = root.KOC.GameModules["xi-dach"] || {};
    root.KOC.GameModules["xi-dach"]["rules"] = factory();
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

  const FACE_TEN = new Set(["10", "J", "Q", "K"]);
  const MAX_CARDS = 5;
  const MIN_PLAYER_STAND = 16;
  const MIN_DEALER_CHECK = 15;
  const MIN_DEALER_STAND = 16;

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function cardNumericValue(rank) {
    if (rank === "A") return 1;
    if (FACE_TEN.has(rank)) return 10;
    const n = Number(rank);
    return Number.isFinite(n) ? n : 0;
  }

  function calculateOptimalScore(cards) {
    let baseSum = 0;
    let aceCount = 0;
    for (let i = 0; i < cards.length; i += 1) {
      const c = cards[i];
      if (!c) continue;
      if (c.rank === "A") {
        aceCount += 1;
        baseSum += 1;
      } else {
        baseSum += cardNumericValue(c.rank);
      }
    }

    if (aceCount === 0) return baseSum;

    // Each Ace contributes +0 (value 1), +9 (value 10), or +10 (value 11).
    let best = baseSum;
    let bestUnder21 = baseSum <= 21 ? baseSum : -1;

    for (let num11 = 0; num11 <= aceCount; num11 += 1) {
      for (let num10 = 0; num10 <= aceCount - num11; num10 += 1) {
        const total = baseSum + num11 * 10 + num10 * 9;
        if (total <= 21 && total > bestUnder21) {
          bestUnder21 = total;
        }
        if (total < best) {
          best = total;
        }
      }
    }

    return bestUnder21 !== -1 ? bestUnder21 : best;
  }

  function evaluateHand(cards) {
    const list = Array.isArray(cards) ? cards : [];
    const count = list.length;
    const score = calculateOptimalScore(list);

    if (count === 2 && list[0].rank === "A" && list[1].rank === "A") {
      return {
        type: "xi_ban",
        score: 21,
        cardCount: 2,
        multiplier: 2,
        rank: 5,
        label: "Xì bàn"
      };
    }

    if (
      count === 2 &&
      ((list[0].rank === "A" && FACE_TEN.has(list[1].rank)) ||
        (list[1].rank === "A" && FACE_TEN.has(list[0].rank)))
    ) {
      return {
        type: "xi_dach",
        score: 21,
        cardCount: 2,
        multiplier: 2,
        rank: 4,
        label: "Xì dách"
      };
    }

    if (count === MAX_CARDS && score <= 21) {
      return {
        type: "ngu_linh",
        score,
        cardCount: count,
        multiplier: 2,
        rank: 3,
        label: `Ngũ linh (${score})`
      };
    }

    if (score > 21) {
      return {
        type: "quac",
        score,
        cardCount: count,
        multiplier: 1,
        rank: 0,
        label: `Quắc (${score})`
      };
    }

    if (score < MIN_PLAYER_STAND) {
      return {
        type: "non",
        score,
        cardCount: count,
        multiplier: 1,
        rank: 1,
        label: `Non (${score})`
      };
    }

    return {
      type: "normal",
      score,
      cardCount: count,
      multiplier: 1,
      rank: 2,
      label: `${score} điểm`
    };
  }

  function compareHands(dealerEval, playerEval) {
    const d = dealerEval;
    const p = playerEval;

    if (d.type === "quac" && p.type === "quac") {
      return { outcome: "push", multiplier: 0, reason: "Cả hai đều quắc" };
    }

    if (d.type === "xi_ban" || p.type === "xi_ban") {
      if (d.type === p.type) {
        return { outcome: "push", multiplier: 0, reason: "Hòa Xì bàn" };
      }
      return d.type === "xi_ban"
        ? { outcome: "dealer", multiplier: 2, reason: "Nhà cái thắng Xì bàn" }
        : { outcome: "player", multiplier: 2, reason: "Nhà con thắng Xì bàn" };
    }

    if (d.type === "xi_dach" || p.type === "xi_dach") {
      if (d.type === p.type) {
        return { outcome: "push", multiplier: 0, reason: "Hòa Xì dách" };
      }
      return d.type === "xi_dach"
        ? { outcome: "dealer", multiplier: 2, reason: "Nhà cái thắng Xì dách" }
        : { outcome: "player", multiplier: 2, reason: "Nhà con thắng Xì dách" };
    }

    if (d.type === "ngu_linh" || p.type === "ngu_linh") {
      if (d.type === "ngu_linh" && p.type === "ngu_linh") {
        // Traditional Vietnamese rule: lower score wins Ngũ linh vs Ngũ linh
        if (d.score === p.score) {
          return { outcome: "push", multiplier: 0, reason: "Hòa Ngũ linh" };
        }
        return d.score < p.score
          ? { outcome: "dealer", multiplier: 2, reason: "Nhà cái thắng Ngũ linh nhỏ hơn" }
          : { outcome: "player", multiplier: 2, reason: "Nhà con thắng Ngũ linh nhỏ hơn" };
      }
      return d.type === "ngu_linh"
        ? { outcome: "dealer", multiplier: 2, reason: "Nhà cái thắng Ngũ linh" }
        : { outcome: "player", multiplier: 2, reason: "Nhà con thắng Ngũ linh" };
    }

    if (d.type === "quac") {
      // Dealer busted, player is <= 21
      if (p.type === "non") {
        return { outcome: "dealer", multiplier: 1, reason: "Nhà con non tuổi" };
      }
      return { outcome: "player", multiplier: 1, reason: "Nhà cái quắc" };
    }

    if (p.type === "quac") {
      return { outcome: "dealer", multiplier: 1, reason: "Nhà con quắc" };
    }

    if (d.type === "non" && p.type === "non") {
      return { outcome: "push", multiplier: 0, reason: "Cả hai đều non" };
    }
    if (d.type === "non") {
      return { outcome: "player", multiplier: 1, reason: "Nhà cái non" };
    }
    if (p.type === "non") {
      return { outcome: "dealer", multiplier: 1, reason: "Nhà con non" };
    }

    if (d.score > p.score) {
      return { outcome: "dealer", multiplier: 1, reason: `Nhà cái hơn điểm (${d.score}–${p.score})` };
    }
    if (p.score > d.score) {
      return { outcome: "player", multiplier: 1, reason: `Nhà con hơn điểm (${p.score}–${d.score})` };
    }
    return { outcome: "push", multiplier: 0, reason: `Hòa ${d.score} điểm` };
  }

  function isGameOver(state) {
    return Boolean(state && state.status === "finished");
  }

  function getResult(state) {
    if (!isGameOver(state)) return null;
    return state.result ? clone(state.result) : null;
  }

  function isSpecialOpening(evalInfo) {
    return evalInfo.type === "xi_ban" || evalInfo.type === "xi_dach";
  }

  function settleRound(state, reasonOverride) {
    const dealer = state.players[state.dealerIndex];
    const dealerEval = evaluateHand(dealer.hand);
    const baseBet = state.config.baseBet;

    const balancesById = {};
    const rawDeltas = {};
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      balancesById[p.id] = p.chips;
      rawDeltas[p.id] = 0;
    }

    const comparisons = [];
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      if (i === state.dealerIndex) continue;

      const pEval = evaluateHand(p.hand);
      const cmp = state.checkedResults[p.id] || compareHands(dealerEval, pEval);
      state.checkedResults[p.id] = {
        outcome: cmp.outcome,
        multiplier: cmp.multiplier,
        reason: cmp.reason,
        playerEval: pEval,
        dealerEval
      };
      state.revealedPlayerIds[p.id] = true;

      const amount = baseBet * (cmp.multiplier || 0);
      if (cmp.outcome === "dealer") {
        rawDeltas[p.id] -= amount;
        rawDeltas[dealer.id] += amount;
      } else if (cmp.outcome === "player") {
        rawDeltas[p.id] += amount;
        rawDeltas[dealer.id] -= amount;
      }

      comparisons.push({
        playerId: p.id,
        name: p.name,
        outcome: cmp.outcome,
        multiplier: cmp.multiplier || 0,
        reason: cmp.reason,
        eval: pEval
      });
    }

    state.revealedPlayerIds[dealer.id] = true;

    const settled = CardChips.settleZeroSum(balancesById, rawDeltas);
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      p.chips = settled.balances[p.id];
    }

    const rankings = state.players
      .map((p) => {
        const delta = settled.deltas[p.id] || 0;
        return {
          playerId: p.id,
          name: p.name,
          isDealer: p.id === dealer.id,
          eval: evaluateHand(p.hand),
          chipDelta: delta,
          chipsAfter: settled.balances[p.id]
        };
      })
      .sort((a, b) => b.chipDelta - a.chipDelta);

    const bestDelta = rankings[0] ? rankings[0].chipDelta : 0;
    const winners = bestDelta > 0
      ? rankings.filter((r) => r.chipDelta === bestDelta).map((r) => r.playerId)
      : [];

    state.phase = "finished";
    state.status = "finished";
    state.currentPlayerIndex = state.dealerIndex;
    state.result = {
      winnerId: winners[0] || null,
      winners,
      isDraw: winners.length === 0,
      reason: reasonOverride || `Kết thúc ván ${state.config.roundNumber}. Nhà cái: ${dealerEval.label}.`,
      dealerId: dealer.id,
      dealerEval,
      comparisons,
      rankings,
      chipDeltas: settled.deltas
    };
  }

  function findNextPlayingPlayer(state, afterIndex) {
    const n = state.players.length;
    for (let step = 1; step <= n; step += 1) {
      const idx = (afterIndex + step) % n;
      if (idx === state.dealerIndex) continue;
      if (state.players[idx].status === "playing") return idx;
    }
    return -1;
  }

  function createState(config, players) {
    const cfg = config || {};
    const list = Array.isArray(players) ? players : [];
    if (list.length < 2 || list.length > 8) {
      throw new Error("Xì Dách cần từ 2 đến 8 người chơi.");
    }

    const baseBet =
      typeof cfg.baseBet === "number" && cfg.baseBet > 0 ? Math.floor(cfg.baseBet) : 50;
    const dealerMode = cfg.dealerMode === "fixed" ? "fixed" : "rotate";
    const roundNumber =
      typeof cfg.roundNumber === "number" && cfg.roundNumber >= 1
        ? Math.floor(cfg.roundNumber)
        : 1;
    const turnSeconds =
      typeof cfg.turnSeconds === "number" && cfg.turnSeconds > 0 ? cfg.turnSeconds : 20;

    const dealerIndex = dealerMode === "rotate" ? (roundNumber - 1) % list.length : 0;

    const deck = CardDeck.cryptoShuffle(CardDeck.createDeck(), cfg.rng);
    const dealt = CardDeck.deal(deck, list.length, 2);

    const statePlayers = list.map((p, idx) => {
      const hand = dealt.hands[idx] || [];
      const ev = evaluateHand(hand);
      const isSpecial = isSpecialOpening(ev);
      return {
        id: String(p.id),
        name: p.name || `Người chơi ${idx + 1}`,
        seatIndex: idx,
        chips: typeof p.chips === "number" && p.chips >= 0 ? Math.floor(p.chips) : 1000,
        isBot: Boolean(p.isBot),
        botLevel: p.botLevel || "medium",
        isDealer: idx === dealerIndex,
        status: isSpecial ? "standing" : "playing",
        hand
      };
    });

    const state = {
      game: "xi-dach",
      status: "playing",
      phase: "players",
      config: {
        dealerMode,
        baseBet,
        roundNumber,
        turnSeconds
      },
      players: statePlayers,
      dealerIndex,
      currentPlayerIndex: dealerIndex,
      deck: dealt.remaining,
      revealedPlayerIds: {},
      checkedResults: {},
      turnCount: 0,
      lastEvent: {
        type: "deal",
        playerId: statePlayers[dealerIndex].id,
        text: `Chia bài ván ${roundNumber}. Nhà cái: ${statePlayers[dealerIndex].name}.`
      },
      result: null
    };

    const dealerEval = evaluateHand(state.players[dealerIndex].hand);
    if (isSpecialOpening(dealerEval)) {
      settleRound(state, `Nhà cái ${state.players[dealerIndex].name} được ${dealerEval.label}!`);
      return state;
    }

    const firstIdx = findNextPlayingPlayer(state, dealerIndex);
    if (firstIdx === -1) {
      state.phase = "dealer";
      state.currentPlayerIndex = dealerIndex;
    } else {
      state.phase = "players";
      state.currentPlayerIndex = firstIdx;
    }

    return state;
  }

  function getLegalActions(state, playerId) {
    if (!state || state.status !== "playing") return [];
    const pid = String(playerId);
    const current = state.players[state.currentPlayerIndex];
    if (!current || current.id !== pid) return [];

    const actions = [];
    const ev = evaluateHand(current.hand);
    const canHit =
      state.deck.length > 0 &&
      current.hand.length < MAX_CARDS &&
      ev.type !== "quac" &&
      ev.type !== "ngu_linh" &&
      ev.type !== "xi_ban" &&
      ev.type !== "xi_dach";

    if (state.phase === "players") {
      if (canHit) {
        actions.push({ type: "hit", playerId: pid });
      }
      const canStand =
        ev.score >= MIN_PLAYER_STAND ||
        ev.type === "quac" ||
        ev.type === "ngu_linh" ||
        ev.type === "xi_ban" ||
        ev.type === "xi_dach" ||
        current.hand.length >= MAX_CARDS;
      if (canStand) {
        actions.push({ type: "stand", playerId: pid });
      }
      return actions;
    }

    if (state.phase === "dealer") {
      if (canHit) {
        actions.push({ type: "hit", playerId: pid });
      }

      const unchecked = state.players.filter(
        (p, idx) => idx !== state.dealerIndex && !state.revealedPlayerIds[p.id]
      );

      const canCheck =
        ev.score >= MIN_DEALER_CHECK ||
        ev.type === "quac" ||
        ev.type === "ngu_linh" ||
        current.hand.length >= MAX_CARDS;

      if (canCheck && unchecked.length > 0) {
        for (let i = 0; i < unchecked.length; i += 1) {
          actions.push({ type: "check", playerId: pid, targetId: unchecked[i].id });
        }
        actions.push({ type: "checkAll", playerId: pid });
      }

      const canStand =
        ev.score >= MIN_DEALER_STAND ||
        ev.type === "quac" ||
        ev.type === "ngu_linh" ||
        current.hand.length >= MAX_CARDS ||
        unchecked.length === 0;
      if (canStand) {
        actions.push({ type: "stand", playerId: pid });
      }
      return actions;
    }

    return [];
  }

  function applyAction(state, action) {
    if (!state || state.status !== "playing") {
      throw new Error("Ván bài đã kết thúc.");
    }
    if (!action || !action.type) {
      throw new Error("Hành động không hợp lệ.");
    }

    const pid = String(action.playerId);
    const legal = getLegalActions(state, pid);
    const isValid = legal.some(
      (a) => a.type === action.type && (a.targetId || null) === (action.targetId || null)
    );
    if (!isValid) {
      throw new Error(`Hành động ${action.type} không hợp lệ cho người chơi ${pid}.`);
    }

    const next = clone(state);
    const player = next.players[next.currentPlayerIndex];
    next.turnCount += 1;

    if (action.type === "hit") {
      const drawn = CardDeck.draw(next.deck, 1);
      const card = drawn.drawn[0];
      next.deck = drawn.remaining;
      player.hand.push(card);
      const ev = evaluateHand(player.hand);

      if (next.phase === "players") {
        if (ev.type === "quac" || ev.type === "ngu_linh" || player.hand.length >= MAX_CARDS) {
          player.status = "standing";
          next.lastEvent = {
            type: "hit_auto_stand",
            playerId: pid,
            text: `${player.name} rút thêm bài (${ev.label}).`
          };
          const nextIdx = findNextPlayingPlayer(next, next.currentPlayerIndex);
          if (nextIdx === -1) {
            next.phase = "dealer";
            next.currentPlayerIndex = next.dealerIndex;
          } else {
            next.currentPlayerIndex = nextIdx;
          }
        } else {
          next.lastEvent = {
            type: "hit",
            playerId: pid,
            text: `${player.name} rút thêm 1 lá.`
          };
        }
        return next;
      }

      // Dealer hit
      if (ev.type === "quac") {
        next.lastEvent = {
          type: "dealer_bust",
          playerId: pid,
          text: `Nhà cái ${player.name} quắc (${ev.score})!`
        };
        settleRound(next, `Nhà cái ${player.name} quắc (${ev.score}).`);
        return next;
      }

      next.lastEvent = {
        type: "hit",
        playerId: pid,
        text: `Nhà cái ${player.name} rút thêm 1 lá.`
      };
      return next;
    }

    if (action.type === "stand") {
      player.status = "standing";
      if (next.phase === "players") {
        next.lastEvent = {
          type: "stand",
          playerId: pid,
          text: `${player.name} dằn bài.`
        };
        const nextIdx = findNextPlayingPlayer(next, next.currentPlayerIndex);
        if (nextIdx === -1) {
          next.phase = "dealer";
          next.currentPlayerIndex = next.dealerIndex;
        } else {
          next.currentPlayerIndex = nextIdx;
        }
        return next;
      }

      // Dealer stands -> settle all remaining players
      settleRound(next, `Nhà cái ${player.name} dằn và mở hết bài.`);
      return next;
    }

    if (action.type === "check") {
      const targetId = String(action.targetId);
      const target = next.players.find((p) => p.id === targetId);
      const dealerEval = evaluateHand(player.hand);
      const targetEval = evaluateHand(target.hand);
      const cmp = compareHands(dealerEval, targetEval);

      next.revealedPlayerIds[targetId] = true;
      next.checkedResults[targetId] = {
        outcome: cmp.outcome,
        multiplier: cmp.multiplier,
        reason: cmp.reason,
        playerEval: targetEval,
        dealerEval
      };
      next.lastEvent = {
        type: "check",
        playerId: pid,
        targetId,
        text: `Nhà cái xét bài ${target.name}: ${cmp.reason}.`
      };

      const remainingUnchecked = next.players.filter(
        (p, idx) => idx !== next.dealerIndex && !next.revealedPlayerIds[p.id]
      );
      if (remainingUnchecked.length === 0) {
        settleRound(next, `Nhà cái ${player.name} đã xét hết bài.`);
      }
      return next;
    }

    if (action.type === "checkAll") {
      settleRound(next, `Nhà cái ${player.name} xét tất cả nhà con.`);
      return next;
    }

    return next;
  }

  function getPlayerView(state, playerId) {
    const viewerId = playerId === null || playerId === undefined ? null : String(playerId);
    const viewer = viewerId ? state.players.find((p) => p.id === viewerId) : null;
    const over = isGameOver(state);

    const handCounts = {};
    const revealedHands = {};
    const players = state.players.map((p) => {
      handCounts[p.id] = p.hand.length;
      const isRevealed = over || Boolean(state.revealedPlayerIds[p.id]);
      if (isRevealed) {
        revealedHands[p.id] = clone(p.hand);
      }
      return {
        id: p.id,
        name: p.name,
        seatIndex: p.seatIndex,
        chips: p.chips,
        isBot: p.isBot,
        botLevel: p.botLevel,
        isDealer: p.isDealer,
        status: p.status,
        cardCount: p.hand.length,
        isRevealed,
        checkedResult: isRevealed && state.checkedResults[p.id] ? clone(state.checkedResults[p.id]) : null
      };
    });

    const current = state.players[state.currentPlayerIndex] || null;
    const myHand = viewer ? clone(viewer.hand) : [];

    return {
      game: "xi-dach",
      viewerId,
      status: state.status,
      phase: state.phase,
      config: clone(state.config),
      players,
      dealerIndex: state.dealerIndex,
      dealerId: state.players[state.dealerIndex] ? state.players[state.dealerIndex].id : null,
      currentPlayerIndex: state.currentPlayerIndex,
      currentPlayerId: current ? current.id : null,
      myHand,
      myEval: viewer ? evaluateHand(myHand) : null,
      handCounts,
      deckCount: state.deck.length,
      revealedHands,
      checkedResults: clone(state.checkedResults),
      turnCount: state.turnCount,
      lastEvent: state.lastEvent ? clone(state.lastEvent) : null,
      result: over ? clone(state.result) : null
    };
  }

  return {
    MAX_CARDS,
    MIN_PLAYER_STAND,
    MIN_DEALER_CHECK,
    MIN_DEALER_STAND,
    calculateOptimalScore,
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
