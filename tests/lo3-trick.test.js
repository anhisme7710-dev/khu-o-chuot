const test = require("node:test");
const assert = require("node:assert/strict");

const catTeMeta = require("../games/cat-te/meta.js");
const catTeRules = require("../games/cat-te/rules.js");
const catTeBot = require("../games/cat-te/bot.js");

const phomMeta = require("../games/phom-ta-la/meta.js");
const phomRules = require("../games/phom-ta-la/rules.js");
const phomBot = require("../games/phom-ta-la/bot.js");

function makeRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makePlayers(count, chips = 1000) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    chips,
    isBot: true,
    botLevel: ["easy", "medium", "hard"][i % 3]
  }));
}

function sumChipDeltas(deltas) {
  return Object.values(deltas).reduce((acc, v) => acc + v, 0);
}

// ---------- CÁT TÊ ----------

test("cat-te meta has Vietnamese rules and chip metadata", () => {
  assert.equal(catTeMeta.slug, "cat-te");
  assert.equal(catTeMeta.playable, true);
  assert.equal(catTeMeta.usesCustomChips, true);
  assert.equal(catTeMeta.minPlayers, 2);
  assert.equal(catTeMeta.maxPlayers, 6);
  assert.ok(catTeMeta.rules.length >= 6);
});

test("cat-te deals 6 cards each and enforces A > K > ... > 2 lead/đè/úp", () => {
  const players = makePlayers(4);
  let state = catTeRules.createState({ rng: makeRng(42), baseBet: 50 }, players);
  assert.equal(state.round, 1);
  for (const p of state.players) {
    assert.equal(p.hand.length, 6);
  }
  assert.ok(catTeRules.rankValue({ rank: "A", suit: "H" }) > catTeRules.rankValue({ rank: "K", suit: "H" }));
  assert.ok(catTeRules.rankValue({ rank: "2", suit: "S" }) === 0);

  // Leader cannot play face-down
  const leader = state.players[state.currentPlayerIndex];
  assert.throws(() => {
    catTeRules.applyAction(state, {
      type: "play",
      playerId: leader.id,
      cardId: leader.hand[0].id,
      faceDown: true
    });
  });

  // Leader plays face-up
  const leadCard = leader.hand[0];
  state = catTeRules.applyAction(state, {
    type: "play",
    playerId: leader.id,
    cardId: leadCard.id,
    faceDown: false
  });
  assert.equal(state.currentTrick.length, 1);

  // Follower discards face-down; opponent view must hide the card
  const follower = state.players[state.currentPlayerIndex];
  const foldCard = follower.hand[0];
  state = catTeRules.applyAction(state, {
    type: "play",
    playerId: follower.id,
    cardId: foldCard.id,
    faceDown: true
  });

  const oppView = catTeRules.getPlayerView(state, leader.id);
  const hiddenEntry = oppView.currentTrick.find((e) => e.playerId === follower.id);
  assert.equal(hiddenEntry.faceDown, true);
  assert.equal(hiddenEntry.card, null);
  assert.equal(oppView.revealedHands, null);

  // Owner can still see own face-down card
  const selfView = catTeRules.getPlayerView(state, follower.id);
  const selfEntry = selfView.currentTrick.find((e) => e.playerId === follower.id);
  assert.equal(selfEntry.card.id, foldCard.id);
});

test("cat-te full games: chết/tùng, tới, bot levels, hidden view, chip conservation", () => {
  let sawTung = false;
  let sawToi = false;

  for (let seed = 1; seed <= 25; seed += 1) {
    const count = 2 + (seed % 5); // 2..6 players
    const players = makePlayers(count, 1000);
    const beforeSum = players.reduce((s, p) => s + p.chips, 0);
    let state = catTeRules.createState({ rng: makeRng(seed * 97), baseBet: 50 }, players);

    let steps = 0;
    while (!catTeRules.isGameOver(state)) {
      steps += 1;
      assert.ok(steps < 100, "cat-te should finish cleanly");
      const cur = state.players[state.currentPlayerIndex];
      const view = catTeRules.getPlayerView(state, cur.id);
      assert.equal(view.deck, undefined);
      assert.equal(view.myHand.length, cur.hand.length);
      const action = catTeBot.chooseAction(view, cur.id, cur.botLevel, makeRng(seed + steps));
      assert.ok(action, "bot must return action");
      state = catTeRules.applyAction(state, action);
    }

    const res = catTeRules.getResult(state);
    assert.ok(res.winnerId);
    assert.equal(sumChipDeltas(res.chipDeltas), 0);
    const afterSum = state.players.reduce((s, p) => s + p.chips, 0);
    assert.equal(afterSum, beforeSum);
    if (res.winType === "tung") sawTung = true;
    if (res.winType === "toi") sawToi = true;
  }
  assert.ok(sawToi, "expected at least one tới finish in 25 seeds");
  assert.ok(sawTung || sawToi);
});

