(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-caro"] = root.KOC.GameModules["co-caro"] || {};
    root.KOC.GameModules["co-caro"]["rules"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const SIZE = 30;
  const WIN_LEN = 5;
  const DIRS = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1]
  ];

  function createEmptyBoard() {
    const board = new Array(SIZE);
    for (let r = 0; r < SIZE; r++) {
      board[r] = new Array(SIZE).fill(null);
    }
    return board;
  }

  function inBounds(r, c) {
    return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
  }

  function checkWinAt(board, row, col, symbol, blockTwoEnds) {
    const opp = symbol === "X" ? "O" : "X";
    for (let d = 0; d < DIRS.length; d++) {
      const dr = DIRS[d][0];
      const dc = DIRS[d][1];
      const cells = [[row, col]];

      let r = row + dr;
      let c = col + dc;
      while (inBounds(r, c) && board[r][c] === symbol) {
        cells.push([r, c]);
        r += dr;
        c += dc;
      }
      const end2Blocked = inBounds(r, c) && board[r][c] === opp;

      r = row - dr;
      c = col - dc;
      while (inBounds(r, c) && board[r][c] === symbol) {
        cells.unshift([r, c]);
        r -= dr;
        c -= dc;
      }
      const end1Blocked = inBounds(r, c) && board[r][c] === opp;

      if (cells.length >= WIN_LEN) {
        if (!blockTwoEnds || !(end1Blocked && end2Blocked)) {
          return cells;
        }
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
      throw new Error("Cờ Ca-rô requires exactly 2 players.");
    }
    const cfg = config && typeof config === "object" ? JSON.parse(JSON.stringify(config)) : {};
    if (typeof cfg.blockTwoEnds !== "boolean") {
      cfg.blockTwoEnds = true;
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
      config: cfg,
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
    const board = state.board;
    for (let row = 0; row < SIZE; row++) {
      const line = board[row];
      for (let col = 0; col < SIZE; col++) {
        if (line[col] === null) {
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
    if (!Number.isInteger(row) || !Number.isInteger(col) || !inBounds(row, col)) {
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

    const blockTwoEnds = state.config ? state.config.blockTwoEnds !== false : true;
    const nextMoveCount = state.moveCount + 1;
    const winLine = checkWinAt(nextBoard, row, col, player.symbol, blockTwoEnds);

    let winnerId = null;
    let isDraw = false;
    let reason = null;
    let currentPlayerId = state.players[1 - playerIndex].id;

    if (winLine) {
      winnerId = player.id;
      reason = "five-in-a-row";
      currentPlayerId = null;
    } else if (nextMoveCount >= SIZE * SIZE) {
      isDraw = true;
      reason = "board-full";
      currentPlayerId = null;
    }

    return {
      size: SIZE,
      config: state.config ? JSON.parse(JSON.stringify(state.config)) : { blockTwoEnds: true },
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
      reason: state.reason || (state.isDraw ? "board-full" : "five-in-a-row"),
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
    WIN_LEN,
    DIRS,
    inBounds,
    checkWinAt,
    createState,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
