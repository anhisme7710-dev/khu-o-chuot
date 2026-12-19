"use strict";

const assert = require("node:assert/strict");
const RULES = require("../games/dai-gia-hem/rules.js");
const BOT = require("../games/dai-gia-hem/bot.js");

function makeSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getActiveActorId(state) {
  if (state.phase === "auction" && state.auction) return state.auction.currentBidderId;
  if (state.phase === "trade" && state.pendingTrade) return state.pendingTrade.toPlayerId;
  if (state.phase === "debt" && state.debt) return state.debt.playerId;
  return state.currentPlayerId;
}

function runSimulation() {
  const TOTAL_GAMES = 1000;
  const MAX_ACTIONS_PER_GAME = 3500;
  const rng = makeSeededRng(20260419);
  const levels = ["easy", "medium", "hard"];
  const start = Date.now();

  let totalTurns = 0;
  let totalActions = 0;
  let bankruptcies = 0;
  let maxTurnEnds = 0;
  let lastStandingEnds = 0;
  const seatWins = [0, 0, 0, 0];

  for (let g = 0; g < TOTAL_GAMES; g += 1) {
    const players = [
      { id: "p0", name: "An", isBot: true, botLevel: levels[g % 3] },
      { id: "p1", name: "Bình", isBot: true, botLevel: levels[(g + 1) % 3] },
      { id: "p2", name: "Chi", isBot: true, botLevel: levels[(g + 2) % 3] },
      { id: "p3", name: "Dũng", isBot: true, botLevel: levels[(g + 1) % 3] }
    ];

    let state = RULES.createState({ startingCash: 1500, enableAuction: true, maxTurns: 250 }, players, rng);
    const initialTotal = state.bankCash + state.players.reduce((a, p) => a + p.cash, 0);
    let actions = 0;

    while (!RULES.isGameOver(state)) {
      if (actions >= MAX_ACTIONS_PER_GAME) {
        throw new Error(`Deadlock in game ${g} at phase=${state.phase}, turn=${state.turnNumber}`);
      }
      const actorId = getActiveActorId(state);
      assert.ok(actorId, `Missing actorId in game ${g} phase=${state.phase}`);
      const actor = state.players.find((p) => p.id === actorId);
      const view = RULES.getPlayerView(state, actorId);
      const action = BOT.chooseAction(view, actorId, actor.botLevel, rng);
      assert.ok(action, `Bot returned null for ${actorId} in phase=${state.phase}`);
      state = RULES.applyAction(state, action, rng);
      actions += 1;

      const currentTotal = state.bankCash + state.players.reduce((a, p) => a + p.cash, 0);
      assert.equal(currentTotal, initialTotal, `Money conservation failed in game ${g} action ${actions}: ${initialTotal} -> ${currentTotal}`);
    }

    const finalTotal = state.bankCash + state.players.reduce((a, p) => a + p.cash, 0);
    assert.equal(finalTotal, initialTotal, `Final money mismatch in game ${g}`);

    totalTurns += state.turnNumber;
    totalActions += actions;
    bankruptcies += state.players.filter((p) => p.bankrupt).length;

    const res = RULES.getResult(state);
    if (res.reason === "max-turns" || res.reason === "time-limit") maxTurnEnds += 1;
    else lastStandingEnds += 1;

    if (res.winnerId) {
      const seat = Number(res.winnerId.slice(1));
      if (seat >= 0 && seat < 4) seatWins[seat] += 1;
    }
    if ((g + 1) % 250 === 0) {
      console.log(`Progress: ${g + 1}/${TOTAL_GAMES} (${Date.now() - start}ms)`);
    }
  }

  const elapsed = Date.now() - start;
  console.log("=== Đại Gia Hẻm: 1,000 Bot-vs-Bot 4P Simulation ===");
  console.log(`Games: ${TOTAL_GAMES} | 0 deadlocks | 0 illegal moves | 100% money conservation`);
  console.log(`Avg turns: ${(totalTurns / TOTAL_GAMES).toFixed(1)} | Avg actions: ${(totalActions / TOTAL_GAMES).toFixed(1)}`);
  console.log(`Endings: last-standing=${lastStandingEnds} | max-turns=${maxTurnEnds} | total bankruptcies=${bankruptcies}`);
  console.log(
    `Win rate by seat: S0=${((seatWins[0] / TOTAL_GAMES) * 100).toFixed(1)}% | S1=${((seatWins[1] / TOTAL_GAMES) * 100).toFixed(1)}% | S2=${((seatWins[2] / TOTAL_GAMES) * 100).toFixed(1)}% | S3=${((seatWins[3] / TOTAL_GAMES) * 100).toFixed(1)}%`
  );
  console.log(`Duration: ${elapsed}ms`);
}

runSimulation();
