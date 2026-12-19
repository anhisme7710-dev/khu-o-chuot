(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["phom-ta-la"] = root.KOC.GameModules["phom-ta-la"] || {};
    root.KOC.GameModules["phom-ta-la"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["phom-ta-la"].rules;

  function pickRandom(list, rng) {
    const fn = typeof rng === "function" ? rng : Math.random;
    const idx = Math.floor(Math.min(Math.max(Number(fn()), 0), 0.999999) * list.length);
    return list[idx];
  }

  function legalFromView(view, playerId) {
    const fakePlayers = (view.players || []).map((p) => ({
      id: p.id,
      hand: p.id === String(playerId) ? (view.myHand || []) : [],
      melds: p.melds || [],
      eatenCardIds: p.eatenCardIds || [],
      discards: p.discards || [],
      discardCount: p.discardCount || 0
    }));
    const curIdx = Math.max(0, fakePlayers.findIndex((p) => p.id === String(playerId)));
    const fakeState = {
      status: view.status,
      phase: view.phase,
      deck: new Array(view.deckCount || 0).fill(null),
      lastDiscard: view.lastDiscard || null,
      players: fakePlayers,
      currentPlayerIndex: curIdx
    };
    return rules.getLegalActions(fakeState, playerId);
  }

  function isCaWith(card, other) {
    if (!card || !other || card.id === other.id) return false;
    if (card.rank === other.rank) return true;
    if (card.suit === other.suit) {
      const diff = Math.abs(rules.rankValue(card) - rules.rankValue(other));
      return diff === 1 || diff === 2;
    }
    return false;
  }

  function countCa(card, hand) {
    let count = 0;
    for (let i = 0; i < hand.length; i += 1) {
      if (isCaWith(card, hand[i])) count += 1;
    }
    return count;
  }

  function chooseDiscard(view, playerId, level) {
    const hand = Array.isArray(view.myHand) ? view.myHand : [];
    if (hand.length === 0) return null;

    const me = (view.players || []).find((p) => p.id === String(playerId));
    const eatenSet = new Set(me && me.eatenCardIds ? me.eatenCardIds : []);
    const best = rules.findBestPhoms(hand, eatenSet);
    const protectedIds = new Set();
    for (let i = 0; i < best.phoms.length; i += 1) {
      for (let j = 0; j < best.phoms[i].length; j += 1) {
        protectedIds.add(best.phoms[i][j].id);
      }
    }

    // Collect seen cards for hard bot
    const seenIds = new Set(hand.map((c) => c.id));
    const nextIdx = ((view.currentPlayerIndex || 0) + 1) % Math.max(1, (view.players || []).length);
    const nextPlayer = (view.players || [])[nextIdx];
    const nextEatenRanks = new Set();
    if (view.players) {
      for (const p of view.players) {
        for (const d of p.discards || []) seenIds.add(d.id);
        for (const m of p.melds || []) {
          for (const c of m) seenIds.add(c.id);
        }
      }
    }
    if (nextPlayer && Array.isArray(nextPlayer.eatenCardIds)) {
      for (const cid of nextPlayer.eatenCardIds) {
        nextEatenRanks.add(cid.slice(0, -1));
      }
    }

    let bestCard = hand[0];
    let bestScore = -Infinity;

    for (let i = 0; i < hand.length; i += 1) {
      const c = hand[i];
      let score = rules.cardPoints(c) * 3; // prefer discarding high-point deadwood
      if (protectedIds.has(c.id)) score -= 200;
      if (eatenSet.has(c.id)) score -= 500;
      const ca = countCa(c, hand);
      score -= ca * 18;

      if (level === "hard") {
        // Prefer discarding cards that match nothing left in the deck
        const sameRankSeen = rules.SUITS.filter((s) => seenIds.has(c.rank + s)).length;
        score += sameRankSeen * 4;
        // Avoid feeding the next player's known eaten rank
        if (nextEatenRanks.has(c.rank)) score -= 14;
      }

      if (score > bestScore) {
        bestScore = score;
        bestCard = c;
      }
    }

    return { type: "discard", playerId: String(playerId), cardId: bestCard.id };
  }

  function chooseAction(stateOrView, playerId, level, rng) {
    if (!stateOrView) return null;
    const view = Array.isArray(stateOrView.myHand)
      ? stateOrView
      : rules.getPlayerView(stateOrView, playerId);

    const legal = legalFromView(view, playerId);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];

    const lv = level || "medium";
    if (lv === "easy") {
      return pickRandom(legal, rng);
    }

    if (view.phase === "draw") {
      const eatAction = legal.find((a) => a.type === "eat");
      if (eatAction) return eatAction;
      return legal.find((a) => a.type === "draw") || legal[0];
    }

    if (view.phase === "meld") {
      return legal.find((a) => a.type === "meld") || legal[0];
    }

    if (view.phase === "layoff") {
      const layoffs = legal.filter((a) => a.type === "layoff");
      if (layoffs.length === 0) return legal.find((a) => a.type === "skip") || legal[0];
      // Lay off highest-point card first
      const byId = {};
      for (const c of view.myHand || []) byId[c.id] = c;
      layoffs.sort((a, b) => rules.cardPoints(byId[b.cardId]) - rules.cardPoints(byId[a.cardId]));
      return layoffs[0];
    }

    return chooseDiscard(view, playerId, lv) || legal[0];
  }

  return { chooseAction };
});
