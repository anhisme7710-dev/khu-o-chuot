(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["o-an-quan"] = root.KOC.GameModules["o-an-quan"] || {};
    root.KOC.GameModules["o-an-quan"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["o-an-quan"].rules;
  const search =
    typeof require === "function"
      ? require("../_shared/board/search.js")
      : globalThis.KOC.BoardSearch;

  function evaluate(state, playerId) {
    const meIdx = state.players.findIndex((p) => p.id === String(playerId));
    if (meIdx < 0) return 0;
    const oppIdx = 1 - meIdx;
    const myScore = rules.getPlayerScore(state.players[meIdx]);
    const oppScore = rules.getPlayerScore(state.players[oppIdx]);

    // Small positional bonus for stones safely on own side
    const myPits = meIdx === 0 ? rules.P0_PITS : rules.P1_PITS;
    const oppPits = oppIdx === 0 ? rules.P0_PITS : rules.P1_PITS;
    let myBoard = 0;
    let oppBoard = 0;
    for (let i = 0; i < 5; i += 1) {
      myBoard += state.pits[myPits[i]].dan;
      oppBoard += state.pits[oppPits[i]].dan;
    }

    return (myScore - oppScore) * 10 + (myBoard - oppBoard) * 0.4;
  }

  function getStateKey(state) {
    const pitStr = state.pits.map((p) => p.dan + "." + p.quan).join(",");
    const p0 = state.players[0];
    const p1 = state.players[1];
    return (
      state.currentPlayerIndex +
      "|" +
      pitStr +
      "|" +
      p0.capturedDan +
      "," +
      p0.capturedQuan +
      "," +
      p0.debt +
      "|" +
      p1.capturedDan +
      "," +
      p1.capturedQuan +
      "," +
      p1.debt
    );
  }

  const adapter = {
    getLegalActions: (s, pid) => rules.getLegalActions(s, pid),
    applyAction: (s, act) => rules.applyAction(s, act),
    isGameOver: (s) => rules.isGameOver(s),
    getResult: (s) => rules.getResult(s),
    evaluate,
    getStateKey
  };

  const tt = search && search.TranspositionTable ? new search.TranspositionTable(50000) : null;

  function chooseAction(state, playerId, level, rng) {
    const legal = rules.getLegalActions(state, playerId);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];

    const lv = level || "medium";
    const timeLimits = { easy: 60, medium: 220, hard: 650 };
    const depths = { easy: 1, medium: 3, hard: 5 };

    if (search && typeof search.searchBestMove === "function") {
      const res = search.searchBestMove(adapter, state, playerId, {
        level: lv,
        timeLimitMs: timeLimits[lv] || 220,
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
