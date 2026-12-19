const assert = require("node:assert/strict");
const registry = require("../engine/registry");
const { getCurrentPlayerId } = require("../engine/room-manager");

const GAMES_PER_SLUG = Number(process.env.SIM_GAMES || 500);
const MAX_TURNS_BY_GAME = {
  "tic-tac-toe": 20,
  "co-caro": 900,
  "ran-va-thang": 900,
  "co-ca-ngua": 2500
};

function makeSeededRng(seed) {
  let s = seed >>> 0;
  return function rng() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hasPrivateKey(obj) {
  if (!obj || typeof obj !== "object") return false;
  if (Array.isArray(obj)) return obj.some(hasPrivateKey);
  for (const k of Object.keys(obj)) {
    if (k.startsWith("_")) return true;
    if (hasPrivateKey(obj[k])) return true;
  }
  return false;
}

function actionsEqual(a, b) {
  if (!a || !b) return a === b;
  if (typeof a !== "object" || typeof b !== "object") return a === b;
  return Object.keys(b).every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));
}

function simulateSlug(slug, count) {
  const mod = registry.getGame(slug);
  if (!mod) {
    return { slug, missing: true };
  }

  const levels = ["easy", "medium", "hard"];
  const maxTurns = MAX_TURNS_BY_GAME[slug] || 800;
  const start = Date.now();
  let totalTurns = 0;
  let maxObservedTurns = 0;
  let draws = 0;
  const winsBySlot = new Array(mod.meta.maxPlayers).fill(0);
  const playerCount = Math.min(mod.meta.maxPlayers, slug === "ran-va-thang" || slug === "co-ca-ngua" ? 4 : mod.meta.minPlayers);

  for (let i = 0; i < count; i += 1) {
    const rng = makeSeededRng((i + 1) * 2654435761);
    const players = Array.from({ length: playerCount }, (_, idx) => ({
      id: `p${idx + 1}`,
      name: `Bot ${idx + 1}`,
      isBot: true,
      botLevel: levels[(i + idx) % levels.length]
    }));

    let state = mod.rules.createState(mod.meta.defaultConfig || {}, players);
    let turns = 0;

    while (!mod.rules.isGameOver(state)) {
      turns += 1;
      assert.ok(turns <= maxTurns, `${slug} game #${i} exceeded ${maxTurns} turns (infinite loop?)`);

      // Check JSON round-trip
      const roundTripped = JSON.parse(JSON.stringify(state));
      const beforeSnapshot = JSON.stringify(roundTripped);

      const currentId = getCurrentPlayerId(roundTripped, players);
      assert.ok(currentId, `${slug} game #${i} turn ${turns}: missing currentPlayerId`);

      const legal = mod.rules.getLegalActions(roundTripped, currentId);
      assert.ok(
        Array.isArray(legal) && legal.length > 0,
        `${slug} game #${i} turn ${turns}: no legal actions for ${currentId}`
      );

      // Verify sanitized view for active player & spectator on first turn
      if (turns === 1) {
        const pView = mod.rules.getPlayerView(roundTripped, currentId);
        const sView = mod.rules.getPlayerView(roundTripped, null);
        assert.equal(hasPrivateKey(pView), false, `${slug}: private _ key leaked in player view`);
        assert.equal(hasPrivateKey(sView), false, `${slug}: private _ key leaked in spectator view`);
        assert.equal(pView.viewerId, currentId, `${slug}: player view viewerId mismatch`);
        assert.equal(sView.viewerId, null, `${slug}: spectator view viewerId must be null`);
      }

      const botLevel = players.find((p) => p.id === currentId)?.botLevel || "medium";
      const chosen = mod.bot.chooseAction(roundTripped, currentId, botLevel, rng);
      assert.ok(
        legal.some((l) => actionsEqual(chosen, l)),
        `${slug} game #${i} turn ${turns}: bot returned illegal action ${JSON.stringify(chosen)}`
      );

      const nextState = mod.rules.applyAction(roundTripped, chosen, rng);
      assert.equal(
        JSON.stringify(roundTripped),
        beforeSnapshot,
        `${slug} game #${i} turn ${turns}: applyAction mutated input state`
      );
      state = nextState;
    }

    const result = mod.rules.getResult(state);
    assert.ok(result, `${slug} game #${i}: isGameOver true but getResult returned null`);
    if (result.isDraw) {
      draws += 1;
    } else if (result.winnerId) {
      const idx = players.findIndex((p) => p.id === result.winnerId);
      if (idx >= 0) winsBySlot[idx] += 1;
    }

    totalTurns += turns;
    if (turns > maxObservedTurns) maxObservedTurns = turns;
  }

  return {
    slug,
    games: count,
    wins: winsBySlot.slice(0, playerCount),
    draws,
    avgTurns: (totalTurns / count).toFixed(1),
    maxTurns: maxObservedTurns,
    durationMs: Date.now() - start
  };
}

function main() {
  console.log(`Running ${GAMES_PER_SLUG} bot games per game module...`);
  const results = [];
  let failures = 0;

  for (const slug of registry.SLUGS) {
    try {
      const res = simulateSlug(slug, GAMES_PER_SLUG);
      results.push(res);
      if (res.missing) {
        console.log(`SKIP  ${slug} (module not found yet)`);
        failures += 1;
      } else {
        console.log(
          `PASS  ${slug.padEnd(14)} games=${res.games} wins=[${res.wins.join(",")}] draws=${res.draws} avgTurns=${res.avgTurns} maxTurns=${res.maxTurns} time=${res.durationMs}ms`
        );
      }
    } catch (err) {
      failures += 1;
      console.error(`FAIL  ${slug}: ${err.message}`);
    }
  }

  if (failures > 0) {
    process.exitCode = 1;
  }
}

main();
