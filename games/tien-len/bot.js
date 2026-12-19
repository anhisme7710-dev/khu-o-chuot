(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["tien-len"] = root.KOC.GameModules["tien-len"] || {};
    root.KOC.GameModules["tien-len"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["tien-len"].rules;

  function pickRandom(list, rng) {
    const fn = typeof rng === "function" ? rng : Math.random;
    const idx = Math.floor(Math.min(Math.max(Number(fn()), 0), 0.999999) * list.length);
    return list[idx];
  }

  function countCardsByRank(cards) {
    const counts = {};
    for (let i = 0; i < cards.length; i += 1) {
      const r = cards[i].rank;
      counts[r] = (counts[r] || 0) + 1;
    }
    return counts;
  }

  function getHandLegalCombos(view, playerId) {
    const hand = Array.isArray(view.myHand) ? view.myHand : [];
    const target = view.lastPlay ? view.lastPlay.combo : null;
    const mustId = !target ? view.mustPlayCardId : null;
    // Generate candidate actions from playerView ONLY (zero opponent info!)
    const fakeState = {
      status: view.status,
      players: [
        {
          id: String(playerId),
          hand,
          finishedRank: null
        }
      ],
      currentPlayerIndex: 0,
      lastPlay: view.lastPlay || null,
      passedPlayerIds: [],
      mustPlayCardId: mustId || null
    };
    return rules.getLegalActions(fakeState, playerId);
  }

  function minOpponentCards(view, playerId) {
    let min = 13;
    const counts = view.handCounts || {};
    const ids = Object.keys(counts);
    for (let i = 0; i < ids.length; i += 1) {
      const id = ids[i];
      if (id === String(playerId)) continue;
      if (counts[id] > 0 && counts[id] < min) {
        min = counts[id];
      }
    }
    return min;
  }

  function scoreMedium(view, combo, handSize) {
    let score = 0;
    const topVal = combo.rankVal;
    const isLeading = !view.lastPlay;
    const hasTwo = combo.cards.some((c) => c.rank === "2");
    const isBomb = combo.type === "quad" || combo.type === "double_seq";

    // Winning move!
    if (combo.length === handSize) return 10000;

    if (isLeading) {
      // Prefer shedding multi-card combos early and keeping 2s/bombs
      score += combo.length * 14;
      score -= topVal * 3.5;
      if (hasTwo) score -= 35;
      if (isBomb) score -= 45;
      if (combo.type === "straight") score += 22;
      if (combo.type === "pair" && topVal < 11) score += 10;
      return score;
    }

    // Responding: prefer beating tightly without wasting 2s or bombs too early
    score += 100 - combo.power * 1.4;
    if (combo.type === "single" && combo.rank === "2" && handSize > 4) score -= 42;
    if (isBomb) {
      if (view.lastPlay.combo && view.lastPlay.combo.rank === "2") score += 85;
      else score -= 50;
    }
    return score;
  }

  function scoreHard(view, playerId, combo, handSize) {
    let score = scoreMedium(view, combo, handSize);
    const minOpp = minOpponentCards(view, playerId);
    const played = Array.isArray(view.playedCards) ? view.playedCards : [];
    const seen = countCardsByRank(played.concat(view.myHand || []));
    const unseenTwos = Math.max(0, 4 - (seen["2"] || 0));

    // When an opponent is close to winning (<=3 cards), play aggressively!
    if (minOpp <= 3) {
      score += combo.length * 18;
      if (combo.rankVal >= 10) score += 30;
      if (combo.rank === "2" && combo.type === "single") score += 45;
    }

    // If no unseen 2s remain, Aces and Kings become bosses
    if (unseenTwos === 0 && (combo.rank === "A" || combo.rank === "K")) {
      score += view.lastPlay ? 20 : 12;
    }

    // Reward chopping when bomb catches a 2
    if (
      view.lastPlay &&
      view.lastPlay.combo &&
      view.lastPlay.combo.rank === "2" &&
      (combo.type === "quad" || combo.type === "double_seq")
    ) {
      score += 120;
    }

    return score;
  }

  function chooseAction(stateOrView, playerId, level, rng) {
    if (!stateOrView) return null;
    // Support both raw state (unit tests) and sanitized playerView (room-manager)
    const view =
      Array.isArray(stateOrView.myHand)
        ? stateOrView
        : rules.getPlayerView(stateOrView, playerId);

    const legal = getHandLegalCombos(view, playerId);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];

    const lv = level || "medium";
    const plays = legal.filter((a) => a.type === "play");
    const passAction = legal.find((a) => a.type === "pass") || null;

    if (plays.length === 0) return passAction;

    if (lv === "easy") {
      // Easy: pick among smallest valid combos, occasionally pass on 2s
      const sorted = plays.slice().sort((a, b) => {
        const ca = rules.classifyCombo(a.cards);
        const cb = rules.classifyCombo(b.cards);
        return (ca ? ca.power : 999) - (cb ? cb.power : 999);
      });
      if (passAction && sorted[0].cards.some((c) => c.rank === "2") && view.myHand.length > 3) {
        return passAction;
      }
      const pool = sorted.slice(0, Math.min(2, sorted.length));
      return pickRandom(pool, rng);
    }

    const handSize = view.myHand.length;
    const minOpp = minOpponentCards(view, playerId);
    let bestScore = -Infinity;
    let bestAction = passAction || plays[0];

    for (let i = 0; i < plays.length; i += 1) {
      const a = plays[i];
      const combo = rules.classifyCombo(a.cards);
      if (!combo) continue;
      const s = lv === "hard" ? scoreHard(view, playerId, combo, handSize) : scoreMedium(view, combo, handSize);
      if (s > bestScore) {
        bestScore = s;
        bestAction = a;
      }
    }

    // Pass strategically when score is very negative and nobody is about to win
    if (passAction && bestScore < 0 && minOpp > 2) {
      return passAction;
    }

    return bestAction;
  }

  return { chooseAction };
});
