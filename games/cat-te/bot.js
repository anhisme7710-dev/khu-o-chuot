(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["cat-te"] = root.KOC.GameModules["cat-te"] || {};
    root.KOC.GameModules["cat-te"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["cat-te"].rules;

  function pickRandom(list, rng) {
    const fn = typeof rng === "function" ? rng : Math.random;
    const idx = Math.floor(Math.min(Math.max(Number(fn()), 0), 0.999999) * list.length);
    return list[idx];
  }

  function legalActionsFromView(view, playerId) {
    const fakeState = {
      status: view.status,
      round: view.round,
      currentPlayerIndex: 0,
      currentTrick: Array.isArray(view.currentTrick) ? view.currentTrick : [],
      players: [
        {
          id: String(playerId),
          hand: Array.isArray(view.myHand) ? view.myHand : [],
          eliminated: false
        }
      ]
    };
    return rules.getLegalActions(fakeState, playerId);
  }

  function countHigherUnseen(card, seenIds) {
    const myVal = rules.rankValue(card);
    let count = 0;
    for (let i = 0; i < rules.RANKS.length; i += 1) {
      if (i <= myVal) continue;
      const id = rules.RANKS[i] + card.suit;
      if (!seenIds.has(id)) count += 1;
    }
    return count;
  }

  function collectSeenCardIds(view) {
    const seen = new Set();
    const myHand = Array.isArray(view.myHand) ? view.myHand : [];
    for (let i = 0; i < myHand.length; i += 1) seen.add(myHand[i].id);
    const cur = Array.isArray(view.currentTrick) ? view.currentTrick : [];
    for (let i = 0; i < cur.length; i += 1) {
      if (cur[i].card && cur[i].card.id) seen.add(cur[i].card.id);
    }
    const hist = Array.isArray(view.trickHistory) ? view.trickHistory : [];
    for (let i = 0; i < hist.length; i += 1) {
      const plays = hist[i].plays || [];
      for (let j = 0; j < plays.length; j += 1) {
        if (plays[j].card && plays[j].card.id) seen.add(plays[j].card.id);
      }
    }
    return seen;
  }

  function chooseAction(stateOrView, playerId, level, rng) {
    if (!stateOrView) return null;
    const view = Array.isArray(stateOrView.myHand)
      ? stateOrView
      : rules.getPlayerView(stateOrView, playerId);

    const legal = legalActionsFromView(view, playerId);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];

    const lv = level || "medium";
    const hand = Array.isArray(view.myHand) ? view.myHand : [];
    const byId = {};
    for (let i = 0; i < hand.length; i += 1) byId[hand[i].id] = hand[i];

    if (lv === "easy") {
      return pickRandom(legal, rng);
    }

    const me = (view.players || []).find((p) => p.id === String(playerId));
    const myWins = me ? me.roundWins : 0;
    const round = view.round || 1;
    const beats = legal.filter((a) => !a.faceDown);
    const discards = legal.filter((a) => a.faceDown);
    const isLeading = (view.currentTrick || []).length === 0;
    const seen = collectSeenCardIds(view);

    // Leading
    if (isLeading) {
      const sorted = beats.slice().sort((a, b) => rules.rankValue(byId[b.cardId]) - rules.rankValue(byId[a.cardId]));
      if (round >= 5) {
        if (lv === "hard") {
          // Lead the card with fewest unseen higher cards (boss first!)
          sorted.sort((a, b) => {
            const ua = countHigherUnseen(byId[a.cardId], seen);
            const ub = countHigherUnseen(byId[b.cardId], seen);
            if (ua !== ub) return ua - ub;
            return rules.rankValue(byId[b.cardId]) - rules.rankValue(byId[a.cardId]);
          });
        }
        return sorted[0];
      }
      // Rounds 1-4: if no wins yet, lead strong; else lead low card to save high cards for chưng
      if (myWins === 0) {
        return sorted[0];
      }
      return sorted[sorted.length - 1];
    }

    // Following
    const lowestDiscard = discards.slice().sort((a, b) => {
      const ca = byId[a.cardId];
      const cb = byId[b.cardId];
      if (lv === "hard") {
        const ua = countHigherUnseen(ca, seen);
        const ub = countHigherUnseen(cb, seen);
        if (ua !== ub) return ub - ua; // discard card with most higher cards left
      }
      return rules.rankValue(ca) - rules.rankValue(cb);
    })[0];

    if (beats.length === 0) return lowestDiscard || legal[0];

    const sortedBeats = beats.slice().sort((a, b) => rules.rankValue(byId[a.cardId]) - rules.rankValue(byId[b.cardId]));

    // Round 5-6: always beat if possible (save highest in round 5 only if lower beat is safe on hard)
    if (round >= 5) {
      if (lv === "hard" && round === 5) {
        const bestBoss = sortedBeats.find((a) => countHigherUnseen(byId[a.cardId], seen) === 0);
        if (bestBoss) return bestBoss;
      }
      return sortedBeats[0];
    }

    // Rounds 1-4:
    // If we have 0 wins yet, definitely try to win with the lowest winning card.
    if (myWins === 0) {
      if (round >= 3 || rules.rankValue(byId[sortedBeats[0].cardId]) <= 11 || lv === "hard") {
        return sortedBeats[0];
      }
      return sortedBeats[0];
    }

    // Already safe (myWins >= 1): only beat with non-premium cards (<= J), save Q/K/A for chưng
    const cheapBeat = sortedBeats[0];
    const cheapVal = rules.rankValue(byId[cheapBeat.cardId]);
    if (cheapVal <= 9) return cheapBeat;
    if (lv === "hard" && countHigherUnseen(byId[cheapBeat.cardId], seen) === 0 && round === 4) {
      return cheapBeat;
    }
    return lowestDiscard || cheapBeat;
  }

  return { chooseAction };
});