// ---------- PHỎM TÁ LẢ ----------

test("phom-ta-la meta has Vietnamese rules and chip metadata", () => {
  assert.equal(phomMeta.slug, "phom-ta-la");
  assert.equal(phomMeta.playable, true);
  assert.equal(phomMeta.usesCustomChips, true);
  assert.equal(phomMeta.minPlayers, 2);
  assert.equal(phomMeta.maxPlayers, 4);
  assert.ok(phomMeta.rules.length >= 6);
});

test("phom-ta-la validates phỏms, runs (A=1..K=13), and rejects Q-K-A", () => {
  assert.equal(
    phomRules.isValidPhom([
      { id: "7S", rank: "7", suit: "S" },
      { id: "7C", rank: "7", suit: "C" },
      { id: "7H", rank: "7", suit: "H" }
    ]),
    true
  );
  assert.equal(
    phomRules.isValidPhom([
      { id: "AS", rank: "A", suit: "S" },
      { id: "2S", rank: "2", suit: "S" },
      { id: "3S", rank: "3", suit: "S" }
    ]),
    true
  );
  assert.equal(
    phomRules.isValidPhom([
      { id: "QS", rank: "Q", suit: "S" },
      { id: "KS", rank: "K", suit: "S" },
      { id: "AS", rank: "A", suit: "S" }
    ]),
    false
  );
  assert.equal(
    phomRules.computeDeadwood([
      { id: "AS", rank: "A", suit: "S" },
      { id: "10H", rank: "10", suit: "H" },
      { id: "JD", rank: "J", suit: "D" },
      { id: "QC", rank: "Q", suit: "C" },
      { id: "KS", rank: "K", suit: "S" }
    ]),
    1 + 10 + 11 + 12 + 13
  );
});

test("phom-ta-la eat, meld, layoff (gửi bài), and hidden view work cleanly", () => {
  let state = {
    game: "phom-ta-la",
    config: { baseBet: 50, turnSeconds: 25, allowUKhan: true, enableDen3Cay: true },
    players: [
      {
        id: "p1",
        name: "P1",
        seatIndex: 0,
        chips: 1000,
        isBot: false,
        botLevel: "medium",
        hand: [
          { id: "5H", rank: "5", suit: "H" },
          { id: "5D", rank: "5", suit: "D" },
          { id: "9C", rank: "9", suit: "C" },
          { id: "KS", rank: "K", suit: "S" }
        ],
        discards: [],
        melds: [],
        eatenCardIds: [],
        fedBy: {},
        discardCount: 3,
        deadwoodPoints: 0,
        chay: false
      },
      {
        id: "p2",
        name: "P2",
        seatIndex: 1,
        chips: 1000,
        isBot: false,
        botLevel: "medium",
        hand: [{ id: "2C", rank: "2", suit: "C" }],
        discards: [{ id: "5S", rank: "5", suit: "S" }],
        melds: [
          [
            { id: "6C", rank: "6", suit: "C" },
            { id: "7C", rank: "7", suit: "C" },
            { id: "8C", rank: "8", suit: "C" }
          ]
        ],
        eatenCardIds: [],
        fedBy: {},
        discardCount: 3,
        deadwoodPoints: 0,
        chay: false
      }
    ],
    deck: [{ id: "3D", rank: "3", suit: "D" }],
    currentPlayerIndex: 0,
    phase: "draw",
    lastDiscard: { playerId: "p2", card: { id: "5S", rank: "5", suit: "S" } },
    turnCount: 0,
    status: "playing",
    result: null,
    lastEvent: null
  };

  // Hidden view hides deck & opponent hand
  const p1View = phomRules.getPlayerView(state, "p1");
  assert.equal(p1View.deck, undefined);
  assert.equal(p1View.deckCount, 1);
  assert.equal(p1View.revealedHands, null);

  // Eat 5S to form triple 5
  state = phomRules.applyAction(state, { type: "eat", playerId: "p1" });
  assert.equal(state.phase, "meld");
  assert.equal(state.players[0].fedBy.p2, 1);

  // Meld triple 5 -> enters layoff because 9C can lay off onto P2's 6C-7C-8C
  state = phomRules.applyAction(state, {
    type: "meld",
    playerId: "p1",
    phoms: [["5S", "5D", "5H"]]
  });
  assert.equal(state.phase, "layoff");

  // Layoff 9C onto P2's phỏm 0
  state = phomRules.applyAction(state, {
    type: "layoff",
    playerId: "p1",
    cardId: "9C",
    targetPlayerId: "p2",
    phomIndex: 0
  });
  assert.equal(state.players[1].melds[0].length, 4);
  assert.equal(state.phase, "discard");

  // Discard KS -> 0 cards left -> Ù!
  state = phomRules.applyAction(state, { type: "discard", playerId: "p1", cardId: "KS" });
  assert.equal(phomRules.isGameOver(state), true);
  assert.equal(state.result.winType, "u");
  assert.equal(state.result.winnerId, "p1");
  assert.equal(sumChipDeltas(state.result.chipDeltas), 0);
});

