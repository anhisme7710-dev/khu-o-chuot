"use strict";

const assert = require("node:assert/strict");
const rules = require("../games/tien-len/rules.js");
const bot = require("../games/tien-len/bot.js");

function makeSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function playOneGame(playerConfigs, config, rng) {
  let s = rules.createState(Object.assign({}, config, { rng }), playerConfigs);
  const totalBefore = s.players.reduce((acc, p) => acc + p.chips, 0);
  let moves = 0;
  const MAX_MOVES = 400;

  while (!rules.isGameOver(s)) {
    if (moves >= MAX_MOVES) {
      throw new Error(`Deadlock detected after ${MAX_MOVES} moves`);
    }
    const cur = s.players[s.currentPlayerIndex];
    const view = rules.getPlayerView(s, cur.id);
    const action = bot.chooseAction(view, cur.id, cur.botLevel, rng);
    assert.ok(action, `Bot returned null for ${cur.id}`);
    s = JSON.parse(JSON.stringify(rules.applyAction(s, action)));
    moves += 1;
  }

  const totalAfter = s.players.reduce((acc, p) => acc + p.chips, 0);
  assert.equal(totalAfter, totalBefore, `Chip conservation failed: ${totalBefore} -> ${totalAfter}`);
  for (const p of s.players) {
    assert.ok(p.chips >= 0, `Negative chips for ${p.id}: ${p.chips}`);
  }

  return { result: rules.getResult(s), moves, players: s.players };
}

function runBench() {
  const start = Date.now();
  const rng = makeSeededRng(20261219);
  const levels = ["easy", "medium", "hard"];

  let totalGames = 0;
  let totalMoves = 0;
  let maxMoves = 0;
  let instantWins = 0;
  let chopCount = 0;
  let thoiCount = 0;

  // 1. 300 bot-vs-bot games (mix of 2P, 3P, 4P)
  for (let g = 0; g < 300; g += 1) {
    const numPlayers = g < 100 ? 2 : g < 200 ? 3 : 4;
    const players = Array.from({ length: numPlayers }, (_, i) => ({
      id: "p" + (i + 1),
      name: "Bot " + (i + 1),
      chips: 1000,
      isBot: true,
      botLevel: levels[(g + i) % levels.length]
    }));

    const out = playOneGame(players, { baseBet: 50, allowInstantWin: true, enableThoiPenalty: true, isFirstRound: true }, rng);
    totalGames += 1;
    totalMoves += out.moves;
    if (out.moves > maxMoves) maxMoves = out.moves;
    if (out.result.instantWin) instantWins += 1;
    if (out.result.chopEvents && out.result.chopEvents.length > 0) chopCount += out.result.chopEvents.length;
    if (out.result.thoiEvents && out.result.thoiEvents.length > 0) thoiCount += out.result.thoiEvents.length;
  }

  const elapsed300 = Date.now() - start;
  console.log("=== Tiến Lên Miền Nam: 300 Bot-vs-Bot Benchmark ===");
  console.log(`Games: ${totalGames} | 0 deadlocks | 0 illegal moves | 100% chip conservation`);
  console.log(`Avg moves: ${(totalMoves / totalGames).toFixed(1)} | Max moves: ${maxMoves}`);
  console.log(`Instant wins: ${instantWins} | Chop events: ${chopCount} | Thối events: ${thoiCount}`);
  console.log(`Duration: ${elapsed300}ms\n`);

  // 2. Hard vs Easy (100 games, 2P swapping seats)
  const hveStart = Date.now();
  let hardWins = 0;
  let easyWins = 0;
  const HVE_GAMES = 100;

  for (let g = 0; g < HVE_GAMES; g += 1) {
    const hardIsFirst = g % 2 === 0;
    const players = hardIsFirst
      ? [
          { id: "hard", name: "Hard", chips: 1000, isBot: true, botLevel: "hard" },
          { id: "easy", name: "Easy", chips: 1000, isBot: true, botLevel: "easy" }
        ]
      : [
          { id: "easy", name: "Easy", chips: 1000, isBot: true, botLevel: "easy" },
          { id: "hard", name: "Hard", chips: 1000, isBot: true, botLevel: "hard" }
        ];
    const out = playOneGame(players, { baseBet: 50, allowInstantWin: false, enableThoiPenalty: true, isFirstRound: true }, rng);
    if (out.result.winnerId === "hard") hardWins += 1;
    else easyWins += 1;
  }

  const hardRate = ((hardWins / HVE_GAMES) * 100).toFixed(1);
  console.log("=== Hard vs Easy (100 games 2P, swapped seats) ===");
  console.log(`Hard: ${hardWins} (${hardRate}%) | Easy: ${easyWins} (${(100 - Number(hardRate)).toFixed(1)}%) | Duration: ${Date.now() - hveStart}ms`);
  assert.ok(hardWins > easyWins, `Expected Hard (${hardWins}) > Easy (${easyWins})`);
}

runBench();
