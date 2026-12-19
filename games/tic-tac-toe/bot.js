(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["tic-tac-toe"] = root.KOC.GameModules["tic-tac-toe"] || {};
    root.KOC.GameModules["tic-tac-toe"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["tic-tac-toe"].rules;

  function pickRandom(items, rng) {
    const idx = Math.floor(rng() * items.length);
    return items[Math.max(0, Math.min(items.length - 1, idx))];
  }

  function findImmediateWin(board, symbol) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (board[r][c] !== null) continue;
        board[r][c] = symbol;
        const win = rules.findWinningLine(board);
        board[r][c] = null;
        if (win && win.symbol === symbol) {
          return { row: r, col: c };
        }
      }
    }
    return null;
  }

  function minimax(board, isMaximizing, mySymbol, oppSymbol, depth, alpha, beta) {
    const win = rules.findWinningLine(board);
    if (win) {
      return win.symbol === mySymbol ? 10 - depth : depth - 10;
    }

    let emptyCount = 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (board[r][c] === null) emptyCount++;
      }
    }
    if (emptyCount === 0) return 0;

    if (isMaximizing) {
      let best = -Infinity;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          if (board[r][c] !== null) continue;
          board[r][c] = mySymbol;
          const score = minimax(board, false, mySymbol, oppSymbol, depth + 1, alpha, beta);
          board[r][c] = null;
          if (score > best) best = score;
          if (score > alpha) alpha = score;
          if (beta <= alpha) return best;
        }
      }
      return best;
    }

    let best = Infinity;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (board[r][c] !== null) continue;
        board[r][c] = oppSymbol;
        const score = minimax(board, true, mySymbol, oppSymbol, depth + 1, alpha, beta);
        board[r][c] = null;
        if (score < best) best = score;
        if (score < beta) beta = score;
        if (beta <= alpha) return best;
      }
    }
    return best;
  }

  function chooseAction(state, playerId, level = "medium", rng = Math.random) {
    const legal = rules.getLegalActions(state, playerId);
    if (legal.length === 0) {
      throw new Error("No legal actions available for bot.");
    }
    if (legal.length === 1) return legal[0];

    const safeRng = typeof rng === "function" ? rng : Math.random;
    const normalizedLevel = level === "easy" || level === "hard" ? level : "medium";

    if (normalizedLevel === "easy") {
      return pickRandom(legal, safeRng);
    }

    const me = state.players.find((p) => p.id === playerId);
    const mySymbol = me ? me.symbol : "X";
    const oppSymbol = mySymbol === "X" ? "O" : "X";
    const board = state.board.map((row) => row.slice());

    if (normalizedLevel === "medium") {
      const winMove = findImmediateWin(board, mySymbol);
      if (winMove) {
        return { type: "place", playerId, row: winMove.row, col: winMove.col };
      }
      const blockMove = findImmediateWin(board, oppSymbol);
      if (blockMove) {
        return { type: "place", playerId, row: blockMove.row, col: blockMove.col };
      }
      if (board[1][1] === null) {
        return { type: "place", playerId, row: 1, col: 1 };
      }
      const corners = legal.filter(
        (a) => (a.row === 0 || a.row === 2) && (a.col === 0 || a.col === 2)
      );
      return pickRandom(corners.length > 0 ? corners : legal, safeRng);
    }

    // Hard: unbeatable minimax
    let bestScore = -Infinity;
    let bestMoves = [];
    for (let i = 0; i < legal.length; i++) {
      const move = legal[i];
      board[move.row][move.col] = mySymbol;
      const score = minimax(board, false, mySymbol, oppSymbol, 0, -Infinity, Infinity);
      board[move.row][move.col] = null;
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [move];
      } else if (score === bestScore) {
        bestMoves.push(move);
      }
    }
    return pickRandom(bestMoves, safeRng);
  }

  return { chooseAction };
});
