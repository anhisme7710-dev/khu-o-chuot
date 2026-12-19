(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-dam"] = root.KOC.GameModules["co-dam"] || {};
    root.KOC.GameModules["co-dam"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["co-dam"].rules;

  const BoardSearch =
    typeof require === "function"
      ? require("../_shared/board/search.js")
      : globalThis.KOC.BoardSearch;

  function evaluate(state, playerId) {
    const player = state.players.find((p) => p.id === playerId);
    const mySide = player ? player.side : "r";
    let score = 0;
    const board = state.board;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const side = rules.sideOf(p);
        let val = rules.isKing(p) ? 180 : 100;
        if (!rules.isKing(p)) {
          // Advancement bonus
          val += side === "r" ? (7 - r) * 6 : r * 6;
          if (c >= 2 && c <= 5) val += 5;
        }
        score += side === mySide ? val : -val;
      }
    }
    return score;
  }

  function createAdapter() {
    return {
      getLegalActions: (s, pid) => rules.getLegalActions(s, pid),
      applyAction: (s, act) => rules.applyAction(s, act),
      isGameOver: (s) => rules.isGameOver(s),
      getResult: (s) => rules.getResult(s),
      evaluate: (s, pid) => evaluate(s, pid),
      getStateKey: (s) => rules.boardKey(s.board, s.turn),
      orderActions: (s, acts) =>
        acts.slice().sort((a, b) => (b.captures.length || 0) - (a.captures.length || 0) + (b.promoted ? 2 : 0) - (a.promoted ? 2 : 0))
    };
  }

  const sharedTT = BoardSearch ? new BoardSearch.TranspositionTable(30000) : null;

  function chooseAction(state, playerId, level = "medium", rng = Math.random) {
    const legal = rules.getLegalActions(state, playerId);
    if (legal.length === 0) throw new Error("No legal Cờ Đam moves.");
    if (legal.length === 1) return legal[0];
    if (level === "easy" && rng() < 0.5) {
      return legal[Math.floor(rng() * legal.length)];
    }
    const defaults = {
      easy: { timeLimitMs: 100, maxDepth: 2 },
      medium: { timeLimitMs: 500, maxDepth: 4 },
      hard: { timeLimitMs: 1500, maxDepth: 6 }
    }[level === "easy" || level === "hard" ? level : "medium"];

    return BoardSearch.searchBestMove(createAdapter(), state, playerId, {
      level,
      timeLimitMs: defaults.timeLimitMs,
      maxDepth: defaults.maxDepth,
      rng,
      tt: sharedTT
    }).action;
  }

  return { evaluate, createAdapter, chooseAction };
});
