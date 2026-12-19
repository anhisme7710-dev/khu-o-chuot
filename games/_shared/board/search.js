(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.KOC = root.KOC || {};
  root.KOC.BoardSearch = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const TT_EXACT = 0;
  const TT_LOWER = 1;
  const TT_UPPER = 2;
  const MATE_SCORE = 1000000;

  const LEVEL_DEFAULTS = {
    easy: { timeLimitMs: 100, maxDepth: 2 },
    medium: { timeLimitMs: 500, maxDepth: 4 },
    hard: { timeLimitMs: 1500, maxDepth: 6 }
  };

  class TranspositionTable {
    constructor(maxEntries = 100000) {
      this.maxEntries = Math.max(16, Math.floor(maxEntries) || 100000);
      this.map = new Map();
    }

    get(key) {
      const entry = this.map.get(key);
      if (entry === undefined) return undefined;
      return entry;
    }

    set(key, entry) {
      if (this.map.has(key)) {
        this.map.set(key, entry);
        return;
      }
      if (this.map.size >= this.maxEntries) {
        const oldestKey = this.map.keys().next().value;
        if (oldestKey !== undefined) this.map.delete(oldestKey);
      }
      this.map.set(key, entry);
    }

    clear() {
      this.map.clear();
    }

    get size() {
      return this.map.size;
    }
  }

  function getActivePlayerId(state, fallbackId) {
    if (state && typeof state.currentPlayerId === "string") return state.currentPlayerId;
    if (state && typeof state.turnPlayerId === "string") return state.turnPlayerId;
    if (state && typeof state.currentPlayer === "string") return state.currentPlayer;
    if (state && Array.isArray(state.players) && typeof state.currentPlayerIndex === "number") {
      const p = state.players[state.currentPlayerIndex];
      return p ? (typeof p === "string" ? p : p.id) : fallbackId;
    }
    return fallbackId;
  }

  function scoreTerminal(adapter, state, rootPlayerId, ply) {
    const res = adapter.getResult(state);
    if (!res || res.isDraw) return 0;
    const winners = Array.isArray(res.winners)
      ? res.winners
      : res.winnerId
        ? [res.winnerId]
        : [];
    if (winners.includes(rootPlayerId)) return MATE_SCORE - ply;
    return -MATE_SCORE + ply;
  }

  function actionKey(action) {
    if (!action || typeof action !== "object") return String(action);
    if (
      typeof action.fromRow === "number" &&
      typeof action.fromCol === "number" &&
      typeof action.toRow === "number" &&
      typeof action.toCol === "number"
    ) {
      return `${action.fromRow},${action.fromCol}-${action.toRow},${action.toCol}`;
    }
    if (typeof action.row === "number" && typeof action.col === "number") {
      return `${action.row},${action.col}`;
    }
    return JSON.stringify(action);
  }

  function searchBestMove(adapter, state, playerId, opts = {}) {
    const startMs = Date.now();
    const level = LEVEL_DEFAULTS[opts.level] ? opts.level : "medium";
    const defaults = LEVEL_DEFAULTS[level];
    const timeLimitMs =
      typeof opts.timeLimitMs === "number" && opts.timeLimitMs > 0
        ? opts.timeLimitMs
        : defaults.timeLimitMs;
    const maxDepth =
      typeof opts.maxDepth === "number" && opts.maxDepth >= 1
        ? Math.floor(opts.maxDepth)
        : defaults.maxDepth;
    const rng = typeof opts.rng === "function" ? opts.rng : Math.random;
    const tt = opts.tt instanceof TranspositionTable ? opts.tt : new TranspositionTable(50000);
    const deadline = startMs + timeLimitMs;

    const rootActions = adapter.getLegalActions(state, playerId) || [];
    if (rootActions.length === 0) {
      return { action: null, score: 0, depth: 0, nodes: 0, elapsedMs: Date.now() - startMs };
    }
    if (rootActions.length === 1) {
      return {
        action: rootActions[0],
        score: adapter.evaluate ? adapter.evaluate(state, playerId) : 0,
        depth: 0,
        nodes: 1,
        elapsedMs: Date.now() - startMs
      };
    }

    let nodes = 0;
    let aborted = false;

    function checkTime() {
      if ((nodes & 63) === 0 && Date.now() >= deadline) {
        aborted = true;
      }
      return aborted;
    }

    function orderMoves(s, actions, activeId, ttMoveKey) {
      let ordered = actions;
      if (typeof adapter.orderActions === "function") {
        ordered = adapter.orderActions(s, actions.slice(), activeId) || actions.slice();
      } else {
        ordered = actions.slice();
      }
      if (ttMoveKey) {
        const idx = ordered.findIndex((a) => actionKey(a) === ttMoveKey);
        if (idx > 0) {
          const [best] = ordered.splice(idx, 1);
          ordered.unshift(best);
        }
      }
      return ordered;
    }

    function alphabeta(s, depth, alpha, beta, ply) {
      nodes += 1;
      if (checkTime()) return 0;

      if (adapter.isGameOver(s)) {
        return scoreTerminal(adapter, s, playerId, ply);
      }

      const activeId = getActivePlayerId(s, playerId);
      const isMax = activeId === playerId;

      if (depth <= 0) {
        return adapter.evaluate(s, playerId);
      }

      const alphaOrig = alpha;
      const betaOrig = beta;
      const stateKey = adapter.getStateKey ? adapter.getStateKey(s) : null;
      const ttEntry = stateKey !== null ? tt.get(stateKey) : undefined;
      let ttMoveKey = null;

      if (ttEntry) {
        ttMoveKey = ttEntry.bestMoveKey || null;
        if (ttEntry.depth >= depth) {
          if (ttEntry.flag === TT_EXACT) return ttEntry.score;
          if (ttEntry.flag === TT_LOWER && ttEntry.score > alpha) alpha = ttEntry.score;
          else if (ttEntry.flag === TT_UPPER && ttEntry.score < beta) beta = ttEntry.score;
          if (alpha >= beta) return ttEntry.score;
        }
      }

      const legal = adapter.getLegalActions(s, activeId) || [];
      if (legal.length === 0) {
        return isMax ? -MATE_SCORE + ply : MATE_SCORE - ply;
      }

      const moves = orderMoves(s, legal, activeId, ttMoveKey);
      let bestScore = isMax ? -Infinity : Infinity;
      let bestMoveKey = actionKey(moves[0]);

      for (let i = 0; i < moves.length; i += 1) {
        const nextState = adapter.applyAction(s, moves[i]);
        const childScore = alphabeta(nextState, depth - 1, alpha, beta, ply + 1);
        if (aborted) return 0;

        if (isMax) {
          if (childScore > bestScore) {
            bestScore = childScore;
            bestMoveKey = actionKey(moves[i]);
          }
          if (bestScore > alpha) alpha = bestScore;
        } else {
          if (childScore < bestScore) {
            bestScore = childScore;
            bestMoveKey = actionKey(moves[i]);
          }
          if (bestScore < beta) beta = bestScore;
        }

        if (alpha >= beta) break;
      }

      if (stateKey !== null && !aborted) {
        let flag = TT_EXACT;
        if (bestScore <= alphaOrig) flag = TT_UPPER;
        else if (bestScore >= betaOrig) flag = TT_LOWER;
        tt.set(stateKey, { depth, score: bestScore, flag, bestMoveKey });
      }

      return bestScore;
    }

    let bestAction = rootActions[0];
    let bestScore = -Infinity;
    let completedDepth = 0;
    let prevOrdered = orderMoves(state, rootActions, playerId, null);
    let lastScoredMoves = [];

    for (let depth = 1; depth <= maxDepth; depth += 1) {
      if (depth > 1 && Date.now() >= deadline) break;

      let iterBestAction = prevOrdered[0];
      let iterBestScore = -Infinity;
      let alpha = -Infinity;
      const beta = Infinity;
      const scored = [];
      let iterAborted = false;

      for (let i = 0; i < prevOrdered.length; i += 1) {
        const act = prevOrdered[i];
        const nextState = adapter.applyAction(state, act);
        const sc = alphabeta(nextState, depth - 1, alpha, beta, 1);
        if (aborted) {
          iterAborted = true;
          break;
        }
        scored.push({ action: act, score: sc });
        if (sc > iterBestScore) {
          iterBestScore = sc;
          iterBestAction = act;
        }
        if (sc > alpha) alpha = sc;
      }

      if (iterAborted) {
        if (completedDepth === 0 && scored.length > 0) {
          bestAction = iterBestAction;
          bestScore = iterBestScore;
          completedDepth = 1;
          lastScoredMoves = scored;
        }
        break;
      }

      bestAction = iterBestAction;
      bestScore = iterBestScore;
      completedDepth = depth;
      lastScoredMoves = scored;

      // Sort moves by score descending for next iteration (PV first).
      scored.sort((a, b) => b.score - a.score);
      prevOrdered = scored.map((item) => item.action);

      // Stop early if forced win found.
      if (bestScore >= MATE_SCORE - maxDepth) break;
    }

    // Controlled randomness for easy level so beginners can beat it naturally.
    if (level === "easy" && lastScoredMoves.length > 1) {
      const sorted = lastScoredMoves.slice().sort((a, b) => b.score - a.score);
      if (sorted[0].score < MATE_SCORE - 10) {
        const poolSize = Math.min(sorted.length, Math.max(2, Math.min(5, Math.ceil(sorted.length * 0.4))));
        const pick = sorted[Math.floor(rng() * poolSize)];
        if (pick) {
          bestAction = pick.action;
          bestScore = pick.score;
        }
      }
    } else if (level === "medium" && lastScoredMoves.length > 1) {
      const sorted = lastScoredMoves.slice().sort((a, b) => b.score - a.score);
      const best = sorted[0].score;
      const nearBest = sorted.filter((m) => best - m.score <= 25);
      if (nearBest.length > 1 && best < MATE_SCORE - 10) {
        const pick = nearBest[Math.floor(rng() * nearBest.length)];
        if (pick) {
          bestAction = pick.action;
          bestScore = pick.score;
        }
      }
    }

    return {
      action: bestAction,
      score: Number.isFinite(bestScore) ? bestScore : 0,
      depth: completedDepth,
      nodes,
      elapsedMs: Date.now() - startMs
    };
  }

  return {
    TranspositionTable,
    searchBestMove,
    MATE_SCORE,
    TT_EXACT,
    TT_LOWER,
    TT_UPPER
  };
});
