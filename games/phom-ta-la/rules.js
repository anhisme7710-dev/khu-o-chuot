(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["phom-ta-la"] = root.KOC.GameModules["phom-ta-la"] || {};
    root.KOC.GameModules["phom-ta-la"]["rules"] = factory();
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

  // Phỏm rank order: A=1 .. K=13
  const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  const SUITS = ["S", "C", "D", "H"];
  const RANK_VALUE = {};
  for (let i = 0; i < RANKS.length; i += 1) {
    RANK_VALUE[RANKS[i]] = i + 1;
  }
  const SUIT_VALUE = { S: 0, C: 1, D: 2, H: 3 };
  const SUIT_SYMBOL = { S: "♠", C: "♣", D: "♦", H: "♥" };

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function rankValue(card) {
    if (!card || !Object.prototype.hasOwnProperty.call(RANK_VALUE, card.rank)) return 0;
    return RANK_VALUE[card.rank];
  }

  function cardPoints(card) {
    return rankValue(card);
  }

  function cardLabel(card) {
    if (!card) return "?";
    return card.rank + (SUIT_SYMBOL[card.suit] || card.suit);
  }

  function sortCards(cards) {
    return cards.slice().sort((a, b) => {
      const ra = rankValue(a);
      const rb = rankValue(b);
      if (ra !== rb) return ra - rb;
      return (SUIT_VALUE[a.suit] || 0) - (SUIT_VALUE[b.suit] || 0);
    });
  }

  function sortBySuit(cards) {
    return cards.slice().sort((a, b) => {
      const sa = SUIT_VALUE[a.suit] || 0;
      const sb = SUIT_VALUE[b.suit] || 0;
      if (sa !== sb) return sa - sb;
      return rankValue(a) - rankValue(b);
    });
  }

  function isValidPhom(cards) {
    if (!Array.isArray(cards) || cards.length < 3) return false;
    const seen = new Set();
    for (let i = 0; i < cards.length; i += 1) {
      const c = cards[i];
      if (!c || !Object.prototype.hasOwnProperty.call(RANK_VALUE, c.rank) || !Object.prototype.hasOwnProperty.call(SUIT_VALUE, c.suit)) {
        return false;
      }
      const id = c.id || c.rank + c.suit;
      if (seen.has(id)) return false;
      seen.add(id);
    }

    // Check set (3 or 4 same rank)
    const allSameRank = cards.every((c) => c.rank === cards[0].rank);
    if (allSameRank) {
      return cards.length === 3 || cards.length === 4;
    }

    // Check run (>=3 consecutive same suit, A=1..K=13)
    const suit = cards[0].suit;
    if (!cards.every((c) => c.suit === suit)) return false;
    const sorted = sortCards(cards);
    for (let i = 1; i < sorted.length; i += 1) {
      if (rankValue(sorted[i]) !== rankValue(sorted[i - 1]) + 1) return false;
    }
    return true;
  }

  function listAllCandidatePhoms(cards) {
    const candidates = [];
    const byRank = {};
    const bySuit = {};

    for (let i = 0; i < cards.length; i += 1) {
      const c = cards[i];
      if (!byRank[c.rank]) byRank[c.rank] = [];
      byRank[c.rank].push(c);
      if (!bySuit[c.suit]) bySuit[c.suit] = [];
      bySuit[c.suit].push(c);
    }

    // Sets (3 or 4 of same rank)
    for (const r of Object.keys(byRank)) {
      const g = byRank[r];
      if (g.length >= 3) {
        if (g.length === 3) {
          candidates.push(g.slice());
        } else {
          // 4-card set + all 3-card subsets
          candidates.push(g.slice());
          for (let skip = 0; skip < g.length; skip += 1) {
            candidates.push(g.filter((_, idx) => idx !== skip));
          }
        }
      }
    }

    // Runs (consecutive same suit)
    for (const s of Object.keys(bySuit)) {
      const g = bySuit[s].slice().sort((a, b) => rankValue(a) - rankValue(b));
      let start = 0;
      while (start < g.length) {
        let end = start;
        while (end + 1 < g.length && rankValue(g[end + 1]) === rankValue(g[end]) + 1) {
          end += 1;
        }
        const runLen = end - start + 1;
        if (runLen >= 3) {
          for (let i = start; i <= end - 2; i += 1) {
            for (let j = i + 2; j <= end; j += 1) {
              candidates.push(g.slice(i, j + 1));
            }
          }
        }
        start = end + 1;
      }
    }

    return candidates;
  }

  function findBestPhoms(cards, requiredCardIds) {
    if (!Array.isArray(cards) || cards.length < 3) {
      return { phoms: [], deadwood: Array.isArray(cards) ? cards.slice() : [], deadwoodPoints: computeDeadwood(cards || []) };
    }
    const reqSet = requiredCardIds instanceof Set
      ? requiredCardIds
      : new Set(Array.isArray(requiredCardIds) ? requiredCardIds : []);
    const candidates = listAllCandidatePhoms(cards);
    if (candidates.length === 0) {
      return { phoms: [], deadwood: cards.slice(), deadwoodPoints: computeDeadwood(cards) };
    }

    const idToIdx = {};
    for (let i = 0; i < cards.length; i += 1) idToIdx[cards[i].id] = i;

    const candMasks = candidates.map((phom) => {
      let mask = 0;
      let pts = 0;
      for (let i = 0; i < phom.length; i += 1) {
        mask |= 1 << idToIdx[phom[i].id];
        pts += cardPoints(phom[i]);
      }
      return { phom, mask, pts, len: phom.length };
    });

    // Sort strongest/longest candidates first for fast pruning
    candMasks.sort((a, b) => (b.pts !== a.pts ? b.pts - a.pts : b.len - a.len));
    // Cap candidate list to avoid pathological recursion in huge hands (hands are <=10 cards)
    const totalMask = (1 << cards.length) - 1;
    let reqMask = 0;
    for (const id of reqSet) {
      if (idToIdx[id] !== undefined) reqMask |= 1 << idToIdx[id];
    }

    let bestScore = -1;
    let bestPhoms = [];
    let bestMask = 0;
    let nodes = 0;

    function scoreMask(usedMask, phomList) {
      if ((usedMask & reqMask) !== reqMask) return -1;
      let savedPts = 0;
      for (let i = 0; i < cards.length; i += 1) {
        if (usedMask & (1 << i)) savedPts += cardPoints(cards[i]);
      }
      // Prefer more phoms when points saved tie, then fewer leftovers
      return savedPts * 100 + phomList.length * 10;
    }

    function dfs(startIdx, usedMask, chosen) {
      nodes += 1;
      if (nodes > 4000) return;
      const sc = scoreMask(usedMask, chosen);
      if (sc > bestScore) {
        bestScore = sc;
        bestPhoms = chosen.slice();
        bestMask = usedMask;
      }
      if (usedMask === totalMask) return;
      for (let i = startIdx; i < candMasks.length; i += 1) {
        const cm = candMasks[i];
        if ((cm.mask & usedMask) !== 0) continue;
        chosen.push(cm.phom);
        dfs(i + 1, usedMask | cm.mask, chosen);
        chosen.pop();
      }
    }

    dfs(0, 0, []);

    if (bestScore < 0) {
      return { phoms: [], deadwood: cards.slice(), deadwoodPoints: computeDeadwood(cards) };
    }
    const deadwood = [];
    for (let i = 0; i < cards.length; i += 1) {
      if ((bestMask & (1 << i)) === 0) deadwood.push(cards[i]);
    }
    return {
      phoms: bestPhoms.map((p) => sortCards(p)),
      deadwood,
      deadwoodPoints: computeDeadwood(deadwood)
    };
  }

  function computeDeadwood(cards) {
    if (!Array.isArray(cards)) return 0;
    let sum = 0;
    for (let i = 0; i < cards.length; i += 1) {
      sum += cardPoints(cards[i]);
    }
    return sum;
  }

  function canEatCard(hand, eatenCard, existingEatenIds) {
    if (!eatenCard || !Array.isArray(hand)) return false;
    const pool = hand.concat([eatenCard]);
    const req = new Set(existingEatenIds || []);
    req.add(eatenCard.id);
    // Check if there exists a valid phỏm containing eatenCard AND all previously eaten cards remain covered
    const best = findBestPhoms(pool, req);
    return best.phoms.length > 0;
  }

  function canLayoffOntoPhom(card, phomCards) {
    if (!card || !Array.isArray(phomCards) || phomCards.length < 3) return false;
    return isValidPhom(phomCards.concat([card]));
  }

  function hasUKhan(hand) {
    if (!Array.isArray(hand) || hand.length < 9) return false;
    // Ù khan: no pair (same rank) AND no same-suit consecutive pair (cạ sảnh)
    for (let i = 0; i < hand.length; i += 1) {
      for (let j = i + 1; j < hand.length; j += 1) {
        if (hand[i].rank === hand[j].rank) return false;
        if (
          hand[i].suit === hand[j].suit &&
          Math.abs(rankValue(hand[i]) - rankValue(hand[j])) === 1
        ) {
          return false;
        }
      }
    }
    return true;
  }

  function isHandU(player) {
    const hand = player.hand || [];
    const hasAnyPhom = (player.melds || []).length > 0;
    if (hand.length === 0) return hasAnyPhom;
    const best = findBestPhoms(hand, new Set(player.eatenCardIds || []));
    return best.deadwood.length === 0 && (hasAnyPhom || best.phoms.length > 0);
  }

  function findDen3CayPlayer(state, winnerId) {
    if (!state.config.enableDen3Cay) return null;
    const winner = state.players.find((p) => p.id === winnerId);
    if (!winner || !winner.fedBy) return null;
    for (const [feederId, count] of Object.entries(winner.fedBy)) {
      if (count >= 3 && feederId !== winnerId) return feederId;
    }
    return null;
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

    // Ensure every player's final deadwood score is computed accurately
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      const hasMeld = (p.melds || []).length > 0;
      p.chay = winType === "u" || winType === "u_khan" ? false : !hasMeld;
      if (hasMeld) {
        p.deadwoodPoints = computeDeadwood(p.hand);
      } else {
        // If player hasn't melded yet (e.g. game ended early via U), still compute deadwood of hand
        p.deadwoodPoints = computeDeadwood(p.hand);
      }
    }

    const denPlayerId = findDen3CayPlayer(state, winnerId);
    const isInstantU = winType === "u" || winType === "u_khan";

    if (isInstantU) {
      const unit = baseBet * 3;
      if (denPlayerId) {
        const total = unit * (state.players.length - 1);
        rawDeltas[denPlayerId] -= total;
        rawDeltas[winnerId] += total;
      } else {
        for (let i = 0; i < state.players.length; i += 1) {
          const p = state.players[i];
          if (p.id === winnerId) continue;
          rawDeltas[p.id] -= unit;
          rawDeltas[winnerId] += unit;
        }
      }
    } else {
      // Normal scoring: non-cháy ranked before cháy; tie-break lower deadwoodPoints then seatIndex
      const ordered = state.players.slice().sort((a, b) => {
        if (a.chay !== b.chay) return a.chay ? 1 : -1;
        if (a.deadwoodPoints !== b.deadwoodPoints) return a.deadwoodPoints - b.deadwoodPoints;
        return a.seatIndex - b.seatIndex;
      });
      winnerId = ordered[0].id;

      let totalLoss = 0;
      for (let idx = 1; idx < ordered.length; idx += 1) {
        const loser = ordered[idx];
        const penalty = loser.chay ? baseBet * 2 : baseBet;
        if (denPlayerId && denPlayerId !== winnerId) {
          totalLoss += penalty;
        } else {
          rawDeltas[loser.id] -= penalty;
          rawDeltas[winnerId] += penalty;
        }
      }
      if (denPlayerId && denPlayerId !== winnerId && totalLoss > 0) {
        rawDeltas[denPlayerId] -= totalLoss;
        rawDeltas[winnerId] += totalLoss;
      }
    }

    const settled = CardChips.settleZeroSum(balancesById, rawDeltas);
    for (let i = 0; i < state.players.length; i += 1) {
      state.players[i].chips = settled.balances[state.players[i].id];
    }

    const ranked = state.players.slice().sort((a, b) => {
      if (a.id === winnerId) return -1;
      if (b.id === winnerId) return 1;
      if (a.chay !== b.chay) return a.chay ? 1 : -1;
      if (a.deadwoodPoints !== b.deadwoodPoints) return a.deadwoodPoints - b.deadwoodPoints;
      return a.seatIndex - b.seatIndex;
    });

    const winner = state.players.find((p) => p.id === winnerId);
    const denPlayer = denPlayerId ? state.players.find((p) => p.id === denPlayerId) : null;

    const rankings = ranked.map((p, idx) => ({
      playerId: p.id,
      name: p.name,
      rank: idx + 1,
      rankLabel:
        p.id === winnerId
          ? winType === "u_khan"
            ? "Ù khan"
            : winType === "u"
              ? "Ù!"
              : "Nhất"
          : p.id === denPlayerId
            ? "Đền 3 cây"
            : p.chay
              ? "Cháy"
              : "Hạng " + (idx + 1),
      deadwoodPoints: p.deadwoodPoints,
      meldCount: (p.melds || []).length,
      chay: Boolean(p.chay),
      chipDelta: settled.deltas[p.id] || 0,
      chipsAfter: settled.balances[p.id]
    }));

    let reason = (winner ? winner.name : winnerId) + " thắng ván bài!";
    if (winType === "u_khan") reason = (winner ? winner.name : winnerId) + " Ù KHAN ngay sau khi chia bài!";
    else if (winType === "u") reason = (winner ? winner.name : winnerId) + " Ù TRÒN!";
    if (denPlayer) reason += " (" + denPlayer.name + " Đền 3 cây!)";

    state.status = "finished";
    state.result = {
      winnerId,
      winners: [winnerId],
      isDraw: false,
      winType,
      denPlayerId: denPlayerId || null,
      reason,
      rankings,
      chipDeltas: settled.deltas
    };
  }

  function createState(config, players) {
    const cfg = config || {};
    const list = Array.isArray(players) ? players.slice(0, 4) : [];
    if (list.length < 2) {
      throw new Error("Phỏm Tá Lả cần từ 2 đến 4 người chơi.");
    }

    const baseBet = Math.max(10, Math.floor(Number(cfg.baseBet) || 50));
    const turnSeconds = Math.max(10, Math.floor(Number(cfg.turnSeconds) || 25));
    const allowUKhan = cfg.allowUKhan !== false;
    const enableDen3Cay = cfg.enableDen3Cay !== false;
    const rng = typeof cfg.rng === "function" ? cfg.rng : undefined;

    const deck = CardDeck.cryptoShuffle(CardDeck.createDeck({ jokers: false }), rng);
    const dealt = CardDeck.deal(deck, list.length, 9);
    let remaining = dealt.remaining;

    let startIdx = 0;
    if (cfg.previousWinnerId) {
      const prevIdx = list.findIndex((p) => String(p.id) === String(cfg.previousWinnerId));
      if (prevIdx >= 0) startIdx = prevIdx;
    } else if (typeof cfg.roundNumber === "number" && cfg.roundNumber > 1) {
      startIdx = (cfg.roundNumber - 1) % list.length;
    }

    // Give first player the 10th card
    const extra = CardDeck.draw(remaining, 1);
    remaining = extra.remaining;
    const firstHand = (dealt.hands[startIdx] || []).concat(extra.drawn);
    dealt.hands[startIdx] = firstHand;

    const normalizedPlayers = list.map((p, idx) => ({
      id: String(p.id),
      name: p.name ? String(p.name) : "Người chơi " + (idx + 1),
      seatIndex: idx,
      chips: typeof p.chips === "number" ? Math.max(0, Math.floor(p.chips)) : 1000,
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || "medium",
      hand: sortCards(dealt.hands[idx] || []),
      discards: [],
      melds: [],
      eatenCardIds: [],
      fedBy: {},
      discardCount: 0,
      deadwoodPoints: 0,
      chay: false
    }));

    const state = {
      game: "phom-ta-la",
      config: { baseBet, turnSeconds, allowUKhan, enableDen3Cay },
      players: normalizedPlayers,
      deck: remaining,
      currentPlayerIndex: startIdx,
      phase: "discard", // "draw" | "meld" | "layoff" | "discard"
      lastDiscard: null, // { playerId, card }
      turnCount: 0,
      status: "playing",
      result: null,
      lastEvent: {
        type: "start",
        playerId: normalizedPlayers[startIdx].id,
        text: "Bắt đầu ván Phỏm! " + normalizedPlayers[startIdx].name + " có 10 lá, đánh trước."
      }
    };

    if (allowUKhan) {
      for (let step = 0; step < normalizedPlayers.length; step += 1) {
        const idx = (startIdx + step) % normalizedPlayers.length;
        if (hasUKhan(normalizedPlayers[idx].hand)) {
          settleGame(state, normalizedPlayers[idx].id, "u_khan");
          state.lastEvent = {
            type: "u_khan",
            playerId: normalizedPlayers[idx].id,
            text: normalizedPlayers[idx].name + " Ù KHAN!"
          };
          break;
        }
      }
    }

    return state;
  }

  function isGameOver(state) {
    return !state || state.status === "finished" || Boolean(state.result);
  }

  function getResult(state) {
    if (!isGameOver(state)) return null;
    return clone(state.result);
  }

  function getLegalLayoffs(state, player) {
    if (!player || (player.melds || []).length === 0) return [];
    const actions = [];
    for (let ci = 0; ci < player.hand.length; ci += 1) {
      const card = player.hand[ci];
      for (let pi = 0; pi < state.players.length; pi += 1) {
        const target = state.players[pi];
        const melds = target.melds || [];
        for (let mi = 0; mi < melds.length; mi += 1) {
          if (canLayoffOntoPhom(card, melds[mi])) {
            actions.push({
              type: "layoff",
              playerId: player.id,
              cardId: card.id,
              targetPlayerId: target.id,
              phomIndex: mi
            });
          }
        }
      }
    }
    return actions;
  }

  function getLegalActions(state, playerId) {
    if (!state || isGameOver(state)) return [];
    const current = state.players[state.currentPlayerIndex];
    if (!current) return [];
    if (playerId !== undefined && playerId !== null && String(playerId) !== current.id) {
      return [];
    }

    const actions = [];

    if (state.phase === "draw") {
      if (state.deck.length > 0) {
        actions.push({ type: "draw", playerId: current.id });
      }
      if (
        state.lastDiscard &&
        state.lastDiscard.card &&
        state.lastDiscard.playerId !== current.id &&
        canEatCard(current.hand, state.lastDiscard.card, current.eatenCardIds)
      ) {
        actions.push({ type: "eat", playerId: current.id });
      }
      return actions;
    }

    if (state.phase === "meld") {
      const best = findBestPhoms(current.hand, new Set(current.eatenCardIds || []));
      if (best.phoms.length > 0) {
        actions.push({
          type: "meld",
          playerId: current.id,
          phoms: best.phoms.map((p) => p.map((c) => c.id))
        });
      }
      actions.push({ type: "skip", playerId: current.id });
      return actions;
    }

    if (state.phase === "layoff") {
      const layoffs = getLegalLayoffs(state, current);
      for (let i = 0; i < layoffs.length; i += 1) actions.push(layoffs[i]);
      actions.push({ type: "skip", playerId: current.id });
      return actions;
    }

    // phase === "discard"
    for (let i = 0; i < current.hand.length; i += 1) {
      actions.push({
        type: "discard",
        playerId: current.id,
        cardId: current.hand[i].id
      });
    }
    return actions;
  }

  function advanceAfterMeld(state, player) {
    if (player.hand.length === 0 && (player.melds || []).length > 0) {
      settleGame(state, player.id, "u");
      state.lastEvent = {
        type: "u",
        playerId: player.id,
        text: player.name + " Ù TRÒN!"
      };
      return;
    }
    const layoffs = getLegalLayoffs(state, player);
    if (layoffs.length > 0) {
      state.phase = "layoff";
    } else if (player.hand.length > 0) {
      state.phase = "discard";
    } else {
      // No cards left to discard
      settleGame(state, player.id, "normal");
    }
  }

  function applyAction(state, action) {
    if (!state || isGameOver(state)) {
      throw new Error("Ván bài đã kết thúc.");
    }
    if (!action || !action.type) {
      throw new Error("Hành động không hợp lệ.");
    }

    const next = clone(state);
    const current = next.players[next.currentPlayerIndex];
    if (!current || String(action.playerId) !== current.id) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    if (action.type === "draw") {
      if (next.phase !== "draw") throw new Error("Không phải pha bốc bài.");
      if (next.deck.length === 0) {
        settleGame(next, current.id, "normal");
        return next;
      }
      const drawn = CardDeck.draw(next.deck, 1);
      next.deck = drawn.remaining;
      if (drawn.drawn[0]) {
        current.hand.push(drawn.drawn[0]);
        current.hand = sortCards(current.hand);
      }
      next.turnCount += 1;
      next.lastEvent = {
        type: "draw",
        playerId: current.id,
        text: current.name + " bốc 1 lá."
      };

      // Check immediate Ù after drawing
      if (isHandU(current)) {
        const best = findBestPhoms(current.hand, new Set(current.eatenCardIds || []));
        if (best.phoms.length > 0) {
          current.melds = current.melds.concat(best.phoms);
          current.hand = best.deadwood;
        }
        settleGame(next, current.id, "u");
        next.lastEvent = { type: "u", playerId: current.id, text: current.name + " Ù!" };
        return next;
      }

      if (current.discardCount >= 3) {
        const best = findBestPhoms(current.hand, new Set(current.eatenCardIds || []));
        next.phase = best.phoms.length > 0 ? "meld" : "discard";
      } else {
        next.phase = "discard";
      }
      return next;
    }

    if (action.type === "eat") {
      if (next.phase !== "draw") throw new Error("Không phải pha ăn bài.");
      if (!next.lastDiscard || !next.lastDiscard.card || next.lastDiscard.playerId === current.id) {
        throw new Error("Không có lá bài để ăn.");
      }
      const eatenCard = next.lastDiscard.card;
      if (!canEatCard(current.hand, eatenCard, current.eatenCardIds)) {
        throw new Error("Lá bài này không tạo thành phỏm hợp lệ để ăn.");
      }
      const feeder = next.players.find((p) => p.id === next.lastDiscard.playerId);
      if (feeder) {
        const dIdx = feeder.discards.findIndex((c) => c.id === eatenCard.id);
        if (dIdx >= 0) feeder.discards.splice(dIdx, 1);
        current.fedBy[feeder.id] = (current.fedBy[feeder.id] || 0) + 1;
      }
      current.hand.push(eatenCard);
      current.hand = sortCards(current.hand);
      current.eatenCardIds.push(eatenCard.id);
      next.lastDiscard = null;
      next.turnCount += 1;
      next.lastEvent = {
        type: "eat",
        playerId: current.id,
        text: current.name + " ăn lá " + cardLabel(eatenCard) + "!"
      };

      // Check immediate Ù after eating
      if (isHandU(current)) {
        const best = findBestPhoms(current.hand, new Set(current.eatenCardIds || []));
        if (best.phoms.length > 0) {
          current.melds = current.melds.concat(best.phoms);
          current.hand = best.deadwood;
        }
        settleGame(next, current.id, "u");
        next.lastEvent = { type: "u", playerId: current.id, text: current.name + " Ù!" };
        return next;
      }

      if (current.discardCount >= 3) {
        const best = findBestPhoms(current.hand, new Set(current.eatenCardIds || []));
        next.phase = best.phoms.length > 0 ? "meld" : "discard";
      } else {
        next.phase = "discard";
      }
      return next;
    }

    if (action.type === "meld") {
      if (next.phase !== "meld") throw new Error("Chưa đến pha hạ phỏm.");
      const rawPhoms = Array.isArray(action.phoms) ? action.phoms : [];
      const usedIds = new Set();
      const validPhoms = [];
      for (let i = 0; i < rawPhoms.length; i += 1) {
        const ids = rawPhoms[i];
        if (!Array.isArray(ids) || ids.length < 3) {
          throw new Error("Mỗi phỏm cần ít nhất 3 lá.");
        }
        const cards = [];
        for (let j = 0; j < ids.length; j += 1) {
          const cid = ids[j];
          if (usedIds.has(cid)) throw new Error("Một lá bài không thể nằm trong 2 phỏm.");
          const cardObj = current.hand.find((c) => c.id === cid);
          if (!cardObj) throw new Error("Không tìm thấy lá bài trong tay.");
          usedIds.add(cid);
          cards.push(cardObj);
        }
        if (!isValidPhom(cards)) {
          throw new Error("Phỏm hạ xuống không hợp lệ.");
        }
        validPhoms.push(sortCards(cards));
      }

      current.melds = current.melds.concat(validPhoms);
      current.hand = current.hand.filter((c) => !usedIds.has(c.id));
      next.turnCount += 1;
      next.lastEvent = {
        type: "meld",
        playerId: current.id,
        text: current.name + " hạ " + validPhoms.length + " phỏm!"
      };
      advanceAfterMeld(next, current);
      return next;
    }

    if (action.type === "layoff") {
      if (next.phase !== "layoff") throw new Error("Chưa đến pha gửi bài.");
      if ((current.melds || []).length === 0) {
        throw new Error("Phải có ít nhất 1 phỏm mới được gửi bài.");
      }
      const cardIdx = current.hand.findIndex((c) => c.id === action.cardId);
      if (cardIdx < 0) throw new Error("Không tìm thấy lá bài trong tay.");
      const target = next.players.find((p) => p.id === String(action.targetPlayerId));
      if (!target || !target.melds || !target.melds[action.phomIndex]) {
        throw new Error("Phỏm nhận gửi không hợp lệ.");
      }
      const card = current.hand[cardIdx];
      if (!canLayoffOntoPhom(card, target.melds[action.phomIndex])) {
        throw new Error("Lá bài này không thể gửi vào phỏm đã chọn.");
      }
      target.melds[action.phomIndex].push(card);
      target.melds[action.phomIndex] = sortCards(target.melds[action.phomIndex]);
      current.hand.splice(cardIdx, 1);
      next.turnCount += 1;
      next.lastEvent = {
        type: "layoff",
        playerId: current.id,
        text: current.name + " gửi " + cardLabel(card) + " vào phỏm của " + target.name + "!"
      };
      advanceAfterMeld(next, current);
      return next;
    }

    if (action.type === "skip") {
      if (next.phase === "meld") {
        next.turnCount += 1;
        next.lastEvent = {
          type: "skip",
          playerId: current.id,
          text: current.name + " không hạ phỏm."
        };
        next.phase = current.hand.length > 0 ? "discard" : "discard";
        return next;
      }
      if (next.phase === "layoff") {
        next.turnCount += 1;
        next.lastEvent = {
          type: "skip",
          playerId: current.id,
          text: current.name + " bỏ qua gửi bài."
        };
        next.phase = "discard";
        return next;
      }
      throw new Error("Không thể bỏ qua ở pha này.");
    }

    if (action.type === "discard") {
      if (next.phase !== "discard") throw new Error("Chưa đến pha đánh bài.");
      const cardIdx = current.hand.findIndex((c) => c.id === action.cardId);
      if (cardIdx < 0) throw new Error("Không tìm thấy lá bài trong tay.");
      const card = current.hand.splice(cardIdx, 1)[0];
      current.discards.push(card);
      current.discardCount += 1;
      next.lastDiscard = { playerId: current.id, card };
      next.turnCount += 1;
      next.lastEvent = {
        type: "discard",
        playerId: current.id,
        text: current.name + " đánh " + cardLabel(card) + "."
      };

      // Check Ù right after discarding
      if (isHandU(current)) {
        const best = findBestPhoms(current.hand, new Set(current.eatenCardIds || []));
        if (best.phoms.length > 0) {
          current.melds = current.melds.concat(best.phoms);
          current.hand = best.deadwood;
        }
        settleGame(next, current.id, "u");
        next.lastEvent = { type: "u", playerId: current.id, text: current.name + " Ù TRÒN!" };
        return next;
      }

      // Check if all players completed 4 discards
      const allDone = next.players.every((p) => p.discardCount >= 4);
      if (allDone) {
        settleGame(next, current.id, "normal");
        return next;
      }

      // Advance to next player
      const nextIdx = (next.currentPlayerIndex + 1) % next.players.length;
      next.currentPlayerIndex = nextIdx;
      const nextPlayer = next.players[nextIdx];

      // If deck is empty and next player cannot eat, end game cleanly
      const canNextEat =
        next.lastDiscard &&
        next.lastDiscard.card &&
        next.lastDiscard.playerId !== nextPlayer.id &&
        canEatCard(nextPlayer.hand, next.lastDiscard.card, nextPlayer.eatenCardIds);
      if (next.deck.length === 0 && !canNextEat) {
        settleGame(next, current.id, "normal");
        return next;
      }

      next.phase = "draw";
      return next;
    }

    throw new Error("Loại hành động không được hỗ trợ.");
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
        discards: clone(p.discards),
        melds: clone(p.melds),
        eatenCardIds: p.eatenCardIds.slice(),
        discardCount: p.discardCount,
        deadwoodPoints: over ? p.deadwoodPoints : null,
        chay: over ? Boolean(p.chay) : false,
        cardCount: p.hand.length
      };
    });

    return {
      game: "phom-ta-la",
      viewerId,
      status: state.status,
      config: clone(state.config),
      players,
      currentPlayerIndex: state.currentPlayerIndex,
      currentPlayerId: current ? current.id : null,
      phase: state.phase,
      deckCount: (state.deck || []).length,
      lastDiscard: state.lastDiscard ? clone(state.lastDiscard) : null,
      myHand: viewer ? clone(viewer.hand) : [],
      handCounts,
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
    cardPoints,
    cardLabel,
    sortCards,
    sortBySuit,
    isValidPhom,
    findBestPhoms,
    computeDeadwood,
    canEatCard,
    canLayoffOntoPhom,
    hasUKhan,
    isHandU,
    createState,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
