(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-tuong"] = root.KOC.GameModules["co-tuong"] || {};
    root.KOC.GameModules["co-tuong"]["rules"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const ROWS = 10;
  const COLS = 9;
  const NO_CAPTURE_DRAW_PLIES = 120;

  const INITIAL_BOARD = [
    ["r", "h", "e", "a", "k", "a", "e", "h", "r"],
    [null, null, null, null, null, null, null, null, null],
    [null, "c", null, null, null, null, null, "c", null],
    ["p", null, "p", null, "p", null, "p", null, "p"],
    [null, null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null, null],
    ["P", null, "P", null, "P", null, "P", null, "P"],
    [null, "C", null, null, null, null, null, "C", null],
    [null, null, null, null, null, null, null, null, null],
    ["R", "H", "E", "A", "K", "A", "E", "H", "R"]
  ];

  const PIECE_NAMES_VI = {
    K: "Tướng",
    A: "Sĩ",
    E: "Tượng",
    H: "Mã",
    R: "Xe",
    C: "Pháo",
    P: "Tốt"
  };

  function inBounds(r, c) {
    return r >= 0 && r < ROWS && c >= 0 && c < COLS;
  }

  function sideOf(piece) {
    if (!piece) return null;
    return piece === piece.toUpperCase() ? "r" : "b";
  }

  function opponentOf(side) {
    return side === "r" ? "b" : "r";
  }

  function inPalace(r, c, side) {
    if (c < 3 || c > 5) return false;
    return side === "r" ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
  }

  function cloneBoard(board) {
    const out = new Array(ROWS);
    for (let r = 0; r < ROWS; r++) {
      out[r] = board[r].slice();
    }
    return out;
  }

  function boardKey(board, turn) {
    let s = "";
    for (let r = 0; r < ROWS; r++) {
      const row = board[r];
      for (let c = 0; c < COLS; c++) {
        s += row[c] || ".";
      }
      if (r < ROWS - 1) s += "/";
    }
    return s + " " + turn;
  }

  function findGeneral(board, side) {
    const target = side === "r" ? "K" : "k";
    for (let r = 0; r < ROWS; r++) {
      const row = board[r];
      for (let c = 3; c <= 5; c++) {
        if (row[c] === target) return { row: r, col: c };
      }
    }
    return null;
  }

  function generalsFacing(board) {
    const rk = findGeneral(board, "r");
    const bk = findGeneral(board, "b");
    if (!rk || !bk || rk.col !== bk.col) return false;
    const c = rk.col;
    const minR = Math.min(rk.row, bk.row) + 1;
    const maxR = Math.max(rk.row, bk.row) - 1;
    for (let r = minR; r <= maxR; r++) {
      if (board[r][c] !== null) return false;
    }
    return true;
  }

  function isSquareAttacked(board, targetR, targetC, bySide) {
    const opp = opponentOf(bySide);
    const R = bySide === "r" ? "R" : "r";
    const C = bySide === "r" ? "C" : "c";
    const H = bySide === "r" ? "H" : "h";
    const P = bySide === "r" ? "P" : "p";
    const K = bySide === "r" ? "K" : "k";

    // Orthogonal: Rook, Cannon, Flying General
    const orthoDirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1]
    ];
    for (let d = 0; d < 4; d++) {
      const dr = orthoDirs[d][0];
      const dc = orthoDirs[d][1];
      let r = targetR + dr;
      let c = targetC + dc;
      let jumped = false;
      while (inBounds(r, c)) {
        const p = board[r][c];
        if (p !== null) {
          if (!jumped) {
            if (p === R) return true;
            if (p === K && board[targetR][targetC] === (opp === "r" ? "K" : "k")) return true;
            jumped = true;
          } else {
            if (p === C) return true;
            break;
          }
        }
        r += dr;
        c += dc;
      }
    }

    // Horse attacks (reverse check: horse leg is adjacent to horse, NOT target)
    const horseOffsets = [
      [-2, -1, -1, -1],
      [-2, 1, -1, 1],
      [2, -1, 1, -1],
      [2, 1, 1, 1],
      [-1, -2, -1, -1],
      [-1, 2, -1, 1],
      [1, -2, 1, -1],
      [1, 2, 1, 1]
    ];
    for (let i = 0; i < 8; i++) {
      const hr = targetR + horseOffsets[i][0];
      const hc = targetC + horseOffsets[i][1];
      if (!inBounds(hr, hc) || board[hr][hc] !== H) continue;
      const legR = targetR + horseOffsets[i][2];
      const legC = targetC + horseOffsets[i][3];
      if (board[legR][legC] === null) return true;
    }

    // Soldier attacks
    if (bySide === "r") {
      // Red moves up (dr = -1), so red pawn attacking target is at targetR + 1
      if (inBounds(targetR + 1, targetC) && board[targetR + 1][targetC] === P) return true;
      // Sideways only if red pawn has crossed river (r <= 4)
      if (targetR <= 4) {
        if (inBounds(targetR, targetC - 1) && board[targetR][targetC - 1] === P) return true;
        if (inBounds(targetR, targetC + 1) && board[targetR][targetC + 1] === P) return true;
      }
    } else {
      // Black moves down (dr = +1), so black pawn attacking target is at targetR - 1
      if (inBounds(targetR - 1, targetC) && board[targetR - 1][targetC] === P) return true;
      // Sideways only if black pawn has crossed river (r >= 5)
      if (targetR >= 5) {
        if (inBounds(targetR, targetC - 1) && board[targetR][targetC - 1] === P) return true;
        if (inBounds(targetR, targetC + 1) && board[targetR][targetC + 1] === P) return true;
      }
    }

    return false;
  }

  function inCheck(board, side) {
    const k = findGeneral(board, side);
    if (!k) return false;
    return isSquareAttacked(board, k.row, k.col, opponentOf(side));
  }

  function generatePseudoMovesForPiece(board, r, c, side, out) {
    const piece = board[r][c];
    const type = piece.toUpperCase();

    if (type === "K") {
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let i = 0; i < 4; i++) {
        const nr = r + dirs[i][0];
        const nc = c + dirs[i][1];
        if (inPalace(nr, nc, side) && sideOf(board[nr][nc]) !== side) {
          out.push([r, c, nr, nc]);
        }
      }
    } else if (type === "A") {
      const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      for (let i = 0; i < 4; i++) {
        const nr = r + dirs[i][0];
        const nc = c + dirs[i][1];
        if (inPalace(nr, nc, side) && sideOf(board[nr][nc]) !== side) {
          out.push([r, c, nr, nc]);
        }
      }
    } else if (type === "E") {
      const dirs = [[-2, -2], [-2, 2], [2, -2], [2, 2]];
      for (let i = 0; i < 4; i++) {
        const dr = dirs[i][0];
        const dc = dirs[i][1];
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        // Cannot cross river
        if (side === "r" && nr < 5) continue;
        if (side === "b" && nr > 4) continue;
        // Elephant eye blocked (cản mắt tượng)
        if (board[r + dr / 2][c + dc / 2] !== null) continue;
        if (sideOf(board[nr][nc]) !== side) {
          out.push([r, c, nr, nc]);
        }
      }
    } else if (type === "H") {
      const jumps = [
        [-2, -1, -1, 0],
        [-2, 1, -1, 0],
        [2, -1, 1, 0],
        [2, 1, 1, 0],
        [-1, -2, 0, -1],
        [1, -2, 0, -1],
        [-1, 2, 0, 1],
        [1, 2, 0, 1]
      ];
      for (let i = 0; i < 8; i++) {
        const nr = r + jumps[i][0];
        const nc = c + jumps[i][1];
        if (!inBounds(nr, nc)) continue;
        // Horse leg blocked (cản chân mã)
        if (board[r + jumps[i][2]][c + jumps[i][3]] !== null) continue;
        if (sideOf(board[nr][nc]) !== side) {
          out.push([r, c, nr, nc]);
        }
      }
    } else if (type === "R") {
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let d = 0; d < 4; d++) {
        const dr = dirs[d][0];
        const dc = dirs[d][1];
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc)) {
          const target = board[nr][nc];
          if (target === null) {
            out.push([r, c, nr, nc]);
          } else {
            if (sideOf(target) !== side) out.push([r, c, nr, nc]);
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (type === "C") {
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let d = 0; d < 4; d++) {
        const dr = dirs[d][0];
        const dc = dirs[d][1];
        let nr = r + dr;
        let nc = c + dc;
        let jumped = false;
        while (inBounds(nr, nc)) {
          const target = board[nr][nc];
          if (!jumped) {
            if (target === null) {
              out.push([r, c, nr, nc]);
            } else {
              jumped = true;
            }
          } else {
            if (target !== null) {
              if (sideOf(target) !== side) out.push([r, c, nr, nc]);
              break;
            }
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (type === "P") {
      const forward = side === "r" ? -1 : 1;
      const fr = r + forward;
      if (inBounds(fr, c) && sideOf(board[fr][c]) !== side) {
        out.push([r, c, fr, c]);
      }
      const crossed = side === "r" ? r <= 4 : r >= 5;
      if (crossed) {
        if (inBounds(r, c - 1) && sideOf(board[r][c - 1]) !== side) {
          out.push([r, c, r, c - 1]);
        }
        if (inBounds(r, c + 1) && sideOf(board[r][c + 1]) !== side) {
          out.push([r, c, r, c + 1]);
        }
      }
    }
  }

  function generateLegalCoords(board, side) {
    const pseudo = [];
    for (let r = 0; r < ROWS; r++) {
      const row = board[r];
      for (let c = 0; c < COLS; c++) {
        if (sideOf(row[c]) === side) {
          generatePseudoMovesForPiece(board, r, c, side, pseudo);
        }
      }
    }
    const legal = [];
    for (let i = 0; i < pseudo.length; i++) {
      const m = pseudo[i];
      const moving = board[m[0]][m[1]];
      const captured = board[m[2]][m[3]];
      board[m[2]][m[3]] = moving;
      board[m[0]][m[1]] = null;
      const illegal = generalsFacing(board) || inCheck(board, side);
      board[m[0]][m[1]] = moving;
      board[m[2]][m[3]] = captured;
      if (!illegal) {
        legal.push(m);
      }
    }
    return legal;
  }

  function formatMove(state, action) {
    if (!state || !action) return "";
    const board = state.board;
    const { fromRow, fromCol, toRow, toCol } = action;
    const piece = board[fromRow] && board[fromRow][fromCol];
    if (!piece) return "";
    const side = sideOf(piece);
    const type = piece.toUpperCase();
    const name = PIECE_NAMES_VI[type] || type;
    const fileOf = (c) => (side === "r" ? 9 - c : c + 1);
    const fromFile = fileOf(fromCol);
    const toFile = fileOf(toCol);

    if (fromRow === toRow) {
      return `${name} ${fromFile} bình ${toFile}`;
    }
    const isForward = side === "r" ? toRow < fromRow : toRow > fromRow;
    const verb = isForward ? "tấn" : "thoái";
    if (type === "R" || type === "C" || type === "P" || type === "K") {
      return `${name} ${fromFile} ${verb} ${Math.abs(toRow - fromRow)}`;
    }
    return `${name} ${fromFile} ${verb} ${toFile}`;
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

  function normalizePlayers(players) {
    if (!Array.isArray(players) || players.length !== 2) {
      throw new Error("Cờ Tướng requires exactly 2 players.");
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
    const normalizedPlayers = normalizePlayers(players);
    const activeSide = turn === "b" ? "b" : "r";
    const cloned = cloneBoard(board);
    const options = opts || {};
    const cfg =
      options.config && typeof options.config === "object"
        ? JSON.parse(JSON.stringify(options.config))
        : { clockPreset: "unlimited" };
    const key = boardKey(cloned, activeSide);
    const currentPlayer = normalizedPlayers.find((p) => p.side === activeSide);
    const checked = inCheck(cloned, activeSide);
    const posCounts = options.positionCounts
      ? Object.assign({}, options.positionCounts)
      : { [key]: 1 };

    return {
      rows: ROWS,
      cols: COLS,
      config: cfg,
      board: cloned,
      players: normalizedPlayers,
      turn: activeSide,
      currentPlayerId: currentPlayer.id,
      turnNumber: Number.isInteger(options.turnNumber) ? options.turnNumber : 0,
      halfMoveClock: Number.isInteger(options.halfMoveClock) ? options.halfMoveClock : 0,
      positionCounts: posCounts,
      checkTrail: Array.isArray(options.checkTrail) ? options.checkTrail.slice() : [],
      inCheck: checked,
      winnerId: null,
      isDraw: false,
      lastMove: null,
      reason: null
    };
  }

  function createState(config, players) {
    return createStateFromBoard(INITIAL_BOARD, "r", players, { config });
  }

  function isGameOver(state) {
    return Boolean(state && (state.winnerId !== null || state.isDraw));
  }

  function getLegalActions(state, playerId) {
    if (!state || isGameOver(state)) return [];
    if (state.currentPlayerId !== playerId) return [];
    const player = state.players.find((p) => p.id === playerId);
    if (!player) return [];
    const coords = generateLegalCoords(cloneBoard(state.board), player.side);
    const actions = new Array(coords.length);
    for (let i = 0; i < coords.length; i++) {
      const m = coords[i];
      actions[i] = {
        type: "move",
        playerId,
        fromRow: m[0],
        fromCol: m[1],
        toRow: m[2],
        toCol: m[3]
      };
    }
    return actions;
  }

  function applyAction(state, action /*, rng */) {
    if (!state) throw new Error("State is required.");
    if (isGameOver(state)) throw new Error("Game is already over.");
    if (!action || action.type !== "move") {
      throw new Error("Invalid action type.");
    }
    if (action.playerId !== state.currentPlayerId) {
      throw new Error("Not this player's turn.");
    }
    const { fromRow, fromCol, toRow, toCol } = action;
    if (
      !Number.isInteger(fromRow) ||
      !Number.isInteger(fromCol) ||
      !Number.isInteger(toRow) ||
      !Number.isInteger(toCol) ||
      !inBounds(fromRow, fromCol) ||
      !inBounds(toRow, toCol)
    ) {
      throw new Error("Action coordinates out of bounds.");
    }

    const playerIndex = state.players.findIndex((p) => p.id === action.playerId);
    if (playerIndex === -1) throw new Error("Unknown player.");
    const player = state.players[playerIndex];
    const side = player.side;
    const moving = state.board[fromRow][fromCol];
    if (!moving || sideOf(moving) !== side) {
      throw new Error("No own piece at source square.");
    }

    // Validate legality against generated moves
    const legal = generateLegalCoords(cloneBoard(state.board), side);
    let found = false;
    for (let i = 0; i < legal.length; i++) {
      const m = legal[i];
      if (m[0] === fromRow && m[1] === fromCol && m[2] === toRow && m[3] === toCol) {
        found = true;
        break;
      }
    }
    if (!found) {
      throw new Error("Illegal Cờ Tướng move.");
    }

    const notation = formatMove(state, action);
    const nextBoard = cloneBoard(state.board);
    const captured = nextBoard[toRow][toCol];
    nextBoard[toRow][toCol] = moving;
    nextBoard[fromRow][fromCol] = null;

    const nextSide = opponentOf(side);
    const oppPlayer = state.players[1 - playerIndex];
    const nextHalfMove = captured ? 0 : (state.halfMoveClock || 0) + 1;
    const gaveCheck = inCheck(nextBoard, nextSide);
    const key = boardKey(nextBoard, nextSide);

    const nextPosCounts = Object.assign({}, state.positionCounts || {});
    nextPosCounts[key] = (nextPosCounts[key] || 0) + 1;

    // Keep compact check trail since last capture (for perpetual check detection)
    const nextCheckTrail = captured ? [] : (Array.isArray(state.checkTrail) ? state.checkTrail.slice(-24) : []);
    nextCheckTrail.push({ side, gaveCheck, key });

    const oppMoves = generateLegalCoords(cloneBoard(nextBoard), nextSide);

    let winnerId = null;
    let isDraw = false;
    let reason = null;
    let currentPlayerId = oppPlayer.id;

    if (oppMoves.length === 0) {
      winnerId = player.id;
      reason = gaveCheck ? "checkmate" : "stalemate";
      currentPlayerId = null;
    } else if (nextPosCounts[key] >= 3) {
      // Check if moving side gave check on every move in the recent repetition cycle
      let prevIdx = -1;
      for (let i = nextCheckTrail.length - 2; i >= 0; i--) {
        if (nextCheckTrail[i].key === key) {
          prevIdx = i;
          break;
        }
      }
      let myMovesInCycle = 0;
      let myChecksInCycle = 0;
      let oppMovesInCycle = 0;
      let oppChecksInCycle = 0;
      if (prevIdx !== -1) {
        for (let i = prevIdx + 1; i < nextCheckTrail.length; i++) {
          const ev = nextCheckTrail[i];
          if (ev.side === side) {
            myMovesInCycle++;
            if (ev.gaveCheck) myChecksInCycle++;
          } else {
            oppMovesInCycle++;
            if (ev.gaveCheck) oppChecksInCycle++;
          }
        }
      }
      if (gaveCheck && myMovesInCycle > 0 && myChecksInCycle === myMovesInCycle) {
        // Moving side perpetually checked (chiếu dai) -> loses
        winnerId = oppPlayer.id;
        reason = "perpetual-check";
      } else if (oppMovesInCycle > 0 && oppChecksInCycle === oppMovesInCycle) {
        // Opponent perpetually checked (chiếu dai) across the cycle -> opponent loses
        winnerId = player.id;
        reason = "perpetual-check";
      } else {
        isDraw = true;
        reason = "threefold-repetition";
      }
      currentPlayerId = null;
    } else if (nextHalfMove >= NO_CAPTURE_DRAW_PLIES) {
      isDraw = true;
      reason = "120-ply-no-capture";
      currentPlayerId = null;
    }

    return {
      rows: ROWS,
      cols: COLS,
      config: state.config ? JSON.parse(JSON.stringify(state.config)) : { clockPreset: "unlimited" },
      board: nextBoard,
      players: state.players.map((p) => Object.assign({}, p)),
      turn: currentPlayerId ? nextSide : nextSide,
      currentPlayerId,
      turnNumber: state.turnNumber + 1,
      halfMoveClock: nextHalfMove,
      positionCounts: nextPosCounts,
      checkTrail: nextCheckTrail,
      inCheck: gaveCheck,
      winnerId,
      isDraw,
      lastMove: {
        fromRow,
        fromCol,
        toRow,
        toCol,
        playerId: player.id,
        piece: moving,
        captured: captured || null,
        notation
      },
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
      reason: state.reason || (state.isDraw ? "draw" : "checkmate"),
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
    NO_CAPTURE_DRAW_PLIES,
    INITIAL_BOARD,
    PIECE_NAMES_VI,
    inBounds,
    sideOf,
    opponentOf,
    inPalace,
    boardKey,
    findGeneral,
    generalsFacing,
    inCheck,
    generateLegalCoords,
    formatMove,
    createState,
    createStateFromBoard,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
