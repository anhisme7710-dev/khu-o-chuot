const assert = require("node:assert/strict");
const registry = require("../engine/registry");
const CardChips = require("../games/_shared/cards/chips.js");
const { getCurrentPlayerId } = require("../engine/room-manager");

const NEW_SLUGS = [
  "co-vua",
  "co-dam",
  "o-an-quan",
  "co-lat",
  "xi-dach",
  "ba-cao",
  "cat-te",
  "phom-ta-la"
];

const GAMES_PER_SLUG = Number(process.env.SMOKE_GAMES || 30);
const MAX_ACTIONS_BY_GAME = {
  "co-vua": 240,
  "co-dam": 300,
  "o-an-quan": 300,
  "co-lat": 100,
  "xi-dach": 80,
  "ba-cao": 60,
  "cat-te": 80,
  "phom-ta-la": 200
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

function actionsEqual(a, b) {
  if (!a || !b) return a === b;
  if (typeof a !== "object" || typeof b !== "object") return a === b;
  return Object.keys(b).every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));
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

function checkNoOpponentCards(state, view, playerId, slug) {
  if (!state || !state.hands || typeof state.hands !== "object") return;
  const serialized = JSON.stringify(view);
  for (const [otherId, hand] of Object.entries(state.hands)) {
    if (otherId === playerId || !Array.isArray(hand)) continue;
    // Skip players whose hands are explicitly revealed (e.g. Xì dách after check).
    if (state.revealedPlayers && state.revealedPlayers[otherId]) continue;
    if (Array.isArray(state.revealed) && state.revealed.includes(otherId)) continue;
    for (const card of hand) {
      if (!card || !card.id) continue;
      // Only flag exact `"id":"..."` occurrence inside view.hands/revealedHands when game not over.
      const handsBlock = JSON.stringify({
        hands: view.hands || null,
        revealedHands: view.revealedHands || null,
        opponents: view.opponents || null
      });
      if (handsBlock.includes(`"${card.id}"`)) {
        throw new Error(`${slug}: leaked opponent card ${card.id} (of ${otherId}) to ${playerId}`);
      }
    }
  }
  void serialized;
}

function smokeSlug(slug, count) {
  const mod = registry.getGame(slug);
  if (!mod) return { slug, missing: true };

  const levels = ["easy", "medium", "hard"];
  const maxActions = MAX_ACTIONS_BY_GAME[slug] || 200;
  const isCard = Boolean(mod.meta && mod.meta.usesCustomChips);
  const start = Date.now();
  let totalActions = 0;
  let draws = 0;
  let wins = 0;
  let truncated = 0;

  for (let i = 0; i < count; i += 1) {
    const rng = makeSeededRng((i + 1) * 1664525 + 1013904223);
    const maxP = mod.meta.maxPlayers || 2;
    const minP = mod.meta.minPlayers || 2;
    const playerCount = isCard ? Math.min(maxP, Math.max(minP, 2 + (i % Math.max(1, maxP - 1)))) : minP;
    const clampedCount = Math.min(playerCount, isCard && slug === "xi-dach" ? 4 : isCard && slug === "ba-cao" ? 4 : 4);

    const players = Array.from({ length: clampedCount }, (_, idx) => ({
      id: `p${idx + 1}`,
      name: `Bot ${idx + 1}`,
      isBot: true,
      botLevel: levels[(i + idx) % levels.length],
      chips: 1000
    }));

    const balancesBefore = Object.fromEntries(players.map((p) => [p.id, p.chips]));
    const sumBefore = players.reduce((s, p) => s + p.chips, 0);
    const cfg = Object.assign({}, mod.meta.defaultConfig || {}, { roundNumber: i + 1 });

    let state = mod.rules.createState(cfg, players);
    let actions = 0;

    while (!mod.rules.isGameOver(state)) {
      actions += 1;
      if (actions > maxActions) {
        truncated += 1;
        break;
      }

      const rt = JSON.parse(JSON.stringify(state));
      const activeId = getCurrentPlayerId(rt, players);
      assert.ok(activeId, `${slug} game #${i} action ${actions}: missing currentPlayerId`);

      const legal = mod.rules.getLegalActions(rt, activeId);
      assert.ok(
        Array.isArray(legal) && legal.length > 0,
        `${slug} game #${i} action ${actions}: no legal actions for ${activeId}`
      );

      const view = mod.rules.getPlayerView(rt, activeId);
      assert.equal(hasPrivateKey(view), false, `${slug}: private _ key leaked`);
      if (isCard && actions === 1) {
        checkNoOpponentCards(rt, view, activeId, slug);
        const specView = mod.rules.getPlayerView(rt, null);
        assert.equal(hasPrivateKey(specView), false, `${slug}: private _ key leaked to spectator`);
      }

      const botLevel = players.find((p) => p.id === activeId)?.botLevel || "easy";
      const inputForBot = isCard ? view : rt;
      const chosen = mod.bot.chooseAction(inputForBot, activeId, "easy", rng);
      assert.ok(
        chosen && legal.some((l) => actionsEqual(chosen, l)),
        `${slug} game #${i} action ${actions}: bot (${botLevel}) returned illegal action ${JSON.stringify(chosen)}`
      );

      state = mod.rules.applyAction(rt, chosen, rng);
    }

    totalActions += actions;
    if (mod.rules.isGameOver(state)) {
      const result = mod.rules.getResult(state);
      assert.ok(result, `${slug} game #${i}: game over but getResult() is null`);
      if (result.isDraw) draws += 1;
      else wins += 1;

      if (isCard && result.chipDeltas) {
        const settled = CardChips.settleZeroSum(balancesBefore, result.chipDeltas);
        const sumAfter = Object.values(settled.balances).reduce((s, v) => s + v, 0);
        assert.equal(sumAfter, sumBefore, `${slug} game #${i}: chip conservation violated (${sumBefore} -> ${sumAfter})`);
        for (const [pid, bal] of Object.entries(settled.balances)) {
          assert.ok(bal >= 0, `${slug} game #${i}: negative balance for ${pid}: ${bal}`);
        }
      }
    }
  }

  return {
    slug,
    games: count,
    wins,
    draws,
    truncated,
    avgActions: (totalActions / count).toFixed(1),
    durationMs: Date.now() - start
  };
}

function main() {
  console.log(`Running Lô 2+3 smoke sim: ${GAMES_PER_SLUG} games x ${NEW_SLUGS.length} games...`);
  let failures = 0;

  for (const slug of NEW_SLUGS) {
    try {
      const res = smokeSlug(slug, GAMES_PER_SLUG);
      if (res.missing) {
        console.log(`SKIP  ${slug.padEnd(12)} (module not found)`);
        failures += 1;
      } else {
        console.log(
          `PASS  ${slug.padEnd(12)} games=${res.games} wins=${res.wins} draws=${res.draws} trunc=${res.truncated} avgActs=${res.avgActions} time=${res.durationMs}ms`
        );
      }
    } catch (err) {
      failures += 1;
      console.error(`FAIL  ${slug}: ${err.message}`);
    }
  }

  if (failures > 0) process.exitCode = 1;
}

main();
