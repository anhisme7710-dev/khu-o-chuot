"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const meta = require("../games/tien-len/meta.js");
const rules = require("../games/tien-len/rules.js");
const bot = require("../games/tien-len/bot.js");

function c(id) {
  const suit = id.slice(-1);
  const rank = id.slice(0, -1);
  return { id, rank, suit };
}

function makeCards(ids) {
  return ids.map(c);
}

function makePlayers(count = 4, chips = 1000) {
  const names = ["An", "Bình", "Chi", "Dũng"];
  return Array.from({ length: count }, (_, i) => ({
    id: "p" + (i + 1),
    name: names[i],
    chips,
    isBot: true,
    botLevel: "medium"
  }));
}

describe("tien-len", () => {
  it("has valid meta with usesCustomChips and chip ảo notice", () => {
    assert.equal(meta.slug, "tien-len");
    assert.equal(meta.playable, true);
    assert.equal(meta.usesCustomChips, true);
    assert.equal(meta.minPlayers, 2);
    assert.equal(meta.maxPlayers, 4);
    assert.ok(meta.rules.some((r) => r.includes("Chip ảo")));
  });

  it("validates combos accurately (rejects straight with 2, validates đôi thông)", () => {
    assert.equal(rules.classifyCombo(makeCards(["3S"])).type, "single");
    assert.equal(rules.classifyCombo(makeCards(["3S", "3H"])).type, "pair");
    assert.equal(rules.classifyCombo(makeCards(["3S", "3C", "3D"])).type, "triple");
    assert.equal(rules.classifyCombo(makeCards(["3S", "3C", "3D", "3H"])).type, "quad");

    const straight = rules.classifyCombo(makeCards(["5S", "6C", "7D", "8H", "9S"]));
    assert.equal(straight.type, "straight");
    assert.equal(straight.length, 5);

    // Reject straight containing 2
    assert.equal(rules.classifyCombo(makeCards(["KS", "AC", "2D"])), null);
    assert.equal(rules.classifyCombo(makeCards(["2S", "3C", "4D"])), null);

    // Valid 3 đôi thông
    const dseq3 = rules.classifyCombo(makeCards(["4S", "4C", "5D", "5H", "6S", "6C"]));
    assert.equal(dseq3.type, "double_seq");
    assert.equal(dseq3.pairCount, 3);

    // Invalid đôi thông with 2
    assert.equal(rules.classifyCombo(makeCards(["KS", "KC", "AD", "AH", "2S", "2C"])), null);
    // Invalid non-consecutive pairs
    assert.equal(rules.classifyCombo(makeCards(["4S", "4C", "6D", "6H", "7S", "7C"])), null);
  });

  it("enforces beating hierarchy and chặt heo / chặt chồng rules", () => {
    // Same type beats by power (suit tiebreak)
    assert.equal(rules.canBeat(makeCards(["3C"]), makeCards(["3S"])), true);
    assert.equal(rules.canBeat(makeCards(["3S"]), makeCards(["3C"])), false);
    assert.equal(rules.canBeat(makeCards(["2S"]), makeCards(["AH"])), true);

    const twoH = makeCards(["2H"]);
    const pairTwo = makeCards(["2S", "2H"]);
    const dseq3 = makeCards(["4S", "4C", "5D", "5H", "6S", "6C"]);
    const dseq3High = makeCards(["5S", "5C", "6D", "6H", "7S", "7C"]);
    const quad8 = makeCards(["8S", "8C", "8D", "8H"]);
    const quad9 = makeCards(["9S", "9C", "9D", "9H"]);
    const dseq4 = makeCards(["7S", "7C", "8D", "8H", "9S", "9C", "10D", "10H"]);

    // 3 đôi thông chops single 2 and smaller 3 đôi thông, NOT pair of 2s
    assert.equal(rules.canBeat(dseq3, twoH), true);
    assert.equal(rules.canBeat(dseq3High, dseq3), true);
    assert.equal(rules.canBeat(dseq3, pairTwo), false);

    // Tứ quý chops single 2, pair of 2s, 3 đôi thông, smaller quad
    assert.equal(rules.canBeat(quad8, twoH), true);
    assert.equal(rules.canBeat(quad8, pairTwo), true);
    assert.equal(rules.canBeat(quad8, dseq3), true);
    assert.equal(rules.canBeat(quad9, quad8), true);

    // 4 đôi thông chops pair of 2s, quad, 3 đôi thông
    assert.equal(rules.canBeat(dseq4, pairTwo), true);
    assert.equal(rules.canBeat(dseq4, quad9), true);
    assert.equal(rules.canBeat(dseq4, dseq3High), true);
  });

  it("tracks chặt chồng penalty transfer and settles zero-sum", () => {
    let s = rules.createState({ baseBet: 50, allowInstantWin: false, isFirstRound: false }, makePlayers(3, 1000));
    s.mustPlayCardId = null;
    s.currentPlayerIndex = 0;
    s.lastPlay = null;
    s.passedPlayerIds = [];
    // p1 plays 2H, p2 chops with 3 đôi thông, p3 chops with tứ quý, then all pass
    s.players[0].hand = makeCards(["2H", "9S", "10S"]);
    s.players[1].hand = makeCards(["4S", "4C", "5D", "5H", "6S", "6C", "JS"]);
    s.players[2].hand = makeCards(["8S", "8C", "8D", "8H", "QS"]);

    s = rules.applyAction(s, { type: "play", playerId: "p1", cards: makeCards(["2H"]) });
    s = rules.applyAction(s, { type: "play", playerId: "p2", cards: makeCards(["4S", "4C", "5D", "5H", "6S", "6C"]) });
    assert.ok(s.currentChop);
    assert.equal(s.currentChop.victimId, "p1");
    assert.equal(s.currentChop.chopperId, "p2");
    assert.equal(s.currentChop.totalPenalty, 100); // red 2 = 2 * 50

    // Chặt chồng! p2 now pays p3 for 2H (100) + 3 đôi thông (150) = 250
    s = rules.applyAction(s, { type: "play", playerId: "p3", cards: makeCards(["8S", "8C", "8D", "8H"]) });
    assert.equal(s.currentChop.victimId, "p2");
    assert.equal(s.currentChop.chopperId, "p3");
    assert.equal(s.currentChop.totalPenalty, 250);

    // p1 passes, p2 passes -> trick resets, chopEvent flushed
    s = rules.applyAction(s, { type: "pass", playerId: "p1" });
    s = rules.applyAction(s, { type: "pass", playerId: "p2" });
    assert.equal(s.chopEvents.length, 1);
    assert.equal(s.chopEvents[0].from, "p2");
    assert.equal(s.chopEvents[0].to, "p3");
    assert.equal(s.chopEvents[0].amount, 250);
  });

  it("enforces cóng vòng (passing locks player out until trick resets)", () => {
    let s = rules.createState({ allowInstantWin: false, isFirstRound: false }, makePlayers(3, 1000));
    s.mustPlayCardId = null;
    s.currentPlayerIndex = 0;
    s.players[0].hand = makeCards(["5S", "KS"]);
    s.players[1].hand = makeCards(["6S", "AS"]);
    s.players[2].hand = makeCards(["7S", "QD"]);

    s = rules.applyAction(s, { type: "play", playerId: "p1", cards: makeCards(["5S"]) });
    s = rules.applyAction(s, { type: "pass", playerId: "p2" });
    assert.ok(s.passedPlayerIds.includes("p2"));

    // p3 beats 5S with 7S -> turn skips p2 (locked out!) and goes straight to p1
    s = rules.applyAction(s, { type: "play", playerId: "p3", cards: makeCards(["7S"]) });
    assert.equal(s.players[s.currentPlayerIndex].id, "p1");
  });

  it("detects all Tới trắng instant win conditions", () => {
    // Sảnh rồng 3..A
    assert.equal(
      rules.checkInstantWin(makeCards(["3S", "4C", "5D", "6H", "7S", "8C", "9D", "10H", "JS", "QC", "KD", "AH", "KH"]), false).type,
      "dragon_straight"
    );
    // Tứ quý 2
    assert.equal(
      rules.checkInstantWin(makeCards(["2S", "2C", "2D", "2H", "3S", "4S", "5S", "7S", "8S", "9S", "JS", "QS", "KS"]), false).type,
      "four_twos"
    );
    // Tứ quý 3 only on first round
    const q3 = makeCards(["3S", "3C", "3D", "3H", "5S", "6S", "7S", "9S", "10S", "JS", "KS", "AS", "2S"]);
    assert.equal(rules.checkInstantWin(q3, true).type, "four_threes");
    assert.equal(rules.checkInstantWin(q3, false), null);

    // 5 đôi thông
    assert.equal(
      rules.checkInstantWin(makeCards(["4S", "4C", "5D", "5H", "6S", "6C", "7D", "7H", "8S", "8C", "JS", "QS", "KS"]), false).type,
      "five_pair_seq"
    );

    // 6 đôi bất kỳ
    assert.equal(
      rules.checkInstantWin(makeCards(["3S", "3C", "5D", "5H", "7S", "7C", "9D", "9H", "JD", "JH", "KS", "KC", "AS"]), false).type,
      "six_pairs"
    );
  });

  it("calculates thối heo/hàng penalty and strictly conserves chips (zero-sum)", () => {
    const thoi = rules.calculateThoiPenalty(makeCards(["2S", "2H", "9S", "9C", "9D", "9H"]), 50);
    // 2S (50) + 2H (100) + quad 9 (200) = 350
    assert.equal(thoi.amount, 350);

    // Full 2P finish verifying thối penalty + zero-sum conservation
    let s = rules.createState({ baseBet: 50, allowInstantWin: false, enableThoiPenalty: true, isFirstRound: false }, makePlayers(2, 1000));
    s.mustPlayCardId = null;
    s.currentPlayerIndex = 0;
    s.players[0].hand = makeCards(["AS"]);
    s.players[1].hand = makeCards(["2H", "3S"]); // holds red 2 (100 penalty)

    const beforeSum = s.players.reduce((a, p) => a + p.chips, 0);
    s = rules.applyAction(s, { type: "play", playerId: "p1", cards: makeCards(["AS"]) });
    assert.equal(rules.isGameOver(s), true);
    const res = rules.getResult(s);
    assert.equal(res.winnerId, "p1");
    assert.equal(res.chipDeltas.p1, 150); // +50 base + 100 thối 2H
    assert.equal(res.chipDeltas.p2, -150);
    const afterSum = s.players.reduce((a, p) => a + p.chips, 0);
    assert.equal(afterSum, beforeSum);
  });

  it("strictly isolates hidden opponent cards in getPlayerView (zero leaks)", () => {
    const s = rules.createState({ allowInstantWin: false }, makePlayers(4, 1000));
    assert.equal(rules.isGameOver(s), false);

    // P1 view must contain NONE of P2/P3/P4 card IDs
    const v1 = rules.getPlayerView(s, "p1");
    const v1Json = JSON.stringify(v1);
    assert.equal(v1.myHand.length, 13);
    assert.equal(v1.revealedHands, null);
    for (let pi = 1; pi < 4; pi += 1) {
      for (const card of s.players[pi].hand) {
        assert.equal(v1Json.includes(`"${card.id}"`), false, `leaked opponent card ${card.id}`);
      }
    }

    // Spectator view must contain ZERO cards from ANY player
    const spec = rules.getPlayerView(s, null);
    const specJson = JSON.stringify(spec);
    assert.deepEqual(spec.myHand, []);
    assert.equal(spec.revealedHands, null);
    for (let pi = 0; pi < 4; pi += 1) {
      for (const card of s.players[pi].hand) {
        assert.equal(specJson.includes(`"${card.id}"`), false, `leaked card ${card.id} to spectator`);
      }
    }
  });

  it("zero-cheat bot plays using ONLY playerView and finishes a game cleanly", () => {
    let s = rules.createState({ allowInstantWin: false }, makePlayers(4, 1000));
    let guard = 0;
    while (!rules.isGameOver(s) && guard < 400) {
      const cur = s.players[s.currentPlayerIndex];
      const view = rules.getPlayerView(s, cur.id);
      const act = bot.chooseAction(view, cur.id, cur.botLevel);
      assert.ok(act);
      s = JSON.parse(JSON.stringify(rules.applyAction(s, act)));
      guard += 1;
    }
    assert.equal(rules.isGameOver(s), true);
    const sum = s.players.reduce((acc, p) => acc + p.chips, 0);
    assert.equal(sum, 4000);
  });
});
