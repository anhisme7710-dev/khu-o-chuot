const test = require("node:test");
const assert = require("node:assert/strict");

const xiDachRules = require("../games/xi-dach/rules.js");
const xiDachBot = require("../games/xi-dach/bot.js");
const xiDachMeta = require("../games/xi-dach/meta.js");

const baCaoRules = require("../games/ba-cao/rules.js");
const baCaoBot = require("../games/ba-cao/bot.js");
const baCaoMeta = require("../games/ba-cao/meta.js");

function makePlayers(count = 4, chips = 1000) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    chips,
    isBot: i > 0,
    botLevel: "medium"
  }));
}

function deterministicRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function card(rank, suit = "S") {
  return { id: `${rank}${suit}`, rank, suit };
}

// =========================================================================
// XÌ DÁCH
// =========================================================================

test("xi-dach meta contract", () => {
  assert.equal(xiDachMeta.slug, "xi-dach");
  assert.equal(xiDachMeta.usesCustomChips, true);
  assert.equal(xiDachMeta.supportsPassAndPlay, false);
  assert.equal(xiDachMeta.playable, true);
  assert.equal(xiDachMeta.minPlayers, 2);
  assert.equal(xiDachMeta.maxPlayers, 8);
});

test("xi-dach Ace calculation (1/10/11 optimal <= 21)", () => {
  assert.equal(xiDachRules.calculateOptimalScore([card("A"), card("9")]), 20);
  assert.equal(xiDachRules.calculateOptimalScore([card("A"), card("10")]), 21);
  assert.equal(xiDachRules.calculateOptimalScore([card("A"), card("5"), card("9")]), 15);
  assert.equal(xiDachRules.calculateOptimalScore([card("A"), card("A"), card("9")]), 21);
  assert.equal(xiDachRules.calculateOptimalScore([card("A"), card("A"), card("10")]), 21);
  assert.equal(xiDachRules.calculateOptimalScore([card("A"), card("A"), card("A"), card("8")]), 21);
  assert.equal(xiDachRules.calculateOptimalScore([card("K"), card("Q"), card("5")]), 25);
});

test("xi-dach special hands: Xì bàn, Xì dách, Ngũ linh, Non, Quắc", () => {
  const xiBan = xiDachRules.evaluateHand([card("A", "H"), card("A", "S")]);
  assert.equal(xiBan.type, "xi_ban");
  assert.equal(xiBan.multiplier, 2);

  const xiDach = xiDachRules.evaluateHand([card("A", "D"), card("K", "C")]);
  assert.equal(xiDach.type, "xi_dach");
  assert.equal(xiDach.multiplier, 2);

  const nguLinh18 = xiDachRules.evaluateHand([
    card("2"),
    card("3"),
    card("4"),
    card("4", "H"),
    card("5")
  ]);
  assert.equal(nguLinh18.type, "ngu_linh");
  assert.equal(nguLinh18.score, 18);
  assert.equal(nguLinh18.multiplier, 2);

  const nguLinh16 = xiDachRules.evaluateHand([
    card("2"),
    card("2", "H"),
    card("3"),
    card("4"),
    card("5")
  ]);
  assert.equal(nguLinh16.type, "ngu_linh");
  assert.equal(nguLinh16.score, 16);

  const non = xiDachRules.evaluateHand([card("7"), card("8")]);
  assert.equal(non.type, "non");

  const quac = xiDachRules.evaluateHand([card("10"), card("8"), card("7")]);
  assert.equal(quac.type, "quac");

  // Hierarchy comparisons
  assert.equal(xiDachRules.compareHands(xiBan, xiDach).outcome, "dealer");
  assert.equal(xiDachRules.compareHands(xiDach, nguLinh18).outcome, "dealer");
  assert.equal(xiDachRules.compareHands(nguLinh18, xiDachRules.evaluateHand([card("K"), card("J"), card("A")])).outcome, "dealer");
  // Ngũ linh vs Ngũ linh: lower score wins
  assert.equal(xiDachRules.compareHands(nguLinh16, nguLinh18).outcome, "dealer");
  assert.equal(xiDachRules.compareHands(quac, quac).outcome, "push");
});

