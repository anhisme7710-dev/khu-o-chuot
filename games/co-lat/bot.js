(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-lat"] = root.KOC.GameModules["co-lat"] || {};
    root.KOC.GameModules["co-lat"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["co-lat"].rules;
  const search =
    typeof require === "function"
      ? require("../_shared/board/search.js")
      : globalThis.KOC.BoardSearch;

  const WEIGHTS = [
    [100, -20, 10,  5,  5, 10, -20, 100],
    [-20, -40, -2, -2, -2, -2, -40, -20],
    [ 10,  -2,  5,  1,  1,  5,  -2,  10],
    [  5,  -2,  1,  1,  1,  1,  -2,   5],
    [  5,  -2,  1,  1,  1,  1,  -2,   5],
    [ 10,  -2,  5,  1,  1,  5,  -2,  10],
    [-20, -40, -2, -2, -2, -2, -40, -20],
    [100, -20, 10,  5,  5, 10, -20, 100]
  ];

  function evaluate(state, playerId) {
    const meIdx = state.players.findIndex((p) => p.id === String(playerId));
    if (meIdx < 0) return 0;
    const myColor = meIdx === 0 ? "B" : "W";
    const oppColor = myColor === "B" ? "W" : "B";
    const counts = rules.countStones(state.board);
    const myCount = myColor === "B" ? counts.B : counts.W;
    const oppCount = oppColor === "B" ? counts.B : counts.W;

    // Endgame: pure disc difference dominates
    if (counts.total >= 56) {
      return (myCount - oppCount) * 50;
    }

    let posScore = 0;
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        const cell = state.board[r][c];
        if (cell === myColor) posScore += WEIGHTS[r][c];
        else if (cell === oppColor) posScore -= WEIGHTS[r][c];
      }
    }

    const myMob = rules.listPlacements(state.board, myColor).length;
    const oppMob = rules.listPlacements(state.board, oppColor).length;
    return posScore + (myMob - oppMob) * 6;
  }

  function orderActions(state, actions) {
    return actions.slice().sort((a, b) => {
      if (a.type !== "place" || b.type !== "place") return 0;
      return WEIGHTS[b.row][b.col] - WEIGHTS[a.row][a.col];
    });
  }

  function getStateKey(state) {
    let key = state.currentPlayerIndex + "|" + state.consecutivePasses + "|";
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        key += state.board[r][c] || ".";
      }
    }
    return key;
  }

  const adapter = {
    getLegalActions: (s, pid) => rules.getLegalActions(s, pid),
    applyAction: (s, act) => rules.applyAction(s, act),
    isGameOver: (s) => rules.isGameOver(s),
    getResult: (s) => rules.getResult(s),
    evaluate,
    getStateKey,
    orderActions
  };

  const tt = search && search.TranspositionTable ? new search.TranspositionTable(50000) : null;

  function chooseAction(state, playerId, level, rng) {
    const legal = rules.getLegalActions(state, playerId);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];

    const lv = level || "medium";
    const timeLimits = { easy: 60, medium: 240, hard: 700 };
    const depths = { easy: 1, medium: 3, hard: 5 };

    if (search && typeof search.searchBestMove === "function") {
      const res = search.searchBestMove(adapter, state, playerId, {
        level: lv,
        timeLimitMs: timeLimits[lv] || 240,
        maxDepth: depths[lv] || 3,
        rng,
        tt
      });
      if (res && res.action) return res.action;
    }
    return legal[0];
  }

  return { chooseAction };
});