test("phom-ta-la đền 3 cây charges feeder for entire table", () => {
  const state = {
    game: "phom-ta-la",
    config: { baseBet: 50, turnSeconds: 25, allowUKhan: true, enableDen3Cay: true },
    players: [
      {
        id: "p1",
        name: "Winner",
        seatIndex: 0,
        chips: 1000,
        hand: [
          { id: "3S", rank: "3", suit: "S" },
          { id: "3C", rank: "3", suit: "C" },
          { id: "3D", rank: "3", suit: "D" }
        ],
        discards: [],
        melds: [],
        eatenCardIds: [],
        fedBy: { p2: 3 },
        discardCount: 3,
        deadwoodPoints: 0,
        chay: false
      },
      {
        id: "p2",
        name: "Feeder",
        seatIndex: 1,
        chips: 1000,
        hand: [{ id: "KH", rank: "K", suit: "H" }],
        discards: [],
        melds: [],
        eatenCardIds: [],
        fedBy: {},
        discardCount: 3,
        deadwoodPoints: 0,
        chay: false
      },
      {
        id: "p3",
        name: "Safe",
        seatIndex: 2,
        chips: 1000,
        hand: [{ id: "QH", rank: "Q", suit: "H" }],
        discards: [],
        melds: [],
        eatenCardIds: [],
        fedBy: {},
        discardCount: 3,
        deadwoodPoints: 0,
        chay: false
      }
    ],
    deck: [{ id: "3H", rank: "3", suit: "H" }],
    currentPlayerIndex: 0,
    phase: "draw",
    lastDiscard: null,
    turnCount: 0,
    status: "playing",
    result: null,
    lastEvent: null
  };

  const next = phomRules.applyAction(state, { type: "draw", playerId: "p1" });
  assert.equal(phomRules.isGameOver(next), true);
  assert.equal(next.result.winType, "u");
  assert.equal(next.result.denPlayerId, "p2");
  assert.equal(next.result.chipDeltas.p3, 0);
  assert.ok(next.result.chipDeltas.p2 < 0);
  assert.equal(next.result.chipDeltas.p1, -next.result.chipDeltas.p2);
  assert.equal(sumChipDeltas(next.result.chipDeltas), 0);
});

test("phom-ta-la full bot games preserve zero-sum chips and never deadlock", () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const count = 2 + (seed % 3); // 2..4 players
    const players = makePlayers(count, 1000);
    const beforeSum = players.reduce((s, p) => s + p.chips, 0);
    let state = phomRules.createState({ rng: makeRng(seed * 131), baseBet: 50 }, players);

    let steps = 0;
    while (!phomRules.isGameOver(state)) {
      steps += 1;
      assert.ok(steps < 200, "phom game should finish cleanly");
      const cur = state.players[state.currentPlayerIndex];
      const view = phomRules.getPlayerView(state, cur.id);
      assert.equal(view.deck, undefined);
      assert.equal(view.myHand.length, cur.hand.length);
      const action = phomBot.chooseAction(view, cur.id, cur.botLevel, makeRng(seed + steps));
      assert.ok(action, "bot must return legal action");
      state = phomRules.applyAction(state, action);
    }

    const res = phomRules.getResult(state);
    assert.ok(res.winnerId);
    assert.equal(sumChipDeltas(res.chipDeltas), 0);
    const afterSum = state.players.reduce((s, p) => s + p.chips, 0);
    assert.equal(afterSum, beforeSum);
  }
});
