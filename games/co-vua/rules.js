(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-vua"] = root.KOC.GameModules["co-vua"] || {};
    root.KOC.GameModules["co-vua"]["rules"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const ROWS = 8;
  const COLS = 8;
  const FILES = "abcdefgh";
  const PROMOTIONS = ["Q", "R", "B", "N"];

  const INITIAL_BOARD = [
    ["r", "n", "b", "q", "k", "b", "n", "r"],
    ["p", "p", "p", "p", "p", "p", "p", "p"],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    ["P", "P", "P", "P", "P", "P", "P", "P"],
    ["R", "N", "B", "Q", "K", "B", "N", "R"]
  ];

  function inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function sideOf(piece) {
    if (!piece) return null;
    return piece === piece.toUpperCase() ? "w" : "b";
  }

  function opponentOf(side) {
    return side === "w" ? "b" : "w";
  }

  function cloneBoard(board) {
    const out = new Array(8);
    for (let r = 0; r < 8; r++) out[r] = board[r].slice();
    return out;
  }

  function squareName(r, c) {
    return FILES[c] + String(8 - r);
  }

  function positionKey(board, turn, castling, enPassant) {
    let s = "";
    for (let r = 0; r < 8; r++) {
      const row = board[r];
      for (let c = 0; c < 8; c++) s += row[c] || ".";
      if (r < 7) s += "/";
    }
    const cs =
      (castling && castling.wK ? "K" : "") +
      (castling && castling.wQ ? "Q" : "") +
      (castling && castling.bK ? "k" : "") +
      (castling && castling.bQ ? "q" : "");
    const ep = enPassant ? squareName(enPassant.row, enPassant.col) : "-";
    return `${s} ${turn} ${cs || "-"} ${ep}`;
  }

  function findKing(board, side) {
    const target = side === "w" ? "K" : "k";
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] === target) return { row: r, col: c };
      }
    }
    return null;
  }

  function isSquareAttacked(board, targetR, targetC, bySide) {
    const P = bySide === "w" ? "P" : "p";
    const N = bySide === "w" ? "N" : "n";
    const B = bySide === "w" ? "B" : "b";
    const R = bySide === "w" ? "R" : "r";
    const Q = bySide === "w" ? "Q" : "q";
    const K = bySide === "w" ? "K" : "k";

    // Pawns
    const pRow = bySide === "w" ? targetR + 1 : targetR - 1;
    if (inBounds(pRow, targetC - 1) && board[pRow][targetC - 1] === P) return true;
    if (inBounds(pRow, targetC + 1) && board[pRow][targetC + 1] === P) return true;

    // Knights
    const kOffsets = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (let i = 0; i < 8; i++) {
      const nr = targetR + kOffsets[i][0];
      const nc = targetC + kOffsets[i][1];
      if (inBounds(nr, nc) && board[nr][nc] === N) return true;
    }

    // King
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = targetR + dr;
        const nc = targetC + dc;
        if (inBounds(nr, nc) && board[nr][nc] === K) return true;
      }
    }

    // Orthogonal: Rook / Queen
    const ortho = [[-1,0],[1,0],[0,-1],[0,1]];
    for (let d = 0; d < 4; d++) {
      let nr = targetR + ortho[d][0];
      let nc = targetC + ortho[d][1];
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p === R || p === Q) return true;
          break;
        }
        nr += ortho[d][0];
        nc += ortho[d][1];
      }
    }

    // Diagonal: Bishop / Queen
    const diag = [[-1,-1],[-1,1],[1,-1],[1,1]];
    for (let d = 0; d < 4; d++) {
      let nr = targetR + diag[d][0];
      let nc = targetC + diag[d][1];
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p === B || p === Q) return true;
          break;
        }
        nr += diag[d][0];
        nc += diag[d][1];
      }
    }

    return false;
  }

  function inCheck(board, side) {
    const k = findKing(board, side);
    if (!k) return false;
    return isSquareAttacked(board, k.row, k.col, opponentOf(side));
  }

  function isInsufficientMaterial(board) {
    const pieces = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const t = p.toUpperCase();
        if (t === "K") continue;
        if (t === "P" || t === "R" || t === "Q") return false;
        pieces.push({ type: t, side: sideOf(p), color: (r + c) % 2 });
      }
    }
    if (pieces.length === 0) return true; // K vs K
    if (pieces.length === 1) return true; // K+B/N vs K
    if (
      pieces.length === 2 &&
      pieces[0].type === "B" &&
      pieces[1].type === "B" &&
      pieces[0].color === pieces[1].color
    ) {
      return true; // K+B vs K+B same color square
    }
    return false;
  }

  function pushPawnMoves(out, r, c, nr, nc, side, isEnPassant) {
    const promoRow = side === "w" ? 0 : 7;
    if (nr === promoRow) {
      for (let i = 0; i < PROMOTIONS.length; i++) {
        out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, promotion: PROMOTIONS[i] });
      }
    } else {
      out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, isEnPassant: Boolean(isEnPassant) });
    }
  }

  function generatePseudoMoves(board, side, castling, enPassant) {
    const out = [];
    const opp = opponentOf(side);
    const dir = side === "w" ? -1 : 1;
    const startRow = side === "w" ? 6 : 1;

    for (let r = 0; r < 8; r++) {
      const row = board[r];
      for (let c = 0; c < 8; c++) {
        const piece = row[c];
        if (!piece || sideOf(piece) !== side) continue;
        const type = piece.toUpperCase();

        if (type === "P") {
          const r1 = r + dir;
          if (inBounds(r1, c) && board[r1][c] === null) {
            pushPawnMoves(out, r, c, r1, c, side, false);
            const r2 = r + dir * 2;
            if (r === startRow && board[r2][c] === null) {
              out.push({ fromRow: r, fromCol: c, toRow: r2, toCol: c });
            }
          }
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (!inBounds(r1, nc)) continue;
            if (board[r1][nc] && sideOf(board[r1][nc]) === opp) {
              pushPawnMoves(out, r, c, r1, nc, side, false);
            } else if (enPassant && enPassant.row === r1 && enPassant.col === nc) {
              pushPawnMoves(out, r, c, r1, nc, side, true);
            }
          }
        } else if (type === "N") {
          const offs = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
          for (let i = 0; i < 8; i++) {
            const nr = r + offs[i][0];
            const nc = c + offs[i][1];
            if (inBounds(nr, nc) && sideOf(board[nr][nc]) !== side) {
              out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
            }
          }
        } else if (type === "B" || type === "R" || type === "Q") {
          const dirs = [];
          if (type === "B" || type === "Q") dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
          if (type === "R" || type === "Q") dirs.push([-1,0],[1,0],[0,-1],[0,1]);
          for (let d = 0; d < dirs.length; d++) {
            let nr = r + dirs[d][0];
            let nc = c + dirs[d][1];
            while (inBounds(nr, nc)) {
              const target = board[nr][nc];
              if (!target) {
                out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
              } else {
                if (sideOf(target) === opp) {
                  out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
                }
                break;
              }
              nr += dirs[d][0];
              nc += dirs[d][1];
            }
          }
        } else if (type === "K") {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const nr = r + dr;
              const nc = c + dc;
              if (inBounds(nr, nc) && sideOf(board[nr][nc]) !== side) {
                out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
              }
            }
          }
          // Castling
          const homeRow = side === "w" ? 7 : 0;
          if (r === homeRow && c === 4 && castling && !isSquareAttacked(board, homeRow, 4, opp)) {
            const kFlag = side === "w" ? castling.wK : castling.bK;
            const qFlag = side === "w" ? castling.wQ : castling.bQ;
            const rookChar = side === "w" ? "R" : "r";
            if (
              kFlag &&
              board[homeRow][7] === rookChar &&
              board[homeRow][5] === null &&
              board[homeRow][6] === null &&
              !isSquareAttacked(board, homeRow, 5, opp) &&
              !isSquareAttacked(board, homeRow, 6, opp)
            ) {
              out.push({ fromRow: homeRow, fromCol: 4, toRow: homeRow, toCol: 6, castle: "K" });
            }
            if (
              qFlag &&
              board[homeRow][0] === rookChar &&
              board[homeRow][1] === null &&
              board[homeRow][2] === null &&
              board[homeRow][3] === null &&
              !isSquareAttacked(board, homeRow, 3, opp) &&
              !isSquareAttacked(board, homeRow, 2, opp)
            ) {
              out.push({ fromRow: homeRow, fromCol: 4, toRow: homeRow, toCol: 2, castle: "Q" });
            }
          }
        }
      }
    }
    return out;
  }

  function applyMoveMutate(board, move, side) {
    const moving = board[move.fromRow][move.fromCol];
    const captured = board[move.toRow][move.toCol];
    let epCap = null;
    let epCapRow = null;

    board[move.fromRow][move.fromCol] = null;
    if (move.promotion) {
      board[move.toRow][move.toCol] = side === "w" ? move.promotion : move.promotion.toLowerCase();
    } else {
      board[move.toRow][move.toCol] = moving;
    }

    if (move.isEnPassant) {
      epCapRow = move.fromRow;
      epCap = board[epCapRow][move.toCol];
      board[epCapRow][move.toCol] = null;
    }

    if (move.castle === "K") {
      board[move.fromRow][5] = board[move.fromRow][7];
      board[move.fromRow][7] = null;
    } else if (move.castle === "Q") {
      board[move.fromRow][3] = board[move.fromRow][0];
      board[move.fromRow][0] = null;
    }

    return { moving, captured, epCap, epCapRow };
  }

  function undoMoveMutate(board, move, undo) {
    board[move.fromRow][move.fromCol] = undo.moving;
    board[move.toRow][move.toCol] = undo.captured;
    if (move.isEnPassant && undo.epCapRow !== null) {
      board[undo.epCapRow][move.toCol] = undo.epCap;
    }
    if (move.castle === "K") {
      board[move.fromRow][7] = board[move.fromRow][5];
      board[move.fromRow][5] = null;
    } else if (move.castle === "Q") {
      board[move.fromRow][0] = board[move.fromRow][3];
      board[move.fromRow][3] = null;
    }
  }

  function generateLegalMoves(board, side, castling, enPassant) {
    const pseudo = generatePseudoMoves(board, side, castling, enPassant);
    const legal = [];
    for (let i = 0; i < pseudo.length; i++) {
      const m = pseudo[i];
      const u = applyMoveMutate(board, m, side);
      const illegal = inCheck(board, side);
      undoMoveMutate(board, m, u);
      if (!illegal) legal.push(m);
    }
    return legal;
  }

  function formatMove(state, action) {
    if (!state || !action) return "";
    const board = state.board;
    const moving = board[action.fromRow][action.fromCol];
    if (!moving) return "";
    const side = sideOf(moving);
    const type = moving.toUpperCase();
    const isCastleK = type === "K" && action.toCol - action.fromCol === 2;
    const isCastleQ = type === "K" && action.fromCol - action.toCol === 2;
    if (isCastleK) return "O-O";
    if (isCastleQ) return "O-O-O";

    const isEp =
      type === "P" &&
      state.enPassant &&
      action.toRow === state.enPassant.row &&
      action.toCol === state.enPassant.col &&
      !board[action.toRow][action.toCol];
    const isCapture = Boolean(board[action.toRow][action.toCol]) || isEp;
    const dest = squareName(action.toRow, action.toCol);

    if (type === "P") {
      const prefix = isCapture ? FILES[action.fromCol] + "x" : "";
      const promo = action.promotion ? "=" + action.promotion : "";
      return prefix + dest + promo;
    }

    // Disambiguation
    const legal = generateLegalMoves(cloneBoard(board), side, state.castling, state.enPassant);
    const others = legal.filter(
      (m) =>
        m.toRow === action.toRow &&
        m.toCol === action.toCol &&
        (m.fromRow !== action.fromRow || m.fromCol !== action.fromCol) &&
        board[m.fromRow][m.fromCol] === moving
    );
    let dis = "";
    if (others.length > 0) {
      const sameFile = others.some((m) => m.fromCol === action.fromCol);
      const sameRank = others.some((m) => m.fromRow === action.fromRow);
      if (!sameFile) dis = FILES[action.fromCol];
      else if (!sameRank) dis = String(8 - action.fromRow);
      else dis = squareName(action.fromRow, action.fromCol);
    }

    return type + dis + (isCapture ? "x" : "") + dest;
  }

  function stripPrivate(value) {
    if (Array.isArray(value)) return value.map(stripPrivate);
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
      throw new Error("Cờ Vua requires exactly 2 players.");
    }
    return players.map((p, idx) => ({
      id: p.id,
      name: p.name || (idx === 0 ? "Trắng" : "Đen"),
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || "medium",
      side: idx === 0 ? "w" : "b",
      symbol: idx === 0 ? "Trắng" : "Đen"
    }));
  }

  function createStateFromBoard(board, turn, players, opts) {
    const options = opts || {};
    const normalizedPlayers = normalizePlayers(players);
    const activeSide = turn === "b" ? "b" : "w";
    const cloned = cloneBoard(board);
    const castling = options.castling
      ? Object.assign({ wK: false, wQ: false, bK: false, bQ: false }, options.castling)
      : { wK: false, wQ: false, bK: false, bQ: false };
    const enPassant = options.enPassant ? { row: options.enPassant.row, col: options.enPassant.col } : null;
    const cfg =
      options.config && typeof options.config === "object"
        ? JSON.parse(JSON.stringify(options.config))
        : { clockPreset: "unlimited" };
    const key = positionKey(cloned, activeSide, castling, enPassant);
    const currentPlayer = normalizedPlayers.find((p) => p.side === activeSide);

    return {
      rows: ROWS,
      cols: COLS,
      config: cfg,
      board: cloned,
      players: normalizedPlayers,
      turn: activeSide,
      currentPlayerId: currentPlayer.id,
      castling,
      enPassant,
      turnNumber: Number.isInteger(options.turnNumber) ? options.turnNumber : 0,
      halfMoveClock: Number.isInteger(options.halfMoveClock) ? options.halfMoveClock : 0,
      positionCounts: options.positionCounts ? Object.assign({}, options.positionCounts) : { [key]: 1 },
      sanHistory: Array.isArray(options.sanHistory) ? options.sanHistory.slice() : [],
      inCheck: inCheck(cloned, activeSide),
      winnerId: null,
      isDraw: false,
      lastMove: null,
      reason: null
    };
  }

  function createState(config, players) {
    return createStateFromBoard(INITIAL_BOARD, "w", players, {
      config,
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      enPassant: null
    });
  }

  function isGameOver(state) {
    return Boolean(state && (state.winnerId !== null || state.isDraw));
  }

  function getLegalActions(state, playerId) {
    if (!state || isGameOver(state)) return [];
    if (state.currentPlayerId !== playerId) return [];
    const player = state.players.find((p) => p.id === playerId);
    if (!player) return [];
    const moves = generateLegalMoves(cloneBoard(state.board), player.side, state.castling, state.enPassant);
    return moves.map((m) => {
      const act = {
        type: "move",
        playerId,
        fromRow: m.fromRow,
        fromCol: m.fromCol,
        toRow: m.toRow,
        toCol: m.toCol
      };
      if (m.promotion) act.promotion = m.promotion;
      return act;
    });
  }

  function applyAction(state, action /*, rng */) {
    if (!state) throw new Error("State is required.");
    if (isGameOver(state)) throw new Error("Game is already over.");
    if (!action || action.type !== "move") throw new Error("Invalid action type.");
    if (action.playerId !== state.currentPlayerId) throw new Error("Not this player's turn.");

    const playerIndex = state.players.findIndex((p) => p.id === action.playerId);
    if (playerIndex === -1) throw new Error("Unknown player.");
    const player = state.players[playerIndex];
    const side = player.side;
    const oppPlayer = state.players[1 - playerIndex];
    const oppSide = opponentOf(side);

    const legal = generateLegalMoves(cloneBoard(state.board), side, state.castling, state.enPassant);
    const chosenPromo = action.promotion ? String(action.promotion).toUpperCase() : null;
    const move = legal.find(
      (m) =>
        m.fromRow === action.fromRow &&
        m.fromCol === action.fromCol &&
        m.toRow === action.toRow &&
        m.toCol === action.toCol &&
        (m.promotion ? m.promotion === (chosenPromo || "Q") : !chosenPromo)
    );
    if (!move) throw new Error("Illegal chess move.");

    const baseSan = formatMove(state, move);
    const nextBoard = cloneBoard(state.board);
    const moving = nextBoard[move.fromRow][move.fromCol];
    const undo = applyMoveMutate(nextBoard, move, side);
    const capturedPiece = undo.captured || undo.epCap || null;

    // Update castling rights
    const nextCastling = Object.assign({}, state.castling);
    if (moving === "K") { nextCastling.wK = false; nextCastling.wQ = false; }
    if (moving === "k") { nextCastling.bK = false; nextCastling.bQ = false; }
    if (move.fromRow === 7 && move.fromCol === 0) nextCastling.wQ = false;
    if (move.fromRow === 7 && move.fromCol === 7) nextCastling.wK = false;
    if (move.fromRow === 0 && move.fromCol === 0) nextCastling.bQ = false;
    if (move.fromRow === 0 && move.fromCol === 7) nextCastling.bK = false;
    if (move.toRow === 7 && move.toCol === 0) nextCastling.wQ = false;
    if (move.toRow === 7 && move.toCol === 7) nextCastling.wK = false;
    if (move.toRow === 0 && move.toCol === 0) nextCastling.bQ = false;
    if (move.toRow === 0 && move.toCol === 7) nextCastling.bK = false;

    // Update en passant square
    let nextEp = null;
    if (moving.toUpperCase() === "P" && Math.abs(move.toRow - move.fromRow) === 2) {
      nextEp = { row: (move.fromRow + move.toRow) / 2, col: move.fromCol };
    }

    const nextHalfMove =
      moving.toUpperCase() === "P" || capturedPiece ? 0 : (state.halfMoveClock || 0) + 1;
    const gaveCheck = inCheck(nextBoard, oppSide);
    const oppMoves = generateLegalMoves(cloneBoard(nextBoard), oppSide, nextCastling, nextEp);
    const key = positionKey(nextBoard, oppSide, nextCastling, nextEp);
    const nextPosCounts = Object.assign({}, state.positionCounts || {});
    nextPosCounts[key] = (nextPosCounts[key] || 0) + 1;

    let winnerId = null;
    let isDraw = false;
    let reason = null;
    let currentPlayerId = oppPlayer.id;
    let sanSuffix = "";

    if (oppMoves.length === 0) {
      if (gaveCheck) {
        winnerId = player.id;
        reason = "checkmate";
        sanSuffix = "#";
      } else {
        isDraw = true;
        reason = "stalemate";
      }
      currentPlayerId = null;
    } else {
      if (gaveCheck) sanSuffix = "+";
      if (nextPosCounts[key] >= 3) {
        isDraw = true;
        reason = "threefold-repetition";
        currentPlayerId = null;
      } else if (nextHalfMove >= 100) {
        isDraw = true;
        reason = "fifty-move-rule";
        currentPlayerId = null;
      } else if (isInsufficientMaterial(nextBoard)) {
        isDraw = true;
        reason = "insufficient-material";
        currentPlayerId = null;
      }
    }

    const san = baseSan + sanSuffix;
    const nextSanHistory = Array.isArray(state.sanHistory) ? state.sanHistory.concat([san]) : [san];

    return {
      rows: ROWS,
      cols: COLS,
      config: state.config ? JSON.parse(JSON.stringify(state.config)) : { clockPreset: "unlimited" },
      board: nextBoard,
      players: state.players.map((p) => Object.assign({}, p)),
      turn: oppSide,
      currentPlayerId,
      castling: nextCastling,
      enPassant: nextEp,
      turnNumber: state.turnNumber + 1,
      halfMoveClock: nextHalfMove,
      positionCounts: nextPosCounts,
      sanHistory: nextSanHistory,
      inCheck: gaveCheck,
      winnerId,
      isDraw,
      lastMove: {
        fromRow: move.fromRow,
        fromCol: move.fromCol,
        toRow: move.toRow,
        toCol: move.toCol,
        playerId: player.id,
        piece: moving,
        captured: capturedPiece,
        promotion: move.promotion || null,
        notation: san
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
      reason: state.reason || (state.isDraw ? "draw" : "checkmate"),
      rankings
    };
  }

  function getPlayerView(state, playerId) {
    const clean = stripPrivate(JSON.parse(JSON.stringify(state)));
    clean.viewerId = playerId === undefined || playerId === null ? null : playerId;
    return clean;
  }

  function exportPGN(state) {
    const white = (state.players && state.players[0] && state.players[0].name) || "White";
    const black = (state.players && state.players[1] && state.players[1].name) || "Black";
    let resultTag = "*";
    if (isGameOver(state)) {
      if (state.isDraw) resultTag = "1/2-1/2";
      else if (state.winnerId === state.players[0].id) resultTag = "1-0";
      else resultTag = "0-1";
    }
    const headers = [
      `[Event "Khu ổ chuột - Cờ Vua"]`,
      `[White "${white}"]`,
      `[Black "${black}"]`,
      `[Result "${resultTag}"]`
    ];
    const sans = Array.isArray(state.sanHistory) ? state.sanHistory : [];
    const tokens = [];
    for (let i = 0; i < sans.length; i += 2) {
      const moveNum = Math.floor(i / 2) + 1;
      tokens.push(sans[i + 1] ? `${moveNum}. ${sans[i]} ${sans[i + 1]}` : `${moveNum}. ${sans[i]}`);
    }
    tokens.push(resultTag);
    return headers.join("\n") + "\n\n" + tokens.join(" ");
  }

  function perft(state, depth) {
    if (depth === 0) return 1;
    const legal = generateLegalMoves(cloneBoard(state.board), state.turn, state.castling, state.enPassant);
    if (depth === 1) return legal.length;
    let nodes = 0;
    for (let i = 0; i < legal.length; i++) {
      const m = legal[i];
      const next = applyAction(state, {
        type: "move",
        playerId: state.currentPlayerId,
        fromRow: m.fromRow,
        fromCol: m.fromCol,
        toRow: m.toRow,
        toCol: m.toCol,
        promotion: m.promotion
      });
      nodes += perft(next, depth - 1);
    }
    return nodes;
  }

  return {
    ROWS,
    COLS,
    FILES,
    PROMOTIONS,
    INITIAL_BOARD,
    inBounds,
    sideOf,
    opponentOf,
    squareName,
    positionKey,
    findKing,
    inCheck,
    isInsufficientMaterial,
    formatMove,
    exportPGN,
    perft,
    createState,
    createStateFromBoard,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
