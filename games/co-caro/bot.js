(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-caro"] = root.KOC.GameModules["co-caro"] || {};
    root.KOC.GameModules["co-caro"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["co-caro"].rules;

  const SIZE = rules.SIZE;
  const DIRS = rules.DIRS;

  function pickRandom(items, rng) {
    const idx = Math.floor(rng() * items.length);
    return items[Math.max(0, Math.min(items.length - 1, idx))];
  }

  function getCandidates(board, radius) {
    const seen = new Uint8Array(SIZE * SIZE);
    const candidates = [];
    let hasOccupied = false;

    for (let r = 0; r < SIZE; r++) {
      const row = board[r];
      for (let c = 0; c < SIZE; c++) {
        if (row[c] === null) continue;
        hasOccupied = true;
        const rMin = Math.max(0, r - radius);
        const rMax = Math.min(SIZE - 1, r + radius);
        const cMin = Math.max(0, c - radius);
        const cMax = Math.min(SIZE - 1, c + radius);
        for (let nr = rMin; nr <= rMax; nr++) {
          const nRow = board[nr];
          const base = nr * SIZE;
          for (let nc = cMin; nc <= cMax; nc++) {
            const idx = base + nc;
            if (seen[idx] === 0 && nRow[nc] === null) {
              seen[idx] = 1;
              candidates.push({ row: nr, col: nc });
            }
          }
        }
      }
    }

    if (!hasOccupied) {
      return [
        { row: 14, col: 14 },
        { row: 15, col: 15 },
        { row: 14, col: 15 },
        { row: 15, col: 14 }
      ];
    }

    return candidates;
  }

  function evaluateDirection(board, row, col, dr, dc, symbol, blockTwoEnds) {
    const opp = symbol === "X" ? "O" : "X";
    let count = 1;

    let r = row + dr;
    let c = col + dc;
    while (rules.inBounds(r, c) && board[r][c] === symbol) {
      count++;
      r += dr;
      c += dc;
    }
    const end2Blocked = !rules.inBounds(r, c) || board[r][c] === opp;
    const end2Opp = rules.inBounds(r, c) && board[r][c] === opp;
    const end2Open = rules.inBounds(r, c) && board[r][c] === null;

    r = row - dr;
    c = col - dc;
    while (rules.inBounds(r, c) && board[r][c] === symbol) {
      count++;
      r -= dr;
      c -= dc;
    }
    const end1Blocked = !rules.inBounds(r, c) || board[r][c] === opp;
    const end1Opp = rules.inBounds(r, c) && board[r][c] === opp;
    const end1Open = rules.inBounds(r, c) && board[r][c] === null;

    const openEnds = (end1Open ? 1 : 0) + (end2Open ? 1 : 0);

    if (count >= 5) {
      if (!blockTwoEnds || !(end1Opp && end2Opp)) {
        return { score: 1000000, threat: "win" };
      }
      return { score: 50, threat: "blocked5" };
    }

    if (openEnds === 0 && end1Blocked && end2Blocked) {
      return { score: 0, threat: "dead" };
    }

    if (count === 4) {
      if (openEnds === 2) return { score: 50000, threat: "open4" };
      if (openEnds === 1) return { score: 6000, threat: "half4" };
    }
    if (count === 3) {
      if (openEnds === 2) return { score: 4500, threat: "open3" };
      if (openEnds === 1) return { score: 500, threat: "half3" };
    }
    if (count === 2) {
      if (openEnds === 2) return { score: 220, threat: "open2" };
      if (openEnds === 1) return { score: 40, threat: "half2" };
    }
    return { score: openEnds === 2 ? 12 : 4, threat: "one" };
  }

  function scorePoint(board, row, col, symbol, blockTwoEnds, isHard) {
    let total = 0;
    let open4 = 0;
    let half4 = 0;
    let open3 = 0;
    let isWin = false;

    for (let d = 0; d < DIRS.length; d++) {
      const res = evaluateDirection(board, row, col, DIRS[d][0], DIRS[d][1], symbol, blockTwoEnds);
      total += res.score;
      if (res.threat === "win") isWin = true;
      else if (res.threat === "open4") open4++;
      else if (res.threat === "half4") half4++;
      else if (res.threat === "open3") open3++;
    }

    if (isHard) {
      if (isWin) total += 500000;
      else if (open4 > 0 || half4 >= 2) total += 80000;
      else if (half4 >= 1 && open3 >= 1) total += 40000;
      else if (open3 >= 2) total += 25000;
    }

    return { total, isWin, open4, half4, open3 };
  }

  function chooseAction(state, playerId, level = "medium", rng = Math.random) {
    if (!state || rules.isGameOver(state) || state.currentPlayerId !== playerId) {
      throw new Error("No legal actions available for bot.");
    }

    const safeRng = typeof rng === "function" ? rng : Math.random;
    const normalizedLevel = level === "easy" || level === "hard" ? level : "medium";
    const board = state.board;
    const blockTwoEnds = state.config ? state.config.blockTwoEnds !== false : true;

    const candidates = getCandidates(board, 2);
    if (candidates.length === 0) {
      throw new Error("No legal actions available for bot.");
    }

    if (state.moveCount === 0) {
      const start = pickRandom(candidates, safeRng);
      return { type: "place", playerId, row: start.row, col: start.col };
    }

    if (normalizedLevel === "easy") {
      const pick = pickRandom(candidates, safeRng);
      return { type: "place", playerId, row: pick.row, col: pick.col };
    }

    const me = state.players.find((p) => p.id === playerId);
    const mySymbol = me ? me.symbol : "X";
    const oppSymbol = mySymbol === "X" ? "O" : "X";
    const isHard = normalizedLevel === "hard";
    const defenseWeight = isHard ? 1.08 : 0.96;
    const center = (SIZE - 1) / 2;

    let bestScore = -Infinity;
    let bestMoves = [];

    for (let i = 0; i < candidates.length; i++) {
      const { row, col } = candidates[i];
      const atk = scorePoint(board, row, col, mySymbol, blockTwoEnds, isHard);
      const def = scorePoint(board, row, col, oppSymbol, blockTwoEnds, isHard);

      let score;
      if (atk.isWin) {
        score = 10000000 + atk.total;
      } else if (def.isWin) {
        score = 5000000 + def.total;
      } else {
        const dist = Math.abs(row - center) + Math.abs(col - center);
        score = atk.total + def.total * defenseWeight - dist * 0.6;
      }

      if (score > bestScore + 1e-6) {
        bestScore = score;
        bestMoves = [{ row, col }];
      } else if (Math.abs(score - bestScore) <= 1e-6) {
        bestMoves.push({ row, col });
      }
    }

    const chosen = pickRandom(bestMoves, safeRng);
    return { type: "place", playerId, row: chosen.row, col: chosen.col };
  }

  return { chooseAction };
});
