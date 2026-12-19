"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const oaqMeta = require("../games/o-an-quan/meta.js");
const oaqRules = require("../games/o-an-quan/rules.js");
const oaqBot = require("../games/o-an-quan/bot.js");

const clMeta = require("../games/co-lat/meta.js");
const clRules = require("../games/co-lat/rules.js");
const clBot = require("../games/co-lat/bot.js");

function twoPlayers() {
  return [
    { id: "p1", name: "An", isBot: false },
    { id: "p2", name: "Bình", isBot: true, botLevel: "medium" }
  ];
}

describe("o-an-quan", () => {
  it("has valid meta and standard initial board (10x5 dan + 2x1 quan)", () => {
    assert.equal(oaqMeta.slug, "o-an-quan");
    assert.equal(oaqMeta.playable, true);
    const s = oaqRules.createState({}, twoPlayers());
    assert.equal(s.pits.length, 12);
    assert.equal(s.pits[5].quan, 1);
    assert.equal(s.pits[11].quan, 1);
    assert.equal(oaqRules.P0_PITS.reduce((a, i) => a + s.pits[i].dan, 0), 25);
    assert.equal(oaqRules.P1_PITS.reduce((a, i) => a + s.pits[i].dan, 0), 25);
  });

  it("sows continuously through non-empty pits without mutating input", () => {
    const s0 = oaqRules.createState({}, twoPlayers());
    const snap = JSON.stringify(s0);
    // p1 sows pit 0 right (5 stones -> 1,2,3,4,5; next is pit 6 non-empty -> continues sowing!)
    const s1 = oaqRules.applyAction(s0, { type: "sow", playerId: "p1", pitIndex: 0, direction: "right" });
    assert.equal(JSON.stringify(s0), snap, "must not mutate input");
    assert.equal(s1.pits[0].dan, 0);
    assert.ok(s1.lastEvent.path.length > 6, "should continue sowing past pit 5");
    assert.equal(s1.currentPlayerIndex, 1);
  });

  it("supports multi-pit capture chain and quan capture (eatQuanAnytime)", () => {
    let s = oaqRules.createState({ eatQuanAnytime: true }, twoPlayers());
    // Set up chain capture: p1 at pit 1 has 1 stone -> drops in pit 2 -> pit 3 empty -> captures pit 4 (3 dan) -> pit 5 empty -> captures pit 6 (4 dan)
    s.pits.forEach((p) => {
      p.dan = 0;
      p.quan = 0;
    });
    s.pits[1].dan = 1;
    s.pits[4].dan = 3;
    s.pits[6].dan = 4;
    s.pits[11].quan = 1; // keep game alive
    s.pits[8].dan = 2; // opponent still has stones

    const s1 = oaqRules.applyAction(s, { type: "sow", playerId: "p1", pitIndex: 1, direction: "right" });
    // 3-pit chain capture: pit 4 (3) + pit 6 (4) + pit 8 (2) = 9
    assert.equal(s1.players[0].capturedDan, 9);
    assert.equal(s1.lastEvent.captured.length, 3);

    // Test quan capture
    let sq = oaqRules.createState({ eatQuanAnytime: true }, twoPlayers());
    sq.pits.forEach((p) => {
      p.dan = 0;
      p.quan = 0;
    });
    sq.pits[2].dan = 1; // drops in 3 -> 4 empty -> captures quan at 5
    sq.pits[5].quan = 1;
    sq.pits[11].quan = 1;
    sq.pits[8].dan = 1;
    const sq1 = oaqRules.applyAction(sq, { type: "sow", playerId: "p1", pitIndex: 2, direction: "right" });
    assert.equal(sq1.players[0].capturedQuan, 1);
    assert.equal(oaqRules.getPlayerScore(sq1.players[0]), 10);
  });

  it("borrows stones (vay dân) with debt when opponent side is empty after move", () => {
    let s = oaqRules.createState({}, twoPlayers());
    s.pits.forEach((p) => {
      p.dan = 0;
      p.quan = 0;
    });
    s.pits[0].dan = 1; // p1 sows right into 1 -> turn passes to p2 who has 0 dan & 0 capturedDan
    s.pits[5].quan = 1;
    s.pits[11].quan = 1;

    const s1 = oaqRules.applyAction(s, { type: "sow", playerId: "p1", pitIndex: 0, direction: "right" });
    assert.equal(s1.players[1].debt, 5);
    assert.equal(oaqRules.P1_PITS.reduce((a, i) => a + s1.pits[i].dan, 0), 5);
    assert.equal(oaqRules.getPlayerScore(s1.players[1]), -5);
  });

  it("ends game when both quan pits are empty and sweeps remaining stones", () => {
    let s = oaqRules.createState({}, twoPlayers());
    s.pits.forEach((p) => {
      p.dan = 0;
      p.quan = 0;
    });
    s.pits[2].dan = 1; // drops in 3 -> 4 empty -> eats last quan at 5
    s.pits[5].quan = 1;
    s.pits[0].dan = 4; // stays on p1 side
    s.pits[7].dan = 3; // stays on p2 side

    const done = oaqRules.applyAction(s, { type: "sow", playerId: "p1", pitIndex: 2, direction: "right" });
    assert.equal(oaqRules.isGameOver(done), true);
    const res = oaqRules.getResult(done);
    assert.equal(res.winnerId, "p1");
    // p1 chain-captures quan at 5 (10) + pit 7 (3), then sweeps own remaining 1 (pit 3) + 4 (pit 0) = 18; p2 gets 0
    assert.equal(res.rankings[0].score, 18);
    assert.equal(res.rankings[1].score, 0);
  });

  it("rejects illegal moves and bot plays legally", () => {
    const s = oaqRules.createState({}, twoPlayers());
    assert.throws(() => oaqRules.applyAction(s, { type: "sow", playerId: "p2", pitIndex: 6, direction: "left" }));
    assert.throws(() => oaqRules.applyAction(s, { type: "sow", playerId: "p1", pitIndex: 6, direction: "right" }));
    const pick = oaqBot.chooseAction(s, "p1", "easy");
    assert.ok(pick && pick.type === "sow");
    const s1 = oaqRules.applyAction(s, pick);
    assert.equal(s1.turnCount, 1);
  });
});

