(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["ran-va-thang"] = root.KOC.GameModules["ran-va-thang"] || {};
    root.KOC.GameModules["ran-va-thang"]["rules"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const BOARD_SIZE = 100;
  const DEFAULT_MAX_TURNS = 400;
  const MAX_CONSECUTIVE_EXTRA = 2;

  const PLAYER_COLORS = ["#E8743B", "#F5C542", "#5FAF7A", "#7A9BB0"];

  // 8 ladders (strictly ascending) and 8 snakes (strictly descending).
  // All 32 endpoints are distinct, avoiding 1 and 100, and non-cyclic.
  const LADDERS = Object.freeze({
    3: 22,
    8: 30,
    17: 45,
    28: 55,
    39: 61,
    51: 72,
    63: 85,
    71: 92
  });

  const SNAKES = Object.freeze({
    98: 78,
    95: 75,
    87: 56,
    79: 49,
    68: 41,
    59: 24,
    47: 19,
    32: 10
  });

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function stripPrivate(obj) {
    if (Array.isArray(obj)) {
      return obj.map(stripPrivate);
    }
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

  function rollDie(rng) {
    const fn = typeof rng === "function" ? rng : Math.random;
    const raw = Number(fn());
    const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.9999999999) : 0;
    return Math.floor(clamped * 6) + 1;
  }

  function buildRankings(players) {
    const sorted = players.slice().sort((a, b) => {
      if (b.position !== a.position) return b.position - a.position;
      return a.seatIndex - b.seatIndex;
    });
    let currentRank = 1;
    return sorted.map((p, idx) => {
      if (idx > 0 && p.position < sorted[idx - 1].position) {
        currentRank = idx + 1;
      }
      return {
        playerId: p.id,
        name: p.name,
        position: p.position,
        score: p.position,
        rank: currentRank
      };
    });
  }

  function createState(config, players) {
    const cfg = config || {};
    const list = Array.isArray(players) ? players : [];
    if (list.length < 2 || list.length > 4) {
      throw new Error("Rắn và Thang cần 2–4 người chơi.");
    }

    const maxTurns =
      typeof cfg.maxTurns === "number" && cfg.maxTurns > 0
        ? Math.floor(cfg.maxTurns)
        : DEFAULT_MAX_TURNS;

    const exactFinish = cfg.exactFinish !== false;

    const normalizedPlayers = list.map((p, idx) => ({
      id: String(p.id),
      name: p.name ? String(p.name) : "Người chơi " + (idx + 1),
      seatIndex: idx,
      color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
      position: 1,
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || "medium"
    }));

    return {
      game: "ran-va-thang",
      boardSize: BOARD_SIZE,
      ladders: Object.assign({}, LADDERS),
      snakes: Object.assign({}, SNAKES),
      config: {
        exactFinish,
        maxTurns
      },
      players: normalizedPlayers,
      currentPlayerIndex: 0,
      turnCount: 0,
      consecutiveSixes: 0,
      lastDice: null,
      lastEvent: {
        type: "start",
        playerId: normalizedPlayers[0].id,
        playerName: normalizedPlayers[0].name,
        dice: null,
        from: 1,
        rawTo: 1,
        to: 1,
        bounced: false,
        extraTurn: false,
        text: "Bắt đầu ván mới! " + normalizedPlayers[0].name + " đổ xúc xắc trước."
      },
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
    const current = state.players[state.currentPlayerIndex];
    if (!current || current.id !== String(playerId)) return [];
    return [{ type: "roll", playerId: current.id }];
  }

  function applyAction(state, action, rng) {
    if (isGameOver(state)) {
      throw new Error("Ván đấu đã kết thúc.");
    }
    if (!action || action.type !== "roll") {
      throw new Error("Hành động không hợp lệ.");
    }
    const current = state.players[state.currentPlayerIndex];
    if (!current || current.id !== String(action.playerId)) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    const next = clone(state);
    const player = next.players[next.currentPlayerIndex];
    const dice = rollDie(rng);
    const from = player.position;

    let rawTo = from + dice;
    let bounced = false;
    if (rawTo > BOARD_SIZE) {
      if (next.config.exactFinish) {
        const overshoot = rawTo - BOARD_SIZE;
        rawTo = BOARD_SIZE - overshoot;
        bounced = true;
      } else {
        rawTo = BOARD_SIZE;
      }
    }

    let to = rawTo;
    let eventType = bounced ? "bounce" : "move";
    const parts = [player.name + " đổ ra " + dice];

    if (bounced) {
      parts.push("vượt ô 100, dội ngược về ô " + rawTo);
    } else {
      parts.push("đi ô " + from + " → " + rawTo);
    }

    if (Object.prototype.hasOwnProperty.call(next.ladders, rawTo)) {
      to = next.ladders[rawTo];
      eventType = "ladder";
      parts.push("leo thang " + rawTo + " → " + to + "!");
    } else if (Object.prototype.hasOwnProperty.call(next.snakes, rawTo)) {
      to = next.snakes[rawTo];
      eventType = "snake";
      parts.push("trượt rắn " + rawTo + " → " + to + "!");
    }

    player.position = to;
    next.lastDice = dice;
    next.turnCount += 1;

    let extraTurn = false;

    if (to === BOARD_SIZE) {
      next.status = "finished";
      next.consecutiveSixes = 0;
      const rankings = buildRankings(next.players);
      next.result = {
        winnerId: player.id,
        winners: [player.id],
        isDraw: false,
        reason: player.name + " đã về đích ô 100!",
        rankings
      };
      eventType = "win";
      parts.push("Về đích ô 100 — CHIẾN THẮNG!");
    } else if (next.turnCount >= next.config.maxTurns) {
      next.status = "finished";
      next.consecutiveSixes = 0;
      const rankings = buildRankings(next.players);
      const topPos = rankings[0].position;
      const winners = rankings.filter((r) => r.position === topPos).map((r) => r.playerId);
      const isDraw = winners.length > 1;
      next.result = {
        winnerId: isDraw ? null : winners[0],
        winners,
        isDraw,
        reason: isDraw
          ? "Hết " + next.config.maxTurns + " lượt, hòa ở ô " + topPos + "."
          : "Hết " + next.config.maxTurns + " lượt, " + rankings[0].name + " dẫn đầu ở ô " + topPos + ".",
        rankings
      };
      parts.push("Hết " + next.config.maxTurns + " lượt, chốt kết quả.");
    } else if (dice === 6 && next.consecutiveSixes < MAX_CONSECUTIVE_EXTRA) {
      extraTurn = true;
      next.consecutiveSixes += 1;
      parts.push("Được đổ thêm lượt (" + next.consecutiveSixes + "/" + MAX_CONSECUTIVE_EXTRA + ").");
    } else {
      next.consecutiveSixes = 0;
      next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
      if (dice === 6) {
        parts.push("Đã đủ 2 lượt thêm liên tiếp, chuyển lượt.");
      }
    }

    next.lastEvent = {
      type: eventType,
      playerId: player.id,
      playerName: player.name,
      dice,
      from,
      rawTo,
      to,
      bounced,
      extraTurn,
      text: parts.join(" · ")
    };

    return next;
  }

  function getPlayerView(state, playerId) {
    const clean = stripPrivate(state);
    clean.viewerId = playerId === null || playerId === undefined ? null : String(playerId);
    return clean;
  }

  return {
    BOARD_SIZE,
    LADDERS,
    SNAKES,
    PLAYER_COLORS,
    createState,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
