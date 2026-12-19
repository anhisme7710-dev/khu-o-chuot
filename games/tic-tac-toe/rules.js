(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["tic-tac-toe"] = root.KOC.GameModules["tic-tac-toe"] || {};
    root.KOC.GameModules["tic-tac-toe"]["rules"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const SIZE = 3;
  const LINES = [
    [[0, 0], [0, 1], [0, 2]],
    [[1, 0], [1, 1], [1, 2]],
    [[2, 0], [2, 1], [2, 2]],
    [[0, 0], [1, 0], [2, 0]],
    [[0, 1], [1, 1], [2, 1]],
    [[0, 2], [1, 2], [2, 2]],
    [[0, 0], [1, 1], [2, 2]],
    [[0, 2], [1, 1], [2, 0]]
  ];

  function createEmptyBoard() {
    return [
      [null, null, null],
      [null, null, null],
      [null, null, null]
    ];
  }

  function findWinningLine(board) {
    for (let i = 0; i < LINES.length; i++) {
      const line = LINES[i];
      const a = board[line[0][0]][line[0][1]];
      if (!a) continue;
      const b = board[line[1][0]][line[1][1]];
      const c = board[line[2][0]][line[2][1]];
      if (a === b && b === c) {
        return { symbol: a, cells: line.map(([r, col]) => [r, col]) };
      }
    }
    return null;
  }

  function stripPrivate(value) {
    if (Array.isArray(value)) {
      return value.map(stripPrivate);
    }
    if (value && typeof value === "object") {
      const out = {};
      const keys = Object.keys(value);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (k.startsWith("_")) continue;
        out[k] = stripPrivate(value[k]);
      }
      return out;
    }
    return value;
  }

  function createState(config, players) {
    if (!Array.isArray(players) || players.length !== 2) {
      throw new Error("Tic-Tac-Toe requires exactly 2 players.");
    }
    const normalizedPlayers = players.map((p, idx) => ({
      id: p.id,
      name: p.name || `Người chơi ${idx + 1}`,
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || "medium",
      symbol: idx === 0 ? "X" : "O"
    }));
    return {
      size: SIZE,
      config: config && typeof config === "object" ? JSON.parse(JSON.stringify(config)) : {},
      board: createEmptyBoard(),
      players: normalizedPlayers,
      currentPlayerId: normalizedPlayers[0].id,
      turnNumber: 0,
      moveCount: 0,
      winnerId: null,
      isDraw: false,
      winLine: null,
      lastMove: null,
      reason: null
    };
  }

  function isGameOver(state) {
    return Boolean(state && (state.winnerId !== null || state.isDraw));
  }

  function getLegalActions(state, playerId) {
    if (!state || isGameOver(state)) return [];
    if (state.currentPlayerId !== playerId) return [];
    const actions = [];
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        if (state.board[row][col] === null) {
          actions.push({ type: "place", playerId, row, col });
        }
      }
    }
    return actions;
  }

  function applyAction(state, action /*, rng */) {
    if (!state) throw new Error("State is required.");
    if (isGameOver(state)) throw new Error("Game is already over.");
    if (!action || action.type !== "place") {
      throw new Error("Invalid action type.");
    }
    if (action.playerId !== state.currentPlayerId) {
      throw new Error("Not this player's turn.");
    }
    const { row, col } = action;
    if (
      !Number.isInteger(row) ||
      !Number.isInteger(col) ||
      row < 0 ||
      row >= SIZE ||
      col < 0 ||
      col >= SIZE
    ) {
      throw new Error("Action coordinates out of bounds.");
    }
    if (state.board[row][col] !== null) {
      throw new Error("Cell is already occupied.");
    }

    const playerIndex = state.players.findIndex((p) => p.id === action.playerId);
    if (playerIndex === -1) {
      throw new Error("Unknown player.");
    }
    const player = state.players[playerIndex];
    const nextBoard = state.board.map((r) => r.slice());
    nextBoard[row][col] = player.symbol;

    const nextMoveCount = state.moveCount + 1;
    const win = findWinningLine(nextBoard);
    let winnerId = null;
    let winLine = null;
    let isDraw = false;
    let reason = null;
    let currentPlayerId = state.players[1 - playerIndex].id;

    if (win) {
      winnerId = player.id;
      winLine = win.cells;
      reason = "three-in-a-row";
      currentPlayerId = null;
    } else if (nextMoveCount >= SIZE * SIZE) {
      isDraw = true;
      reason = "board-full";
      currentPlayerId = null;
    }

    return {
      size: SIZE,
      config: state.config ? JSON.parse(JSON.stringify(state.config)) : {},
      board: nextBoard,
      players: state.players.map((p) => Object.assign({}, p)),
      currentPlayerId,
      turnNumber: state.turnNumber + 1,
      moveCount: nextMoveCount,
      winnerId,
      isDraw,
      winLine,
      lastMove: { row, col, playerId: player.id, symbol: player.symbol },
      reason
    };
  }

  function getResult(state) {
    if (!isGameOver(state)) return null;
    const winners = state.isDraw ? [] : [state.winnerId];
    const rankings = state.players.map((p) => {
      if (state.isDraw) {
        return { playerId: p.id, name: p.name, symbol: p.symbol, rank: 1, score: 0.5 };
      }
      const isWinner = p.id === state.winnerId;
      return {
        playerId: p.id,
        name: p.name,
        symbol: p.symbol,
        rank: isWinner ? 1 : 2,
        score: isWinner ? 1 : 0
      };
    });
    rankings.sort((a, b) => a.rank - b.rank);
    return {
      winnerId: state.isDraw ? null : state.winnerId,
      winners,
      isDraw: Boolean(state.isDraw),
      reason: state.reason || (state.isDraw ? "board-full" : "three-in-a-row"),
      rankings
    };
  }

  function getPlayerView(state, playerId) {
    const clean = stripPrivate(JSON.parse(JSON.stringify(state)));
    clean.viewerId = playerId === undefined || playerId === null ? null : playerId;
    return clean;
  }

  return {
    SIZE,
    LINES,
    findWinningLine,
    createState,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