describe("co-lat", () => {
  it("has valid meta and 4 standard opening moves for Black", () => {
    assert.equal(clMeta.slug, "co-lat");
    assert.equal(clMeta.playable, true);
    const s = clRules.createState({}, twoPlayers());
    assert.equal(s.counts.B, 2);
    assert.equal(s.counts.W, 2);
    const legal = clRules.getLegalActions(s, "p1");
    assert.equal(legal.length, 4);
  });

  it("flips sandwiched stones across multiple directions simultaneously", () => {
    let s = clRules.createState({}, twoPlayers());
    // Clear and set up a 2-direction flip for Black at (2, 2): flips right (2,3) and down (3,2)
    s.board = Array.from({ length: 8 }, () => Array(8).fill(null));
    s.board[2][3] = "W";
    s.board[2][4] = "B";
    s.board[3][2] = "W";
    s.board[4][2] = "B";

    const s1 = clRules.applyAction(s, { type: "place", playerId: "p1", row: 2, col: 2 });
    assert.equal(s1.board[2][2], "B");
    assert.equal(s1.board[2][3], "B");
    assert.equal(s1.board[3][2], "B");
    assert.equal(s1.lastFlipped.length, 2);
    assert.equal(s1.counts.B, 5);
    assert.equal(s1.counts.W, 0);
    assert.equal(clRules.isGameOver(s1), true);
    assert.equal(clRules.getResult(s1).winnerId, "p1");
  });

  it("forces pass turn when player has no legal moves", () => {
    let s = clRules.createState({}, twoPlayers());
    s.board = Array.from({ length: 8 }, () => Array(8).fill(null));
    // Black can play (0, 2), leaving White with 0 legal moves but Black still has (1, 0)? Actually just check pass directly
    s.board[0][0] = "B";
    s.board[0][1] = "W";
    s.board[2][2] = "B";
    s.currentPlayerIndex = 1; // White has 0 legal moves
    const legal = clRules.getLegalActions(s, "p2");
    assert.deepEqual(legal, [{ type: "pass", playerId: "p2" }]);

    const afterPass = clRules.applyAction(s, { type: "pass", playerId: "p2" });
    assert.equal(afterPass.currentPlayerIndex, 0);
    assert.equal(afterPass.consecutivePasses, 1);
  });

  it("rejects illegal moves and bot completes a full short game cleanly", () => {
    const s = clRules.createState({}, twoPlayers());
    assert.throws(() => clRules.applyAction(s, { type: "place", playerId: "p1", row: 0, col: 0 }));
    assert.throws(() => clRules.applyAction(s, { type: "pass", playerId: "p1" }));

    let cur = s;
    for (let i = 0; i < 6; i += 1) {
      const p = cur.players[cur.currentPlayerIndex];
      const act = clBot.chooseAction(cur, p.id, "easy");
      assert.ok(act);
      cur = JSON.parse(JSON.stringify(clRules.applyAction(cur, act)));
    }
    assert.equal(cur.turnCount, 6);
  });
});
