(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-ca-ngua"] = root.KOC.GameModules["co-ca-ngua"] || {};
    root.KOC.GameModules["co-ca-ngua"]["rules"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const TRACK_LENGTH = 56;
  const ENTRY_STEP = 55;
  const HOME_MAX = 6;
  const HORSES_PER_PLAYER = 4;
  const DEFAULT_MAX_TURNS = 800;
  const MAX_CONSECUTIVE_EXTRA = 2;

  const PLAYER_COLORS = ["#E8743B", "#F5C542", "#5FAF7A", "#7A9BB0"];
  const COLOR_NAMES = ["Cam gạch", "Vàng đèn", "Xanh rêu", "Xanh tôn"];
  const GOAL_STEPS = [3, 4, 5, 6];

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

  function getTrackIndex(player, step) {
    return (player.startOffset + step) % TRACK_LENGTH;
  }

  function canExitWithDice(config, dice) {
    if (config && config.exitDice === "6only") {
      return dice === 6;
    }
    return dice === 1 || dice === 6;
  }

  // Returns { playerIndex, horseIndex, player, horse } or null
  function findOccupantAtTrack(state, trackIdx) {
    for (let pi = 0; pi < state.players.length; pi += 1) {
      const p = state.players[pi];
      for (let hi = 0; hi < p.horses.length; hi += 1) {
        const h = p.horses[hi];
        if (h.pos === "track" && getTrackIndex(p, h.step) === trackIdx) {
          return { playerIndex: pi, horseIndex: hi, player: p, horse: h };
        }
      }
    }
    return null;
  }

  function hasOwnHorseAtHome(player, stair) {
    for (let i = 0; i < player.horses.length; i += 1) {
      const h = player.horses[i];
      if (h.pos === "home" && h.step === stair) return true;
    }
    return false;
  }

  function isPlayerWon(player) {
    if (player.horses.length !== HORSES_PER_PLAYER) return false;
    const steps = player.horses
      .filter((h) => h.pos === "home")
      .map((h) => h.step)
      .sort((a, b) => a - b);
    if (steps.length !== HORSES_PER_PLAYER) return false;
    for (let i = 0; i < GOAL_STEPS.length; i += 1) {
      if (steps[i] !== GOAL_STEPS[i]) return false;
    }
    return true;
  }

  function getPlayerProgressScore(player) {
    let score = 0;
    for (let i = 0; i < player.horses.length; i += 1) {
      const h = player.horses[i];
      if (h.pos === "track") {
        score += 1 + h.step;
      } else if (h.pos === "home") {
        score += 57 + h.step * 10;
      }
    }
    return score;
  }

  function buildRankings(players, winnerId) {
    const scored = players.map((p) => ({
      playerId: p.id,
      name: p.name,
      seatIndex: p.seatIndex,
      score: getPlayerProgressScore(p),
      homeCount: p.horses.filter((h) => h.pos === "home").length,
      isWinner: winnerId ? p.id === winnerId : false
    }));

    scored.sort((a, b) => {
      if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
      if (b.score !== a.score) return b.score - a.score;
      return a.seatIndex - b.seatIndex;
    });

    let currentRank = 1;
    return scored.map((item, idx) => {
      if (idx > 0) {
        const prev = scored[idx - 1];
        if (prev.isWinner !== item.isWinner || prev.score !== item.score) {
          currentRank = idx + 1;
        }
      }
      return {
        playerId: item.playerId,
        name: item.name,
        score: item.score,
        homeCount: item.homeCount,
        rank: currentRank
      };
    });
  }

  function computeMoveActionsForPlayer(state, player, dice) {
    const actions = [];

    for (let i = 0; i < player.horses.length; i += 1) {
      const h = player.horses[i];

      if (h.pos === "barn") {
        if (canExitWithDice(state.config, dice)) {
          const startTrackIdx = getTrackIndex(player, 0);
          const occ = findOccupantAtTrack(state, startTrackIdx);
          if (!occ || occ.player.id !== player.id) {
            actions.push({
              type: "exit",
              playerId: player.id,
              horseId: h.id
            });
          }
        }
      } else if (h.pos === "track") {
        if (h.step === ENTRY_STEP) {
          // Climb straight onto stair = dice (1..6) if stairs 1..dice are clear
          let blocked = false;
          for (let s = 1; s <= dice; s += 1) {
            if (hasOwnHorseAtHome(player, s)) {
              blocked = true;
              break;
            }
          }
          if (!blocked && dice >= 1 && dice <= HOME_MAX) {
            actions.push({
              type: "move",
              playerId: player.id,
              horseId: h.id,
              to: "home",
              targetStep: dice
            });
          }
        } else if (h.step + dice <= ENTRY_STEP) {
          // Check intermediate squares step+1 .. step+dice-1 are completely empty
          let blocked = false;
          for (let s = h.step + 1; s < h.step + dice; s += 1) {
            const idx = getTrackIndex(player, s);
            if (findOccupantAtTrack(state, idx)) {
              blocked = true;
              break;
            }
          }
          if (!blocked) {
            const targetStep = h.step + dice;
            const destIdx = getTrackIndex(player, targetStep);
            const occ = findOccupantAtTrack(state, destIdx);
            if (!occ || occ.player.id !== player.id) {
              actions.push({
                type: "move",
                playerId: player.id,
                horseId: h.id,
                to: "track",
                targetStep
              });
            }
          }
        }
      } else if (h.pos === "home") {
        if (dice > h.step && dice <= HOME_MAX) {
          let blocked = false;
          for (let s = h.step + 1; s <= dice; s += 1) {
            if (hasOwnHorseAtHome(player, s)) {
              blocked = true;
              break;
            }
          }
          if (!blocked) {
            actions.push({
              type: "move",
              playerId: player.id,
              horseId: h.id,
              to: "home",
              targetStep: dice
            });
          }
        }
      }
    }

    return actions;
  }

  function advanceTurnOrExtra(next, dice, eventParts) {
    if (next.turnCount >= next.config.maxTurns) {
      next.status = "finished";
      next.phase = "done";
      next.consecutiveSixes = 0;
      const rankings = buildRankings(next.players, null);
      const topScore = rankings[0].score;
      const winners = rankings.filter((r) => r.score === topScore).map((r) => r.playerId);
      const isDraw = winners.length > 1;
      next.result = {
        winnerId: isDraw ? null : winners[0],
        winners,
        isDraw,
        reason: isDraw
          ? "Hết " + next.config.maxTurns + " lượt, hòa điểm tiến độ (" + topScore + ")."
          : "Hết " + next.config.maxTurns + " lượt, " + rankings[0].name + " thắng theo điểm tiến độ (" + topScore + ").",
        rankings
      };
      eventParts.push("Hết " + next.config.maxTurns + " lượt, chốt kết quả.");
      return false;
    }

    if (dice === 6 && next.consecutiveSixes < MAX_CONSECUTIVE_EXTRA) {
      next.consecutiveSixes += 1;
      next.phase = "roll";
      eventParts.push("Được đổ thêm lượt (" + next.consecutiveSixes + "/" + MAX_CONSECUTIVE_EXTRA + ").");
      return true;
    }

    next.consecutiveSixes = 0;
    next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
    next.phase = "roll";
    if (dice === 6) {
      eventParts.push("Đã đủ 2 lượt thêm liên tiếp, chuyển lượt.");
    }
    return false;
  }

  function createState(config, players) {
    const cfg = config || {};
    const list = Array.isArray(players) ? players : [];
    if (list.length < 2 || list.length > 4) {
      throw new Error("Cờ Cá Ngựa cần 2–4 người chơi.");
    }

    const exitDice = cfg.exitDice === "6only" ? "6only" : "1or6";
    const maxTurns =
      typeof cfg.maxTurns === "number" && cfg.maxTurns > 0
        ? Math.floor(cfg.maxTurns)
        : DEFAULT_MAX_TURNS;

    const normalizedPlayers = list.map((p, idx) => ({
      id: String(p.id),
      name: p.name ? String(p.name) : "Người chơi " + (idx + 1),
      seatIndex: idx,
      startOffset: idx * 14,
      color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
      colorName: COLOR_NAMES[idx % COLOR_NAMES.length],
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || "medium",
      horses: [
        { id: 0, pos: "barn", step: 0 },
        { id: 1, pos: "barn", step: 0 },
        { id: 2, pos: "barn", step: 0 },
        { id: 3, pos: "barn", step: 0 }
      ]
    }));

    return {
      game: "co-ca-ngua",
      trackLength: TRACK_LENGTH,
      config: {
        exitDice,
        maxTurns
      },
      players: normalizedPlayers,
      currentPlayerIndex: 0,
      phase: "roll",
      dice: null,
      lastDice: null,
      turnCount: 0,
      consecutiveSixes: 0,
      lastEvent: {
        type: "start",
        playerId: normalizedPlayers[0].id,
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

    if (state.phase === "roll") {
      return [{ type: "roll", playerId: current.id }];
    }

    if (state.phase === "move") {
      const moves = computeMoveActionsForPlayer(state, current, state.dice);
      if (moves.length === 0) {
        return [{ type: "pass", playerId: current.id }];
      }
      return moves;
    }

    return [];
  }

  function applyAction(state, action, rng) {
    if (isGameOver(state)) {
      throw new Error("Ván đấu đã kết thúc.");
    }
    if (!action || !action.type) {
      throw new Error("Hành động không hợp lệ.");
    }
    const current = state.players[state.currentPlayerIndex];
    if (!current || current.id !== String(action.playerId)) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    const legal = getLegalActions(state, current.id);
    const matched = legal.find(
      (a) =>
        a.type === action.type &&
        a.horseId === action.horseId &&
        a.to === action.to &&
        a.targetStep === action.targetStep
    );
    if (!matched) {
      throw new Error("Nước đi không hợp lệ.");
    }

    const next = clone(state);
    const player = next.players[next.currentPlayerIndex];
    const parts = [];

    if (matched.type === "roll") {
      const dice = rollDie(rng);
      next.dice = dice;
      next.lastDice = dice;
      next.turnCount += 1;
      parts.push(player.name + " đổ ra " + dice);

      const moves = computeMoveActionsForPlayer(next, player, dice);
      if (moves.length === 0) {
        parts.push("không có nước đi hợp lệ (bỏ lượt)");
        const extra = advanceTurnOrExtra(next, dice, parts);
        next.dice = null;
        next.lastEvent = {
          type: "pass",
          playerId: player.id,
          dice,
          extraTurn: extra,
          text: parts.join(" · ")
        };
      } else {
        next.phase = "move";
        parts.push("chọn ngựa để đi");
        next.lastEvent = {
          type: "roll",
          playerId: player.id,
          dice,
          extraTurn: false,
          text: parts.join(" · ")
        };
      }
      return next;
    }

    if (matched.type === "pass") {
      const dice = next.dice;
      parts.push(player.name + " bỏ lượt");
      const extra = advanceTurnOrExtra(next, dice, parts);
      next.dice = null;
      next.lastEvent = {
        type: "pass",
        playerId: player.id,
        dice,
        extraTurn: extra,
        text: parts.join(" · ")
      };
      return next;
    }

    const horse = player.horses.find((h) => h.id === matched.horseId);
    const dice = next.dice;
    let kickedName = null;
    let eventType = matched.type;

    if (matched.type === "exit") {
      const startTrackIdx = getTrackIndex(player, 0);
      const occ = findOccupantAtTrack(next, startTrackIdx);
      if (occ && occ.player.id !== player.id) {
        occ.horse.pos = "barn";
        occ.horse.step = 0;
        kickedName = occ.player.name;
      }
      horse.pos = "track";
      horse.step = 0;
      parts.push(player.name + " xuất chuồng ngựa #" + (horse.id + 1));
      if (kickedName) {
        eventType = "kick";
        parts.push("đá ngựa của " + kickedName + " về chuồng!");
      }
    } else if (matched.type === "move") {
      if (matched.to === "track") {
        const destIdx = getTrackIndex(player, matched.targetStep);
        const occ = findOccupantAtTrack(next, destIdx);
        if (occ && occ.player.id !== player.id) {
          occ.horse.pos = "barn";
          occ.horse.step = 0;
          kickedName = occ.player.name;
        }
        horse.pos = "track";
        horse.step = matched.targetStep;
        parts.push(player.name + " di chuyển ngựa #" + (horse.id + 1) + " đến ô " + matched.targetStep);
        if (kickedName) {
          eventType = "kick";
          parts.push("đá ngựa của " + kickedName + " về chuồng!");
        }
      } else if (matched.to === "home") {
        const fromHome = horse.pos === "home";
        horse.pos = "home";
        horse.step = matched.targetStep;
        eventType = "home";
        parts.push(
          player.name +
            (fromHome ? " leo thang ngựa #" : " đưa ngựa #") +
            (horse.id + 1) +
            " lên bậc " +
            matched.targetStep
        );
      }
    }

    next.dice = null;

    if (isPlayerWon(player)) {
      next.status = "finished";
      next.phase = "done";
      next.consecutiveSixes = 0;
      const rankings = buildRankings(next.players, player.id);
      next.result = {
        winnerId: player.id,
        winners: [player.id],
        isDraw: false,
        reason: player.name + " đã xếp đủ 4 ngựa lên bậc 3–4–5–6 và CHIẾN THẮNG!",
        rankings
      };
      eventType = "win";
      parts.push("CHIẾN THẮNG!");
      next.lastEvent = {
        type: eventType,
        playerId: player.id,
        dice,
        extraTurn: false,
        text: parts.join(" · ")
      };
      return next;
    }

    const extra = advanceTurnOrExtra(next, dice, parts);
    next.lastEvent = {
      type: eventType,
      playerId: player.id,
      dice,
      extraTurn: extra,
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
    TRACK_LENGTH,
    ENTRY_STEP,
    HOME_MAX,
    HORSES_PER_PLAYER,
    PLAYER_COLORS,
    COLOR_NAMES,
    GOAL_STEPS,
    getTrackIndex,
    canExitWithDice,
    findOccupantAtTrack,
    getPlayerProgressScore,
    isPlayerWon,
    createState,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
