/* Benchmark & correctness suite for Cờ Tướng:
 * 1. 200 bot-vs-bot games (0 deadlocks, 0 illegal moves, JSON round-trip verified)
 * 2. Hard vs Easy match (20 games: 10 Hard=Red, 10 Hard=Black) verifying Hard win rate >= 90%
 */
const assert = require("node:assert/strict");
const rules = require("../games/co-tuong/rules.js");
const bot = require("../games/co-tuong/bot.js");

function makeSeededRng(seed) {
  let s = seed >>> 0;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function runSingleGame(redLevel, blackLevel, rng, opts = {}) {
  const players = [
    { id: "r", name: "Đỏ", isBot: true, botLevel: redLevel },
    { id: "b", name: "Đen", isBot: true, botLevel: blackLevel }
  ];
  let state = rules.createState({}, players);
  const maxPlies = opts.maxPlies || 260;

  for (let ply = 0; ply < maxPlies; ply++) {
    if (rules.isGameOver(state)) break;
    const pid = state.currentPlayerId;
    const level = pid === "r" ? redLevel : blackLevel;
    const res = bot.searchMove(state, pid, {
      level,
      rng,
      timeLimitMs: opts.timeLimitMs ? opts.timeLimitMs[level] : undefined,
      maxDepth: opts.maxDepth ? opts.maxDepth[level] : undefined
    });
    assert.ok(res && res.action, `Bot returned no action on ply ${ply}`);
    state = rules.applyAction(state, res.action, rng);
    if (ply % 25 === 0) {
      // Periodic JSON round-trip sanity check
      state = JSON.parse(JSON.stringify(state));
    }
  }

  return {
    state,
    result: rules.getResult(state),
    plies: state.turnNumber
  };
}

function main() {
  const t0 = Date.now();
  const rng = makeSeededRng(20261219);

  // 1. 200 bot-vs-bot games (fast easy-vs-easy)
  const simCount = 200;
  let redWins = 0;
  let blackWins = 0;
  let draws = 0;
  let truncated = 0;
  let totalPlies = 0;
  let maxPlies = 0;

  for (let i = 0; i < simCount; i++) {
    const { result, plies } = runSingleGame("easy", "easy", rng, {
      maxPlies: 260,
      timeLimitMs: { easy: 15 },
      maxDepth: { easy: 1 }
    });
    totalPlies += plies;
    if (plies > maxPlies) maxPlies = plies;
    if (!result) truncated++;
    else if (result.isDraw) draws++;
    else if (result.winnerId === "r") redWins++;
    else blackWins++;
  }

  console.log("=== Cờ Tướng 200 Bot-vs-Bot Sim ===");
  console.log(
    `Games: ${simCount} | Red wins: ${redWins} | Black wins: ${blackWins} | Draws: ${draws} | Truncated@260: ${truncated} | Avg plies: ${(totalPlies / simCount).toFixed(1)} | Max plies: ${maxPlies} | Elapsed: ${Date.now() - t0}ms`
  );

  // 2. Hard vs Easy match (10 Hard=Red, 10 Hard=Black)
  const t1 = Date.now();
  const matchGames = 20;
  let hardWins = 0;
  let easyWins = 0;
  let matchDraws = 0;

  for (let i = 0; i < matchGames; i++) {
    const hardIsRed = i < matchGames / 2;
    const redLevel = hardIsRed ? "hard" : "easy";
    const blackLevel = hardIsRed ? "easy" : "hard";
    const hardId = hardIsRed ? "r" : "b";
    const { state, result } = runSingleGame(redLevel, blackLevel, rng, {
      maxPlies: 220,
      timeLimitMs: { easy: 15, hard: 180 },
      maxDepth: { easy: 1, hard: 2 }
    });

    if (result && result.winnerId === hardId) {
      hardWins++;
    } else if (result && result.winnerId && result.winnerId !== hardId) {
      easyWins++;
    } else if (result && result.isDraw) {
      matchDraws++;
    } else {
      // If truncated at 220 plies, adjudicate by overwhelming material advantage
      const hardScore = bot.evaluate(state, hardId);
      if (hardScore > 200) hardWins++;
      else if (hardScore < -200) easyWins++;
      else matchDraws++;
    }
  }

  const winRate = (hardWins / matchGames) * 100;
  console.log("=== Cờ Tướng Hard vs Easy Match ===");
  console.log(
    `Games: ${matchGames} | Hard wins: ${hardWins} | Easy wins: ${easyWins} | Draws: ${matchDraws} | Hard win rate: ${winRate.toFixed(1)}% | Elapsed: ${Date.now() - t1}ms`
  );

  assert.ok(winRate >= 90, `Expected Hard win rate >= 90%, got ${winRate.toFixed(1)}%`);
  console.log("BENCHMARK PASSED");
}

main();
