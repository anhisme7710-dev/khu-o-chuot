(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-dam"] = root.KOC.GameModules["co-dam"] || {};
    root.KOC.GameModules["co-dam"]["rules"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const ROWS = 8;
  const COLS = 8;
  const NO_PROGRESS_DRAW_PLIES = 80; // 40 moves per side

  // Pieces: "r" (red man), "R" (red king), "b" (black man), "B" (black king)
  function createInitialBoard() {
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) board[r][c] = "b";
      }
    }
    for (let r = 5; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) board[r][c] = "r";
      }
    }
    return board;
  }

  function inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function sideOf(p) {
    if (!p) return null;
    return p === "r" || p === "R" ? "r" : "b";
  }

  function isKing(p) {
    return p === "R" || p === "B";
  }

  function cloneBoard(board) {
    return board.map((row) => row.slice());
  }

  function moveDirs(piece) {
    if (isKing(piece)) return [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    return sideOf(piece) === "r" ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
  }

  function shouldPromote(piece, row) {
    if (piece === "r" && row === 0) return true;
    if (piece === "b" && row === 7) return true;
    return false;
  }

  function findCaptureChains(board, r, c, piece, path, captured, out) {
    const side = sideOf(piece);
    const dirs = moveDirs(piece);
    let extended = false;

    for (let i = 0; i < dirs.length; i++) {
      const dr = dirs[i][0];
      const dc = dirs[i][1];
      const mr = r + dr;
      const mc = c + dc;
      const lr = r + dr * 2;
      const lc = c + dc * 2;
      if (!inBounds(lr, lc)) continue;
      const mid = board[mr][mc];
      if (!mid || sideOf(mid) === side) continue;
      if (board[lr][lc] !== null) continue;

      extended = true;
      const promoted = shouldPromote(piece, lr);
      const nextBoard = cloneBoard(board);
      nextBoard[r][c] = null;
      nextBoard[mr][mc] = null;
      nextBoard[lr][lc] = promoted ? piece.toUpperCase() : piece;
      const nextPath = path.concat([[lr, lc]]);
      const nextCaps = captured.concat([[mr, mc]]);

      if (promoted) {
        // Stop chain immediately on promotion
        out.push({
          fromRow: path[0][0],
          fromCol: path[0][1],
          toRow: lr,
          toCol: lc,
          path: nextPath,
          captures: nextCaps,
          promoted: true
        });
      } else {
        findCaptureChains(nextBoard, lr, lc, piece, nextPath, nextCaps, out);
      }
    }

    if (!extended && captured.length > 0) {
      out.push({
        fromRow: path[0][0],
        fromCol: path[0][1],
        toRow: r,
        toCol: c,
        path,
        captures: captured,
        promoted: false
      });
    }
  }

  function generateMoves(board, side) {
    const captures = [];
    const simples = [];

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece || sideOf(piece) !== side) continue;
        findCaptureChains(board, r, c, piece, [[r, c]], [], captures);
      }
    }

    if (captures.length > 0) {
      return captures; // Mandatory capture
    }

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece || sideOf(piece) !== side) continue;
        const dirs = moveDirs(piece);
        for (let i = 0; i < dirs.length; i++) {
          const nr = r + dirs[i][0];
          const nc = c + dirs[i][1];
          if (inBounds(nr, nc) && board[nr][nc] === null) {
            simples.push({
              fromRow: r,
              fromCol: c,
              toRow: nr,
              toCol: nc,
              path: [[r, c], [nr, nc]],
              captures: [],
              promoted: shouldPromote(piece, nr)
            });
          }
        }
      }
    }
    return simples;
  }

  function boardKey(board, turn) {
    let s = "";
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) s += board[r][c] || ".";
      if (r < 7) s += "/";
    }
    return s + " " + turn;
  }

  function stripPrivate(value) {
    if (Array.isArray(value)) return value.map(stripPrivate);
    if (value && typeof value === "object") {
      const out = {};
      for (const k of Object.keys(value)) {
        if (k.startsWith("_")) continue;
        out[k] = stripPrivate(value[k]);
      }
      return out;
    }
    return value;
  }

  function normalizePlayers(players) {
    if (!Array.isArray(players) || players.length !== 2) {
      throw new Error("Cờ Đam requires exactly 2 players.");
    }
    return players.map((p, idx) => ({
      id: p.id,
      name: p.name || (idx === 0 ? "Đỏ" : "Đen"),
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || "medium",
      side: idx === 0 ? "r" : "b",
      symbol: idx === 0 ? "Đỏ" : "Đen"
    }));
  }

  function createStateFromBoard(board, turn, players, opts) {
    const options = opts || {};
    const normalizedPlayers = normalizePlayers(players);
    const activeSide = turn === "b" ? "b" : "r";
    const currentPlayer = normalizedPlayers.find((p) => p.side === activeSide);
    return {
      rows: ROWS,
      cols: COLS,
      config: options.config ? JSON.parse(JSON.stringify(options.config)) : { clockPreset: "unlimited" },
      board: cloneBoard(board),
      players: normalizedPlayers,
      turn: activeSide,
      currentPlayerId: currentPlayer.id,
      turnNumber: Number.isInteger(options.turnNumber) ? options.turnNumber : 0,
      halfMoveClock: Number.isInteger(options.halfMoveClock) ? options.halfMoveClock : 0,
      winnerId: null,
      isDraw: false,
      lastMove: null,
      reason: null
    };
  }

  function createState(config, players) {
    return createStateFromBoard(createInitialBoard(), "r", players, { config });
  }

  function isGameOver(state) {
    return Boolean(state && (state.winnerId !== null || state.isDraw));
  }

  function getLegalActions(state, playerId) {
    if (!state || isGameOver(state)) return [];
    if (state.currentPlayerId !== playerId) return [];
    const player = state.players.find((p) => p.id === playerId);
    if (!player) return [];
    return generateMoves(state.board, player.side).map((m) => ({
      type: "move",
      playerId,
      fromRow: m.fromRow,
      fromCol: m.fromCol,
      toRow: m.toRow,
      toCol: m.toCol,
      path: m.path,
      captures: m.captures,
      promoted: m.promoted
    }));
  }

  function applyAction(state, action /*, rng */) {
    if (!state) throw new Error("State is required.");
    if (isGameOver(state)) throw new Error("Game is already over.");
    if (!action || action.type !== "move") throw new Error("Invalid action type.");
    if (action.playerId !== state.currentPlayerId) throw new Error("Not this player's turn.");

    const playerIndex = state.players.findIndex((p) => p.id === action.playerId);
    if (playerIndex === -1) throw new Error("Unknown player.");
    const player = state.players[playerIndex];
    const oppPlayer = state.players[1 - playerIndex];
    const oppSide = player.side === "r" ? "b" : "r";

    const legal = generateMoves(state.board, player.side);
    const pathKey = Array.isArray(action.path) ? action.path.map((p) => p.join(",")).join(">") : null;
    const move = legal.find((m) => {
      if (m.fromRow !== action.fromRow || m.fromCol !== action.fromCol) return false;
      if (m.toRow !== action.toRow || m.toCol !== action.toCol) return false;
      if (pathKey) return m.path.map((p) => p.join(",")).join(">") === pathKey;
      return true;
    });
    if (!move) throw new Error("Illegal Cờ Đam move.");

    const nextBoard = cloneBoard(state.board);
    const piece = nextBoard[move.fromRow][move.fromCol];
    nextBoard[move.fromRow][move.fromCol] = null;
    for (let i = 0; i < move.captures.length; i++) {
      nextBoard[move.captures[i][0]][move.captures[i][1]] = null;
    }
    const finalPiece = move.promoted ? piece.toUpperCase() : piece;
    nextBoard[move.toRow][move.toCol] = finalPiece;

    const madeProgress = move.captures.length > 0 || move.promoted;
    const nextHalfMove = madeProgress ? 0 : (state.halfMoveClock || 0) + 1;

    const oppMoves = generateMoves(nextBoard, oppSide);
    let winnerId = null;
    let isDraw = false;
    let reason = null;
    let currentPlayerId = oppPlayer.id;

    if (oppMoves.length === 0) {
      winnerId = player.id;
      reason = "no-moves";
      currentPlayerId = null;
    } else if (nextHalfMove >= NO_PROGRESS_DRAW_PLIES) {
      isDraw = true;
      reason = "40-move-draw";
      currentPlayerId = null;
    }

    const colName = (c) => "abcdefgh"[c];
    const notation = `${colName(move.fromCol)}${8 - move.fromRow}${move.captures.length > 0 ? "x" : "-"}${colName(move.toCol)}${8 - move.toRow}${move.promoted ? "K" : ""}`;

    return {
      rows: ROWS,
      cols: COLS,
      config: state.config ? JSON.parse(JSON.stringify(state.config)) : { clockPreset: "unlimited" },
      board: nextBoard,
      players: state.players.map((p) => Object.assign({}, p)),
      turn: oppSide,
      currentPlayerId,
      turnNumber: state.turnNumber + 1,
      halfMoveClock: nextHalfMove,
      winnerId,
      isDraw,
      lastMove: {
        fromRow: move.fromRow,
        fromCol: move.fromCol,
        toRow: move.toRow,
        toCol: move.toCol,
        path: move.path,
        captures: move.captures,
        promoted: move.promoted,
        playerId: player.id,
        notation
      },
      reason
    };
  }

  function getResult(state) {
    if (!isGameOver(state)) return null;
    const winners = state.isDraw ? [] : [state.winnerId];
    const rankings = state.players.map((p) => {
      if (state.isDraw) return { playerId: p.id, name: p.name, symbol: p.symbol, rank: 1, score: 0.5 };
      const won = p.id === state.winnerId;
      return { playerId: p.id, name: p.name, symbol: p.symbol, rank: won ? 1 : 2, score: won ? 1 : 0 };
    });
    rankings.sort((a, b) => a.rank - b.rank);
    return {
      winnerId: state.isDraw ? null : state.winnerId,
      winners,
      isDraw: Boolean(state.isDraw),
      reason: state.reason || (state.isDraw ? "40-move-draw" : "no-moves"),
      rankings
    };
  }

  function getPlayerView(state, playerId) {
    const clean = stripPrivate(JSON.parse(JSON.stringify(state)));
    clean.viewerId = playerId === undefined || playerId === null ? null : playerId;
    return clean;
  }

  return {
    ROWS,
    COLS,
    NO_PROGRESS_DRAW_PLIES,
    createInitialBoard,
    boardKey,
    inBounds,
    sideOf,
    isKing,
    createState,
    createStateFromBoard,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
