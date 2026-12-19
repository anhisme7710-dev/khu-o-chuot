(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-lat"] = root.KOC.GameModules["co-lat"] || {};
    root.KOC.GameModules["co-lat"]["rules"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const SIZE = 8;
  const DIRS = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1]
  ];

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function stripPrivate(obj) {
    if (Array.isArray(obj)) return obj.map(stripPrivate);
    if (obj && typeof obj === "object") {
      const out = {};
      const keys = Object.keys(obj);
      for (let i = 0; i < keys.length; i += 1) {
        const k = keys[i];
        if (k.charAt(0) === "_") continue;
        out[k] = stripPrivate(obj[k]);
      }
      return out;
    }
    return obj;
  }

  function inBounds(r, c) {
    return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
  }

  function colorOfIndex(idx) {
    return idx === 0 ? "B" : "W";
  }

  function getFlips(board, row, col, color) {
    if (!inBounds(row, col) || board[row][col] !== null) return [];
    const opp = color === "B" ? "W" : "B";
    const allFlips = [];

    for (let d = 0; d < DIRS.length; d += 1) {
      const dr = DIRS[d][0];
      const dc = DIRS[d][1];
      let r = row + dr;
      let c = col + dc;
      const line = [];

      while (inBounds(r, c) && board[r][c] === opp) {
        line.push([r, c]);
        r += dr;
        c += dc;
      }

      if (line.length > 0 && inBounds(r, c) && board[r][c] === color) {
        for (let i = 0; i < line.length; i += 1) {
          allFlips.push(line[i]);
        }
      }
    }
    return allFlips;
  }

  function countStones(board) {
    let B = 0;
    let W = 0;
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        if (board[r][c] === "B") B += 1;
        else if (board[r][c] === "W") W += 1;
      }
    }
    return { B, W, total: B + W };
  }

  function listPlacements(board, color) {
    const moves = [];
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        if (board[r][c] !== null) continue;
        const flips = getFlips(board, r, c, color);
        if (flips.length > 0) {
          moves.push({ row: r, col: c, flips });
        }
      }
    }
    return moves;
  }

  function finalizeGame(state) {
    const counts = countStones(state.board);
    const isDraw = counts.B === counts.W;
    const winnerIdx = counts.B > counts.W ? 0 : 1;
    const winnerId = isDraw ? null : state.players[winnerIdx].id;
    const winners = isDraw ? [state.players[0].id, state.players[1].id] : [winnerId];

    const rankings = [
      {
        playerId: state.players[0].id,
        name: state.players[0].name,
        color: "B",
        score: counts.B,
        rank: isDraw ? 1 : counts.B > counts.W ? 1 : 2
      },
      {
        playerId: state.players[1].id,
        name: state.players[1].name,
        color: "W",
        score: counts.W,
        rank: isDraw ? 1 : counts.W > counts.B ? 1 : 2
      }
    ].sort((a, b) => a.rank - b.rank || b.score - a.score);

    state.counts = counts;
    state.status = "finished";
    state.result = {
      winnerId,
      winners,
      isDraw,
      reason: isDraw
        ? "Hòa " + counts.B + "–" + counts.W + "!"
        : rankings[0].name + " thắng " + rankings[0].score + "–" + rankings[1].score + "!",
      rankings
    };
  }

  function createState(config, players) {
    const list = Array.isArray(players) ? players : [];
    if (list.length !== 2) {
      throw new Error("Cờ Lật cần đúng 2 người chơi.");
    }

    const board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
    board[3][3] = "W";
    board[3][4] = "B";
    board[4][3] = "B";
    board[4][4] = "W";

    const normalizedPlayers = list.map((p, idx) => ({
      id: String(p.id),
      name: p.name ? String(p.name) : "Người chơi " + (idx + 1),
      seatIndex: idx,
      color: colorOfIndex(idx),
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || "medium"
    }));

    return {
      game: "co-lat",
      size: SIZE,
      board,
      players: normalizedPlayers,
      currentPlayerIndex: 0,
      consecutivePasses: 0,
      counts: { B: 2, W: 2, total: 4 },
      lastMove: null,
      lastFlipped: [],
      turnCount: 0,
      status: "playing",
      result: null
    };
  }

  function isGameOver(state) {
    return !state || state.status === "finished" || Boolean(state.result);
  }

  function getResult(state) {
    if (!isGameOver(state)) return null;
    return clone(state.result);
  }

  function getLegalActions(state, playerId) {
    if (isGameOver(state)) return [];
    const cur = state.players[state.currentPlayerIndex];
    if (!cur || cur.id !== String(playerId)) return [];

    const color = colorOfIndex(state.currentPlayerIndex);
    const placements = listPlacements(state.board, color);
    if (placements.length === 0) {
      return [{ type: "pass", playerId: cur.id }];
    }
    return placements.map((m) => ({
      type: "place",
      playerId: cur.id,
      row: m.row,
      col: m.col
    }));
  }

  function applyAction(state, action) {
    if (isGameOver(state)) {
      throw new Error("Ván đấu đã kết thúc.");
    }
    if (!action || !action.type) {
      throw new Error("Hành động không hợp lệ.");
    }
    const cur = state.players[state.currentPlayerIndex];
    if (!cur || cur.id !== String(action.playerId)) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    const color = colorOfIndex(state.currentPlayerIndex);
    const next = clone(state);

    if (action.type === "pass") {
      const placements = listPlacements(next.board, color);
      if (placements.length > 0) {
        throw new Error("Vẫn còn nước đi hợp lệ, không thể bỏ lượt.");
      }
      next.consecutivePasses += 1;
      next.turnCount += 1;
      next.lastFlipped = [];
      next.currentPlayerIndex = 1 - next.currentPlayerIndex;

      if (next.consecutivePasses >= 2) {
        finalizeGame(next);
      }
      return next;
    }

    if (action.type !== "place") {
      throw new Error("Hành động không hợp lệ.");
    }

    const row = Number(action.row);
    const col = Number(action.col);
    const flips = getFlips(next.board, row, col, color);
    if (flips.length === 0) {
      throw new Error("Nước đặt quân không hợp lệ.");
    }

    next.board[row][col] = color;
    for (let i = 0; i < flips.length; i += 1) {
      next.board[flips[i][0]][flips[i][1]] = color;
    }

    next.lastMove = { row, col, color, playerId: cur.id };
    next.lastFlipped = flips;
    next.consecutivePasses = 0;
    next.turnCount += 1;
    next.counts = countStones(next.board);

    // Check if next player or either player can move
    const oppIdx = 1 - next.currentPlayerIndex;
    const oppColor = colorOfIndex(oppIdx);
    const oppMoves = listPlacements(next.board, oppColor);
    if (next.counts.total >= SIZE * SIZE) {
      finalizeGame(next);
    } else if (oppMoves.length > 0) {
      next.currentPlayerIndex = oppIdx;
    } else {
      const myMoves = listPlacements(next.board, color);
      if (myMoves.length === 0) {
        finalizeGame(next);
      } else {
        // Opponent has no moves -> switch to opponent so explicit pass action is available
        next.currentPlayerIndex = oppIdx;
      }
    }

    return next;
  }

  function getPlayerView(state, playerId) {
    const clean = stripPrivate(state);
    clean.viewerId = playerId === null || playerId === undefined ? null : String(playerId);
    return clean;
  }

  return {
    SIZE,
    DIRS,
    getFlips,
    countStones,
    listPlacements,
    createState,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
