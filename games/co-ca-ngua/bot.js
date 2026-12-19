(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-ca-ngua"] = root.KOC.GameModules["co-ca-ngua"] || {};
    root.KOC.GameModules["co-ca-ngua"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["co-ca-ngua"].rules;

  function pickRandom(list, rng) {
    const fn = typeof rng === "function" ? rng : Math.random;
    const idx = Math.floor(Math.min(Math.max(Number(fn()), 0), 0.999999) * list.length);
    return list[idx];
  }

  function willKickEnemy(state, player, action) {
    if (action.type === "exit") {
      const idx = rules.getTrackIndex(player, 0);
      const occ = rules.findOccupantAtTrack(state, idx);
      return Boolean(occ && occ.player.id !== player.id);
    }
    if (action.type === "move" && action.to === "track") {
      const idx = rules.getTrackIndex(player, action.targetStep);
      const occ = rules.findOccupantAtTrack(state, idx);
      return Boolean(occ && occ.player.id !== player.id);
    }
    return false;
  }

  function countEnemyThreatsBehind(state, player, trackIdx) {
    let threats = 0;
    for (let dist = 1; dist <= 6; dist += 1) {
      const behindIdx = (trackIdx - dist + rules.TRACK_LENGTH) % rules.TRACK_LENGTH;
      const occ = rules.findOccupantAtTrack(state, behindIdx);
      if (occ && occ.player.id !== player.id) {
        threats += 1;
      }
    }
    return threats;
  }

  function scoreMedium(state, player, action) {
    if (willKickEnemy(state, player, action)) return 1000 + (action.targetStep || 0);
    if (action.type === "move" && action.to === "home") {
      return 600 + action.targetStep * 20;
    }
    if (action.type === "exit") return 500;
    if (action.type === "move" && action.to === "track") {
      return 100 + action.targetStep;
    }
    return 0;
  }

  function scoreHard(state, player, action) {
    let score = 0;
    const horse = player.horses.find((h) => h.id === action.horseId);

    if (willKickEnemy(state, player, action)) {
      score += 120;
    }

    if (action.type === "exit") {
      const activeCount = player.horses.filter((h) => h.pos === "track").length;
      score += 65 + (activeCount < 2 ? 25 : 0);
      const startIdx = rules.getTrackIndex(player, 0);
      score -= countEnemyThreatsBehind(state, player, startIdx) * 14;
      return score;
    }

    if (action.type === "move" && action.to === "home") {
      const fromTrack = horse && horse.pos === "track";
      score += (fromTrack ? 95 : 55) + action.targetStep * 14;
      // Reward occupying top stairs 6,5,4,3 cleanly
      if (action.targetStep >= 3) score += 20;
      return score;
    }

    if (action.type === "move" && action.to === "track") {
      score += 15 + action.targetStep * 1.1;
      if (action.targetStep === rules.ENTRY_STEP) {
        score += 40;
      }
      const destIdx = rules.getTrackIndex(player, action.targetStep);
      score -= countEnemyThreatsBehind(state, player, destIdx) * 16;
      if (horse && horse.pos === "track") {
        const curIdx = rules.getTrackIndex(player, horse.step);
        score += countEnemyThreatsBehind(state, player, curIdx) * 12;
      }
      return score;
    }

    return score;
  }

  function chooseAction(state, playerId, level, rng) {
    const legal = rules.getLegalActions(state, playerId);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];

    const lv = level || "medium";
    if (lv === "easy") {
      return pickRandom(legal, rng);
    }

    const player = state.players.find((p) => p.id === String(playerId));
    if (!player) return legal[0];

    const scorer = lv === "hard" ? scoreHard : scoreMedium;
    let bestScore = -Infinity;
    let best = [];

    for (let i = 0; i < legal.length; i += 1) {
      const s = scorer(state, player, legal[i]);
      if (s > bestScore) {
        bestScore = s;
        best = [legal[i]];
      } else if (s === bestScore) {
        best.push(legal[i]);
      }
    }

    return best.length === 1 ? best[0] : pickRandom(best, rng);
  }

  return { chooseAction };
});
