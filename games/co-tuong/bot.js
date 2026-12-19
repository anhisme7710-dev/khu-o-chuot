(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-tuong"] = root.KOC.GameModules["co-tuong"] || {};
    root.KOC.GameModules["co-tuong"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["co-tuong"].rules;

  const BoardSearch =
    typeof require === "function"
      ? require("../_shared/board/search.js")
      : globalThis.KOC.BoardSearch;

  const PIECE_VALUE = {
    K: 10000,
    R: 900,
    C: 450,
    H: 400,
    E: 200,
    A: 200,
    P: 100
  };

  // Piece-square tables from Red's perspective (row 0 = Black back rank, row 9 = Red back rank)
  const PST_PAWN = [
    [9, 9, 9, 11, 13, 11, 9, 9, 9],
    [19, 24, 34, 42, 44, 42, 34, 24, 19],
    [19, 24, 32, 37, 37, 37, 32, 24, 19],
    [19, 23, 27, 29, 30, 29, 27, 23, 19],
    [14, 18, 20, 27, 29, 27, 20, 18, 14],
    [7, 0, 13, 0, 16, 0, 13, 0, 7],
    [7, 0, 7, 0, 15, 0, 7, 0, 7],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0]
  ];

  const PST_HORSE = [
    [4, 8, 16, 12, 4, 12, 16, 8, 4],
    [4, 10, 28, 16, 8, 16, 28, 10, 4],
    [12, 14, 16, 20, 18, 20, 16, 14, 12],
    [8, 24, 18, 24, 20, 24, 18, 24, 8],
    [6, 16, 14, 18, 16, 18, 14, 16, 6],
    [4, 12, 16, 14, 12, 14, 16, 12, 4],
    [2, 6, 8, 6, 10, 6, 8, 6, 2],
    [4, 2, 8, 8, 4, 8, 8, 2, 4],
    [0, 2, 4, 4, -2, 4, 4, 2, 0],
    [0, -4, 0, 0, 0, 0, 0, -4, 0]
  ];

  const PST_CANNON = [
    [6, 4, 0, -10, -12, -10, 0, 4, 6],
    [2, 2, 0, -4, -14, -4, 0, 2, 2],
    [2, 2, 0, -10, -8, -10, 0, 2, 2],
    [0, 0, -2, 4, 10, 4, -2, 0, 0],
    [0, 0, 0, 2, 8, 2, 0, 0, 0],
    [-2, 0, 4, 2, 6, 2, 4, 0, -2],
    [0, 0, 0, 2, 4, 2, 0, 0, 0],
    [4, 0, 8, 6, 10, 6, 8, 0, 4],
    [0, 2, 4, 6, 6, 6, 4, 2, 0],
    [0, 0, 2, 6, 6, 6, 2, 0, 0]
  ];

  const PST_ROOK = [
    [14, 14, 12, 18, 16, 18, 12, 14, 14],
    [16, 20, 18, 24, 26, 24, 18, 20, 16],
    [12, 12, 12, 18, 18, 18, 12, 12, 12],
    [12, 18, 16, 22, 22, 22, 16, 18, 12],
    [12, 14, 12, 18, 18, 18, 12, 14, 12],
    [12, 16, 14, 20, 20, 20, 14, 16, 12],
    [6, 10, 8, 14, 14, 14, 8, 10, 6],
    [4, 8, 6, 14, 12, 14, 6, 8, 4],
    [8, 4, 8, 16, 8, 16, 8, 4, 8],
    [-2, 10, 6, 14, 12, 14, 6, 10, -2]
  ];

  const PST_BY_TYPE = {
    P: PST_PAWN,
    H: PST_HORSE,
    C: PST_CANNON,
    R: PST_ROOK
  };

  function evaluateBoard(board, mySide) {
    let score = 0;
    for (let r = 0; r < 10; r++) {
      const row = board[r];
      for (let c = 0; c < 9; c++) {
        const piece = row[c];
        if (!piece) continue;
        const side = piece === piece.toUpperCase() ? "r" : "b";
        const type = piece.toUpperCase();
        let val = PIECE_VALUE[type] || 0;
        const pst = PST_BY_TYPE[type];
        if (pst) {
          const pr = side === "r" ? r : 9 - r;
          val += pst[pr][c];
        } else if (type === "P") {
          val += side === "r" ? (r <= 4 ? 70 : 0) : (r >= 5 ? 70 : 0);
        }
        if (side === mySide) score += val;
        else score -= val;
      }
    }
    return score;
  }

  function evaluate(state, playerId) {
    const player = state.players.find((p) => p.id === playerId);
    const mySide = player ? player.side : "r";
    let score = evaluateBoard(state.board, mySide);
    if (state.inCheck) {
      if (state.currentPlayerId === playerId) score -= 28;
      else score += 28;
    }
    return score;
  }

  function orderActions(state, actions /*, playerId */) {
    const board = state.board;
    const scored = new Array(actions.length);
    for (let i = 0; i < actions.length; i++) {
      const a = actions[i];
      const moving = board[a.fromRow][a.fromCol];
      const target = board[a.toRow][a.toCol];
      let priority = 0;
      if (target) {
        const vVal = PIECE_VALUE[target.toUpperCase()] || 0;
        const mVal = moving ? PIECE_VALUE[moving.toUpperCase()] || 0 : 0;
        // MVV-LVA capture ordering
        priority += 10000 + vVal * 10 - mVal;
      }
      // Small bonus for advancing into center / opponent half
      if (moving) {
        const side = moving === moving.toUpperCase() ? "r" : "b";
        const centerDist = Math.abs(a.toCol - 4);
        priority += (4 - centerDist) * 2;
        if (side === "r" && a.toRow < a.fromRow) priority += 3;
        if (side === "b" && a.toRow > a.fromRow) priority += 3;
      }
      scored[i] = { action: a, priority };
    }
    scored.sort((x, y) => y.priority - x.priority);
    return scored.map((s) => s.action);
  }

  function createAdapter() {
    return {
      getLegalActions: (s, pid) => rules.getLegalActions(s, pid),
      applyAction: (s, act) => rules.applyAction(s, act),
      isGameOver: (s) => rules.isGameOver(s),
      getResult: (s) => rules.getResult(s),
      evaluate: (s, pid) => evaluate(s, pid),
      getStateKey: (s) => rules.boardKey(s.board, s.turn),
      orderActions: (s, acts, pid) => orderActions(s, acts, pid)
    };
  }

  const sharedTT = BoardSearch ? new BoardSearch.TranspositionTable(60000) : null;

  function searchMove(state, playerId, opts = {}) {
    const level = opts.level === "easy" || opts.level === "hard" ? opts.level : "medium";
    const rng = typeof opts.rng === "function" ? opts.rng : Math.random;
    const legal = rules.getLegalActions(state, playerId);
    if (legal.length === 0) {
      throw new Error("No legal actions available for bot.");
    }
    if (legal.length === 1) {
      return { action: legal[0], score: evaluate(state, playerId), depth: 0, nodes: 1, elapsedMs: 0 };
    }

    if (level === "easy") {
      const startMs = Date.now();
      // Controlled randomness so Easy plays legal but clearly weaker than Hard
      if (rng() < 0.55) {
        const idx = Math.floor(rng() * legal.length);
        return {
          action: legal[Math.min(legal.length - 1, idx)],
          score: 0,
          depth: 0,
          nodes: 1,
          elapsedMs: Date.now() - startMs
        };
      }
      return BoardSearch.searchBestMove(createAdapter(), state, playerId, {
        level: "easy",
        timeLimitMs: opts.timeLimitMs || 100,
        maxDepth: opts.maxDepth || 1,
        rng,
        tt: opts.tt || sharedTT
      });
    }

    const defaultTime = level === "hard" ? 1500 : 500;
    const defaultDepth = level === "hard" ? 6 : 4;
    return BoardSearch.searchBestMove(createAdapter(), state, playerId, {
      level,
      timeLimitMs: typeof opts.timeLimitMs === "number" ? opts.timeLimitMs : defaultTime,
      maxDepth: typeof opts.maxDepth === "number" ? opts.maxDepth : defaultDepth,
      rng,
      tt: opts.tt || sharedTT
    });
  }

  function chooseAction(state, playerId, level = "medium", rng = Math.random) {
    const res = searchMove(state, playerId, { level, rng });
    return res.action;
  }

  return {
    PIECE_VALUE,
    evaluate,
    orderActions,
    createAdapter,
    searchMove,
    chooseAction
  };
});