test("xi-dach full round simulation, dealer check, zero-sum chips, and strict hidden view", () => {
  const players = makePlayers(4, 500);
  const initialTotal = players.reduce((s, p) => s + p.chips, 0);

  let state = xiDachRules.createState(
    { dealerMode: "rotate", baseBet: 50, roundNumber: 2, rng: deterministicRng(123) },
    players
  );
  // Rotate mode round 2 -> dealerIndex 1 (p2)
  assert.equal(state.dealerIndex, 1);

  if (!xiDachRules.isGameOver(state)) {
    const viewP1 = xiDachRules.getPlayerView(state, "p1");
    assert.equal(viewP1.myHand.length, 2);
    assert.equal(viewP1.revealedHands.p2, undefined);
    assert.equal(viewP1.revealedHands.p3, undefined);
    assert.equal("deck" in viewP1, false);
  }

  let guard = 0;
  while (!xiDachRules.isGameOver(state) && guard < 100) {
    const pid = state.players[state.currentPlayerIndex].id;
    const view = xiDachRules.getPlayerView(state, pid);
    const legal = xiDachRules.getLegalActions(state, pid);
    assert.ok(legal.length > 0, `no legal actions for ${pid}`);

    // Non player (<16) cannot stand
    if (state.phase === "players") {
      const ev = xiDachRules.evaluateHand(view.myHand);
      if (ev.score < 16) {
        assert.equal(legal.some((a) => a.type === "stand"), false);
      }
    }

    const action = xiDachBot.chooseAction(view, pid, "medium", deterministicRng(guard + 7));
    assert.ok(action, `bot returned null for ${pid}`);
    state = xiDachRules.applyAction(state, action);
    guard += 1;
  }

  assert.equal(xiDachRules.isGameOver(state), true);
  const result = xiDachRules.getResult(state);
  const deltaSum = Object.values(result.chipDeltas).reduce((s, d) => s + d, 0);
  assert.equal(deltaSum, 0);

  const finalTotal = state.players.reduce((s, p) => s + p.chips, 0);
  assert.equal(finalTotal, initialTotal);
  for (const p of state.players) {
    assert.ok(p.chips >= 0);
  }

  const endView = xiDachRules.getPlayerView(state, "p1");
  assert.equal(Object.keys(endView.revealedHands).length, 4);
});

test("xi-dach dealer can check individual standing player", () => {
  const players = makePlayers(3, 500);
  let state = xiDachRules.createState(
    { dealerMode: "fixed", baseBet: 50, roundNumber: 1, rng: deterministicRng(9) },
    players
  );
  // Ensure deterministic dealer phase with checkable hands
  state.status = "playing";
  state.result = null;
  state.phase = "dealer";
  state.currentPlayerIndex = 0;
  state.dealerIndex = 0;
  state.players[0].hand = [card("9", "H"), card("8", "S")]; // 17
  state.players[1].hand = [card("10", "C"), card("6", "D")]; // 16
  state.players[1].status = "standing";
  state.players[2].hand = [card("J", "H"), card("9", "C")]; // 19
  state.players[2].status = "standing";
  state.revealedPlayerIds = {};
  state.checkedResults = {};

  const legal = xiDachRules.getLegalActions(state, "p1");
  assert.ok(legal.some((a) => a.type === "check" && a.targetId === "p2"));

  state = xiDachRules.applyAction(state, { type: "check", playerId: "p1", targetId: "p2" });
  const view = xiDachRules.getPlayerView(state, "p1");
  assert.ok(view.revealedHands.p2, "p2 should be revealed after dealer check");
  assert.equal(view.revealedHands.p3, undefined, "p3 should still be hidden");
  assert.equal(view.checkedResults.p2.outcome, "dealer");

  state = xiDachRules.applyAction(state, { type: "check", playerId: "p1", targetId: "p3" });
  assert.equal(xiDachRules.isGameOver(state), true);
  assert.equal(state.result.chipDeltas.p2, -50);
  assert.equal(state.result.chipDeltas.p3, 50);
  assert.equal(state.result.chipDeltas.p1, 0);
});

// =========================================================================
// BA CÀO
// =========================================================================

test("ba-cao meta contract", () => {
  assert.equal(baCaoMeta.slug, "ba-cao");
  assert.equal(baCaoMeta.usesCustomChips, true);
  assert.equal(baCaoMeta.playable, true);
  assert.equal(baCaoMeta.minPlayers, 2);
  assert.equal(baCaoMeta.maxPlayers, 8);
});

