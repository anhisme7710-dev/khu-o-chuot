(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-vua"] = root.KOC.GameModules["co-vua"] || {};
    root.KOC.GameModules["co-vua"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["co-vua"].rules;

  const BoardSearch =
    typeof require === "function"
      ? require("../_shared/board/search.js")
      : globalThis.KOC.BoardSearch;

  const PIECE_VALUE = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

  const PST_PAWN = [
    [0,0,0,0,0,0,0,0],
    [50,50,50,50,50,50,50,50],
    [10,10,20,30,30,20,10,10],
    [5,5,10,25,25,10,5,5],
    [0,0,0,20,20,0,0,0],
    [5,-5,-10,0,0,-10,-5,5],
    [5,10,10,-20,-20,10,10,5],
    [0,0,0,0,0,0,0,0]
  ];
  const PST_KNIGHT = [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,0,0,0,0,-20,-40],
    [-30,0,10,15,15,10,0,-30],
    [-30,5,15,20,20,15,5,-30],
    [-30,0,15,20,20,15,0,-30],
    [-30,5,10,15,15,10,5,-30],
    [-40,-20,0,5,5,0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50]
  ];
  const PST_BISHOP = [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,0,0,0,0,0,0,-10],
    [-10,0,5,10,10,5,0,-10],
    [-10,5,5,10,10,5,5,-10],
    [-10,0,10,10,10,10,0,-10],
    [-10,10,10,10,10,10,10,-10],
    [-10,5,0,0,0,0,5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20]
  ];
  const PST_ROOK = [
    [0,0,0,0,0,0,0,0],
    [5,10,10,10,10,10,10,5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [0,0,0,5,5,0,0,0]
  ];
  const PST_QUEEN = [
    [-20,-10,-10,-5,-5,-10,-10,-20],
    [-10,0,0,0,0,0,0,-10],
    [-10,0,5,5,5,5,0,-10],
    [-5,0,5,5,5,5,0,-5],
    [0,0,5,5,5,5,0,-5],
    [-10,5,5,5,5,5,0,-10],
    [-10,0,5,0,0,0,0,-10],
    [-20,-10,-10,-5,-5,-10,-10,-20]
  ];

  const PST = { P: PST_PAWN, N: PST_KNIGHT, B: PST_BISHOP, R: PST_ROOK, Q: PST_QUEEN };

  function evaluate(state, playerId) {
    const player = state.players.find((p) => p.id === playerId);
    const mySide = player ? player.side : "w";
    let score = 0;
    const board = state.board;
    for (let r = 0; r < 8; r++) {
      const row = board[r];
      for (let c = 0; c < 8; c++) {
        const piece = row[c];
        if (!piece) continue;
        const side = piece === piece.toUpperCase() ? "w" : "b";
        const type = piece.toUpperCase();
        let val = PIECE_VALUE[type] || 0;
        const table = PST[type];
        if (table) val += table[side === "w" ? r : 7 - r][c];
        score += side === mySide ? val : -val;
      }
    }
    if (state.inCheck) {
      score += state.currentPlayerId === playerId ? -35 : 35;
    }
    return score;
  }

  function orderActions(state, actions) {
    const board = state.board;
    const scored = actions.map((a) => {
      const moving = board[a.fromRow][a.fromCol];
      const target = board[a.toRow][a.toCol];
      let p = 0;
      if (target) {
        p += 10000 + (PIECE_VALUE[target.toUpperCase()] || 0) * 10 - (moving ? PIECE_VALUE[moving.toUpperCase()] || 0 : 0);
      }
      if (a.promotion) p += 8000 + (PIECE_VALUE[a.promotion] || 0);
      return { action: a, p };
    });
    scored.sort((x, y) => y.p - x.p);
    return scored.map((s) => s.action);
  }

  function createAdapter() {
    return {
      getLegalActions: (s, pid) => rules.getLegalActions(s, pid),
      applyAction: (s, act) => rules.applyAction(s, act),
      isGameOver: (s) => rules.isGameOver(s),
      getResult: (s) => rules.getResult(s),
      evaluate: (s, pid) => evaluate(s, pid),
      getStateKey: (s) => rules.positionKey(s.board, s.turn, s.castling, s.enPassant),
      orderActions: (s, acts) => orderActions(s, acts)
    };
  }

  const sharedTT = BoardSearch ? new BoardSearch.TranspositionTable(50000) : null;

  function searchMove(state, playerId, opts = {}) {
    const level = opts.level === "easy" || opts.level === "hard" ? opts.level : "medium";
    const rng = typeof opts.rng === "function" ? opts.rng : Math.random;
    const legal = rules.getLegalActions(state, playerId);
    if (legal.length === 0) throw new Error("No legal chess moves.");
    if (legal.length === 1) {
      return { action: legal[0], score: evaluate(state, playerId), depth: 0, nodes: 1, elapsedMs: 0 };
    }
    if (level === "easy" && rng() < 0.5) {
      return {
        action: legal[Math.floor(rng() * legal.length)],
        score: 0,
        depth: 0,
        nodes: 1,
        elapsedMs: 0
      };
    }
    const defaults = {
      easy: { timeLimitMs: 100, maxDepth: 1 },
      medium: { timeLimitMs: 500, maxDepth: 3 },
      hard: { timeLimitMs: 1500, maxDepth: 5 }
    }[level];

    return BoardSearch.searchBestMove(createAdapter(), state, playerId, {
      level,
      timeLimitMs: typeof opts.timeLimitMs === "number" ? opts.timeLimitMs : defaults.timeLimitMs,
      maxDepth: typeof opts.maxDepth === "number" ? opts.maxDepth : defaults.maxDepth,
      rng,
      tt: opts.tt || sharedTT
    });
  }

  function chooseAction(state, playerId, level = "medium", rng = Math.random) {
    return searchMove(state, playerId, { level, rng }).action;
  }

  return { PIECE_VALUE, evaluate, orderActions, createAdapter, searchMove, chooseAction };
});
