(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["o-an-quan"] = root.KOC.GameModules["o-an-quan"] || {};
    root.KOC.GameModules["o-an-quan"]["rules"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const TOTAL_PITS = 12;
  const QUAN_PITS = [5, 11];
  const P0_PITS = [0, 1, 2, 3, 4];
  const P1_PITS = [6, 7, 8, 9, 10];
  const MAX_TURNS = 300;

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

  function isQuanPit(idx) {
    return idx === 5 || idx === 11;
  }

  function getSidePits(seatIndex) {
    return seatIndex === 0 ? P0_PITS : P1_PITS;
  }

  function pitEmpty(pit) {
    return pit.dan === 0 && pit.quan === 0;
  }

  function directionToStep(seatIndex, direction) {
    if (seatIndex === 0) {
      return direction === "right" ? 1 : -1;
    }
    return direction === "right" ? -1 : 1;
  }

  function getPlayerScore(player) {
    return player.capturedDan + player.capturedQuan * 10 - player.debt;
  }

  function bothQuanEmpty(state) {
    return pitEmpty(state.pits[5]) && pitEmpty(state.pits[11]);
  }

  function ensurePlayerHasStones(state, playerIndex, eventNotes) {
    const side = getSidePits(playerIndex);
    const hasAny = side.some((idx) => state.pits[idx].dan > 0);
    if (hasAny) return false;

    const player = state.players[playerIndex];
    const needed = 5;
    if (player.capturedDan >= needed) {
      player.capturedDan -= needed;
    } else {
      const shortage = needed - player.capturedDan;
      player.capturedDan = 0;
      player.debt += shortage;
      eventNotes.push(player.name + " vay " + shortage + " dân để rải lại");
    }
    for (let i = 0; i < side.length; i += 1) {
      state.pits[side[i]].dan = 1;
    }
    return true;
  }

  function finalizeGame(state, reasonOverride) {
    // Sweep remaining stones on each side to its owner
    for (let seat = 0; seat < 2; seat += 1) {
      const side = getSidePits(seat);
      for (let i = 0; i < side.length; i += 1) {
        state.players[seat].capturedDan += state.pits[side[i]].dan;
        state.pits[side[i]].dan = 0;
      }
    }

    const s0 = getPlayerScore(state.players[0]);
    const s1 = getPlayerScore(state.players[1]);
    const isDraw = s0 === s1;
    const winnerId = isDraw ? null : s0 > s1 ? state.players[0].id : state.players[1].id;
    const winners = isDraw ? [state.players[0].id, state.players[1].id] : [winnerId];

    const rankings = [
      {
        playerId: state.players[0].id,
        name: state.players[0].name,
        score: s0,
        debt: state.players[0].debt,
        capturedDan: state.players[0].capturedDan,
        capturedQuan: state.players[0].capturedQuan,
        rank: isDraw ? 1 : s0 > s1 ? 1 : 2
      },
      {
        playerId: state.players[1].id,
        name: state.players[1].name,
        score: s1,
        debt: state.players[1].debt,
        capturedDan: state.players[1].capturedDan,
        capturedQuan: state.players[1].capturedQuan,
        rank: isDraw ? 1 : s1 > s0 ? 1 : 2
      }
    ].sort((a, b) => a.rank - b.rank || b.score - a.score);

    state.status = "finished";
    state.result = {
      winnerId,
      winners,
      isDraw,
      reason:
        reasonOverride ||
        (isDraw
          ? "Cả hai ô quan đã hết — hòa " + s0 + "–" + s1 + "!"
          : rankings[0].name + " thắng " + rankings[0].score + "–" + rankings[1].score + "!"),
      rankings
    };
  }

  function createState(config, players) {
    const cfg = config || {};
    const list = Array.isArray(players) ? players : [];
    if (list.length !== 2) {
      throw new Error("Ô Ăn Quan cần đúng 2 người chơi.");
    }

    const pits = [];
    for (let i = 0; i < TOTAL_PITS; i += 1) {
      if (isQuanPit(i)) {
        pits.push({ dan: 0, quan: 1 });
      } else {
        pits.push({ dan: 5, quan: 0 });
      }
    }

    const normalizedPlayers = list.map((p, idx) => ({
      id: String(p.id),
      name: p.name ? String(p.name) : "Người chơi " + (idx + 1),
      seatIndex: idx,
      capturedDan: 0,
      capturedQuan: 0,
      debt: 0,
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || "medium"
    }));

    return {
      game: "o-an-quan",
      config: {
        eatQuanAnytime: cfg.eatQuanAnytime !== false
      },
      pits,
      players: normalizedPlayers,
      currentPlayerIndex: 0,
      turnCount: 0,
      lastEvent: {
        type: "start",
        playerId: normalizedPlayers[0].id,
        path: [],
        captured: [],
        text: "Bắt đầu ván mới! " + normalizedPlayers[0].name + " chọn ô dân để rải."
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
    const cur = state.players[state.currentPlayerIndex];
    if (!cur || cur.id !== String(playerId)) return [];

    const side = getSidePits(state.currentPlayerIndex);
    const actions = [];
    for (let i = 0; i < side.length; i += 1) {
      const pitIndex = side[i];
      if (state.pits[pitIndex].dan > 0) {
        actions.push({ type: "sow", playerId: cur.id, pitIndex, direction: "left" });
        actions.push({ type: "sow", playerId: cur.id, pitIndex, direction: "right" });
      }
    }
    return actions;
  }

  function applyAction(state, action) {
    if (isGameOver(state)) {
      throw new Error("Ván đấu đã kết thúc.");
    }
    if (!action || action.type !== "sow") {
      throw new Error("Hành động không hợp lệ.");
    }
    const cur = state.players[state.currentPlayerIndex];
    if (!cur || cur.id !== String(action.playerId)) {
      throw new Error("Chưa đến lượt của bạn.");
    }
    if (action.direction !== "left" && action.direction !== "right") {
      throw new Error("Chiều rải không hợp lệ.");
    }

    const side = getSidePits(state.currentPlayerIndex);
    const pitIndex = Number(action.pitIndex);
    if (side.indexOf(pitIndex) < 0 || state.pits[pitIndex].dan <= 0) {
      throw new Error("Ô dân không hợp lệ hoặc đang trống.");
    }

    const next = clone(state);
    const player = next.players[next.currentPlayerIndex];
    const step = directionToStep(next.currentPlayerIndex, action.direction);

    let curIdx = pitIndex;
    let hand = next.pits[curIdx].dan;
    next.pits[curIdx].dan = 0;

    const path = [curIdx];
    const captured = [];
    let totalCapturedPts = 0;
    let guard = 0;

    while (guard < 200) {
      guard += 1;
      for (let i = 0; i < hand; i += 1) {
        curIdx = (curIdx + step + TOTAL_PITS) % TOTAL_PITS;
        next.pits[curIdx].dan += 1;
        path.push(curIdx);
      }

      const nextIdx = (curIdx + step + TOTAL_PITS) % TOTAL_PITS;
      if (isQuanPit(nextIdx)) {
        // Stop before a quan pit
        break;
      }

      if (next.pits[nextIdx].dan > 0) {
        // Continue sowing
        hand = next.pits[nextIdx].dan;
        next.pits[nextIdx].dan = 0;
        curIdx = nextIdx;
        continue;
      }

      // Empty pit -> check capture chain
      let emptyIdx = nextIdx;
      while (guard < 200) {
        guard += 1;
        const targetIdx = (emptyIdx + step + TOTAL_PITS) % TOTAL_PITS;
        if (!pitEmpty(next.pits[emptyIdx]) || pitEmpty(next.pits[targetIdx])) {
          break;
        }
        // Optional strict rule: cannot eat quan when fewer than 5 dan in that quan pit
        if (
          isQuanPit(targetIdx) &&
          next.pits[targetIdx].quan > 0 &&
          !next.config.eatQuanAnytime &&
          next.pits[targetIdx].dan < 5
        ) {
          break;
        }
        const gotDan = next.pits[targetIdx].dan;
        const gotQuan = next.pits[targetIdx].quan;
        player.capturedDan += gotDan;
        player.capturedQuan += gotQuan;
        next.pits[targetIdx].dan = 0;
        next.pits[targetIdx].quan = 0;
        const pts = gotDan + gotQuan * 10;
        totalCapturedPts += pts;
        captured.push({ pitIndex: targetIdx, dan: gotDan, quan: gotQuan, points: pts });

        emptyIdx = (targetIdx + step + TOTAL_PITS) % TOTAL_PITS;
      }
      break;
    }

    next.turnCount += 1;
    const notes = [
      player.name +
        " rải ô " +
        (pitIndex + 1) +
        " sang " +
        (action.direction === "right" ? "phải" : "trái")
    ];
    if (totalCapturedPts > 0) {
      notes.push("ăn được " + totalCapturedPts + " điểm!");
    }

    if (bothQuanEmpty(next)) {
      finalizeGame(next);
      notes.push(next.result.reason);
    } else if (next.turnCount >= MAX_TURNS) {
      finalizeGame(next, "Hết " + MAX_TURNS + " lượt, chốt điểm!");
      notes.push(next.result.reason);
    } else {
      next.currentPlayerIndex = 1 - next.currentPlayerIndex;
      ensurePlayerHasStones(next, next.currentPlayerIndex, notes);
    }

    next.lastEvent = {
      type: totalCapturedPts > 0 ? "capture" : "sow",
      playerId: player.id,
      pitIndex,
      direction: action.direction,
      path,
      captured,
      totalCapturedPts,
      text: notes.join(" · ")
    };

    return next;
  }

  function getPlayerView(state, playerId) {
    const clean = stripPrivate(state);
    clean.viewerId = playerId === null || playerId === undefined ? null : String(playerId);
    return clean;
  }

  return {
    TOTAL_PITS,
    QUAN_PITS,
    P0_PITS,
    P1_PITS,
    getPlayerScore,
    createState,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