test("ba-cao mod 10, Sáp, Ba tây, and rank/suit tiebreak", () => {
  const sap3 = baCaoRules.evaluateHand([card("3", "S"), card("3", "C"), card("3", "H")]);
  assert.equal(sap3.type, "sap");
  assert.equal(sap3.multiplier, 3);

  const sapA = baCaoRules.evaluateHand([card("A", "S"), card("A", "C"), card("A", "D")]);
  assert.equal(sapA.type, "sap");
  assert.ok(baCaoRules.compareHands(sapA, sap3) > 0);

  const baTay = baCaoRules.evaluateHand([card("J", "S"), card("Q", "D"), card("K", "C")]);
  assert.equal(baTay.type, "ba_tay");
  assert.equal(baTay.multiplier, 2);

  const nineH = baCaoRules.evaluateHand([card("4", "S"), card("5", "C"), card("K", "H")]);
  const nineD = baCaoRules.evaluateHand([card("4", "C"), card("5", "S"), card("K", "D")]);
  assert.equal(nineH.type, "normal");
  assert.equal(nineH.score, 9);
  assert.equal(nineD.score, 9);

  const bu = baCaoRules.evaluateHand([card("10", "S"), card("J", "C"), card("Q", "H")]);
  assert.equal(bu.type, "normal");
  assert.equal(bu.score, 0);

  // A = 1
  const threeA = baCaoRules.evaluateHand([card("A", "S"), card("2", "C"), card("10", "H")]);
  assert.equal(threeA.score, 3);

  // Hierarchy: Sáp > Ba tây > 9 > 0
  assert.ok(baCaoRules.compareHands(sap3, baTay) > 0);
  assert.ok(baCaoRules.compareHands(baTay, nineH) > 0);
  assert.ok(baCaoRules.compareHands(nineH, bu) > 0);
  // Suit tiebreak: H > D > C > S
  assert.ok(baCaoRules.compareHands(nineH, nineD) > 0);
});

test("ba-cao interactive nặn bài reveal, strict hidden view, zero-sum dealer mode", () => {
  const players = makePlayers(4, 500);
  const initialTotal = players.reduce((s, p) => s + p.chips, 0);

  let state = baCaoRules.createState(
    { mode: "dealer", baseBet: 50, roundNumber: 1, rng: deterministicRng(77) },
    players
  );

  // Strict privacy before showdown
  const v1 = baCaoRules.getPlayerView(state, "p1");
  assert.equal(v1.myHand.length, 3);
  assert.equal(v1.revealedHands.p2, undefined);
  assert.equal(v1.revealedHands.p3, undefined);

  // Interactive nặn bài one card at a time
  state = baCaoRules.applyAction(state, { type: "reveal", playerId: "p1", cardIndex: 0 });
  state = baCaoRules.applyAction(state, { type: "reveal", playerId: "p1", cardIndex: 1 });
  const v1Mid = baCaoRules.getPlayerView(state, "p1");
  assert.deepEqual(v1Mid.myRevealed, [true, true, false]);
  assert.equal(v1Mid.revealedHands.p2, undefined);

  // Complete round with bots + showdown
  let guard = 0;
  while (!baCaoRules.isGameOver(state) && guard < 40) {
    for (const p of state.players) {
      if (baCaoRules.isGameOver(state)) break;
      const view = baCaoRules.getPlayerView(state, p.id);
      if (view.myShownDown) continue;
      const action = baCaoBot.chooseAction(view, p.id, "easy", deterministicRng(guard + 3));
      state = baCaoRules.applyAction(state, action);
    }
    guard += 1;
  }

  assert.equal(baCaoRules.isGameOver(state), true);
  const res = baCaoRules.getResult(state);
  const deltaSum = Object.values(res.chipDeltas).reduce((s, d) => s + d, 0);
  assert.equal(deltaSum, 0);

  const finalTotal = state.players.reduce((s, p) => s + p.chips, 0);
  assert.equal(finalTotal, initialTotal);
  assert.equal(Object.keys(baCaoRules.getPlayerView(state, "p1").revealedHands).length, 4);
});

test("ba-cao chicken mode (chơi gà) pot settlement is zero-sum", () => {
  const players = makePlayers(3, 400);
  const initialTotal = players.reduce((s, p) => s + p.chips, 0);

  let state = baCaoRules.createState(
    { mode: "chicken", baseBet: 50, roundNumber: 1, rng: deterministicRng(99) },
    players
  );
  state.players[0].hand = [card("9", "H"), card("9", "D"), card("9", "C")]; // Sáp 9 (3x)
  state.players[1].hand = [card("2", "S"), card("3", "S"), card("4", "S")]; // 9 nút
  state.players[2].hand = [card("10", "S"), card("J", "S"), card("Q", "S")]; // 0 nút

  for (const p of state.players) {
    state = baCaoRules.applyAction(state, { type: "showdown", playerId: p.id });
  }

  assert.equal(baCaoRules.isGameOver(state), true);
  const res = baCaoRules.getResult(state);
  assert.equal(res.winnerId, "p1");
  assert.equal(res.chipDeltas.p1, 300); // 2 * (50 * 3)
  assert.equal(res.chipDeltas.p2, -150);
  assert.equal(res.chipDeltas.p3, -150);
  assert.equal(state.players.reduce((s, p) => s + p.chips, 0), initialTotal);
});
