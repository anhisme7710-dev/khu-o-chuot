"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const snlMeta = require("../games/ran-va-thang/meta.js");
const snlRules = require("../games/ran-va-thang/rules.js");
const snlBot = require("../games/ran-va-thang/bot.js");

const ccnMeta = require("../games/co-ca-ngua/meta.js");
const ccnRules = require("../games/co-ca-ngua/rules.js");
const ccnBot = require("../games/co-ca-ngua/bot.js");

function fixedDie(face) {
  return () => (face - 1) / 6 + 0.01;
}

function makeSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function twoPlayers() {
  return [
    { id: "p1", name: "An", isBot: false },
    { id: "p2", name: "Bình", isBot: true, botLevel: "hard" }
  ];
}

describe("ran-va-thang", () => {
  it("has valid meta and balanced non-cyclic 8 ladders & 8 snakes", () => {
    assert.equal(snlMeta.slug, "ran-va-thang");
    assert.equal(snlMeta.playable, true);
    assert.equal(snlMeta.minPlayers, 2);
    assert.equal(snlMeta.maxPlayers, 4);

    const ladderEntries = Object.entries(snlRules.LADDERS);
    const snakeEntries = Object.entries(snlRules.SNAKES);
    assert.equal(ladderEntries.length, 8);
    assert.equal(snakeEntries.length, 8);

    const used = new Set();
    for (const [fromStr, to] of ladderEntries) {
      const from = Number(fromStr);
      assert.ok(from > 1 && from < 100 && to > 1 && to < 100);
      assert.ok(to > from, `ladder ${from}->${to} must go up`);
      assert.ok(!used.has(from), `duplicate endpoint ${from}`);
      assert.ok(!used.has(to), `duplicate endpoint ${to}`);
      used.add(from);
      used.add(to);
    }
    for (const [headStr, tail] of snakeEntries) {
      const head = Number(headStr);
      assert.ok(head > 1 && head < 100 && tail > 1 && tail < 100);
      assert.ok(tail < head, `snake ${head}->${tail} must go down`);
      assert.ok(!used.has(head), `duplicate endpoint ${head}`);
      assert.ok(!used.has(tail), `duplicate endpoint ${tail}`);
      used.add(head);
      used.add(tail);
    }
  });

  it("climbs ladders and slides snakes deterministically without mutating input", () => {
    const s0 = snlRules.createState({}, twoPlayers());
    const snap = JSON.stringify(s0);

    // p1 starts at 1, rolls 2 -> lands on 3 -> ladder to 22
    const s1 = snlRules.applyAction(s0, { type: "roll", playerId: "p1" }, fixedDie(2));
    assert.equal(JSON.stringify(s0), snap, "input state must not mutate");
    assert.equal(s1.players[0].position, 22);
    assert.equal(s1.lastEvent.type, "ladder");
    assert.equal(s1.currentPlayerIndex, 1);

    // Move p1 to 30 so rolling 2 hits snake head 32 -> 10
    const sMod = JSON.parse(JSON.stringify(s1));
    sMod.currentPlayerIndex = 0;
    sMod.players[0].position = 30;
    const s2 = snlRules.applyAction(sMod, { type: "roll", playerId: "p1" }, fixedDie(2));
    assert.equal(s2.players[0].position, 10);
    assert.equal(s2.lastEvent.type, "snake");
  });

  it("handles exactFinish bounce back and non-exact clamp win", () => {
    const baseExact = snlRules.createState({ exactFinish: true }, twoPlayers());
    baseExact.players[0].position = 99;
    const bounced = snlRules.applyAction(baseExact, { type: "roll", playerId: "p1" }, fixedDie(4));
    // 99 + 4 = 103 -> bounce 100 - 3 = 97
    assert.equal(bounced.players[0].position, 97);
    assert.equal(bounced.lastEvent.bounced, true);
    assert.equal(snlRules.isGameOver(bounced), false);

    const baseClamp = snlRules.createState({ exactFinish: false }, twoPlayers());
    baseClamp.players[0].position = 99;
    const won = snlRules.applyAction(baseClamp, { type: "roll", playerId: "p1" }, fixedDie(4));
    assert.equal(won.players[0].position, 100);
    assert.equal(snlRules.isGameOver(won), true);
    const res = snlRules.getResult(won);
    assert.equal(res.winnerId, "p1");
    assert.deepEqual(res.winners, ["p1"]);
    assert.equal(res.isDraw, false);
  });

  it("grants extra turn on 6 up to 2 consecutive extra turns", () => {
    let s = snlRules.createState({}, twoPlayers());
    s = snlRules.applyAction(s, { type: "roll", playerId: "p1" }, fixedDie(6));
    assert.equal(s.currentPlayerIndex, 0);
    assert.equal(s.consecutiveSixes, 1);

    s = snlRules.applyAction(s, { type: "roll", playerId: "p1" }, fixedDie(6));
    assert.equal(s.currentPlayerIndex, 0);
    assert.equal(s.consecutiveSixes, 2);

    s = snlRules.applyAction(s, { type: "roll", playerId: "p1" }, fixedDie(6));
    assert.equal(s.currentPlayerIndex, 1, "turn must pass after 2 consecutive extra turns");
    assert.equal(s.consecutiveSixes, 0);
  });

  it("supports maxTurns cap, illegal action rejection, JSON round-trip, and getPlayerView", () => {
    let s = snlRules.createState({ maxTurns: 1 }, twoPlayers());
    assert.throws(() => snlRules.applyAction(s, { type: "roll", playerId: "p2" }, fixedDie(2)));
    assert.throws(() => snlRules.applyAction(s, { type: "bad", playerId: "p1" }, fixedDie(2)));

    s._secret = "hidden";
    const view = snlRules.getPlayerView(s, "p1");
    assert.equal(view.viewerId, "p1");
    assert.equal("_secret" in view, false);

    const specView = snlRules.getPlayerView(s, null);
    assert.equal(specView.viewerId, null);

    const roundTripped = JSON.parse(JSON.stringify(s));
    const done = snlRules.applyAction(roundTripped, { type: "roll", playerId: "p1" }, fixedDie(4));
    assert.equal(snlRules.isGameOver(done), true);
    assert.equal(snlRules.getResult(done).winnerId, "p1");
    assert.deepEqual(snlRules.getLegalActions(done, "p1"), []);
  });

  it("completes a seeded all-bot game cleanly", () => {
    const rng = makeSeededRng(42);
    let s = snlRules.createState({}, twoPlayers());
    let steps = 0;
    while (!snlRules.isGameOver(s) && steps < 500) {
      const cur = s.players[s.currentPlayerIndex];
      const action = snlBot.chooseAction(s, cur.id, "hard", rng);
      assert.ok(action);
      s = JSON.parse(JSON.stringify(snlRules.applyAction(s, action, rng)));
      steps += 1;
    }
    assert.equal(snlRules.isGameOver(s), true);
    assert.ok(snlRules.getResult(s));
  });
});

describe("co-ca-ngua", () => {
  it("has valid meta and enforces exitDice 1or6 vs 6only", () => {
    assert.equal(ccnMeta.slug, "co-ca-ngua");
    assert.equal(ccnMeta.playable, true);

    // Default 1or6: rolling 1 opens exit moves
    const s1 = ccnRules.createState({ exitDice: "1or6" }, twoPlayers());
    const afterRoll1 = ccnRules.applyAction(s1, { type: "roll", playerId: "p1" }, fixedDie(1));
    assert.equal(afterRoll1.phase, "move");
    const legal1 = ccnRules.getLegalActions(afterRoll1, "p1");
    assert.equal(legal1.length, 4);
    assert.ok(legal1.every((a) => a.type === "exit"));

    // 6only: rolling 1 auto-passes
    const s6 = ccnRules.createState({ exitDice: "6only" }, twoPlayers());
    const afterRoll1Strict = ccnRules.applyAction(s6, { type: "roll", playerId: "p1" }, fixedDie(1));
    assert.equal(afterRoll1Strict.phase, "roll");
    assert.equal(afterRoll1Strict.currentPlayerIndex, 1);

    // 6only: rolling 6 opens exit moves
    const afterRoll6Strict = ccnRules.applyAction(s6, { type: "roll", playerId: "p1" }, fixedDie(6));
    assert.equal(afterRoll6Strict.phase, "move");
    assert.equal(ccnRules.getLegalActions(afterRoll6Strict, "p1").length, 4);
  });

  it("blocks jumping over intermediate horses and prevents landing on friendly horse", () => {
    let s = ccnRules.createState({}, twoPlayers());
    s.players[0].horses[0] = { id: 0, pos: "track", step: 2 };
    s.players[1].horses[0] = { id: 0, pos: "track", step: 14 - 14 }; // trackIndex 14
    // Place enemy at trackIndex 4 (p1 step 4)
    s.players[1].horses[0] = { id: 0, pos: "track", step: 46 }; // (14 + 46) % 56 = 4
    s.phase = "move";
    s.dice = 3; // 2 -> 5 crosses step 4 (blocked by enemy!)

    const legal = ccnRules.getLegalActions(s, "p1");
    assert.equal(legal.some((a) => a.type === "move" && a.horseId === 0), false);

    // Place friendly at step 5, remove enemy at 4 -> cannot land on friendly
    s.players[1].horses[0] = { id: 0, pos: "barn", step: 0 };
    s.players[0].horses[1] = { id: 1, pos: "track", step: 5 };
    const legal2 = ccnRules.getLegalActions(s, "p1");
    assert.equal(legal2.some((a) => a.type === "move" && a.horseId === 0), false);
  });

  it("kicks enemy horse back to barn on exit and on track move", () => {
    let s = ccnRules.createState({}, twoPlayers());
    // Put p2 horse on p1's start square (trackIndex 0 -> p2 step 42 because (14+42)%56=0)
    s.players[1].horses[0] = { id: 0, pos: "track", step: 42 };
    s.phase = "move";
    s.dice = 6;
    const afterExit = ccnRules.applyAction(s, { type: "exit", playerId: "p1", horseId: 0 }, fixedDie(1));
    assert.equal(afterExit.players[0].horses[0].pos, "track");
    assert.equal(afterExit.players[0].horses[0].step, 0);
    assert.equal(afterExit.players[1].horses[0].pos, "barn");
    assert.equal(afterExit.lastEvent.type, "kick");

    // Track move kick: p1 at step 2 moves +3 to step 5 where p2 sits
    let s2 = ccnRules.createState({}, twoPlayers());
    s2.players[0].horses[0] = { id: 0, pos: "track", step: 2 };
    s2.players[1].horses[0] = { id: 0, pos: "track", step: 47 }; // (14+47)%56 = 5
    s2.phase = "move";
    s2.dice = 3;
    const afterKick = ccnRules.applyAction(
      s2,
      { type: "move", playerId: "p1", horseId: 0, to: "track", targetStep: 5 },
      fixedDie(1)
    );
    assert.equal(afterKick.players[0].horses[0].step, 5);
    assert.equal(afterKick.players[1].horses[0].pos, "barn");
    assert.equal(afterKick.lastEvent.type, "kick");
  });

  it("enters home stairs from step 55, climbs stairs, and detects win {3,4,5,6}", () => {
    let s = ccnRules.createState({}, twoPlayers());
    // Cannot overshoot entry square 55
    s.players[0].horses[0] = { id: 0, pos: "track", step: 53 };
    s.phase = "move";
    s.dice = 4;
    const overshot = ccnRules.getLegalActions(s, "p1");
    assert.equal(overshot.some((a) => a.type === "move" && a.horseId === 0), false);

    // At entry square 55, dice 3 climbs straight to home stair 3
    s.players[0].horses[0] = { id: 0, pos: "track", step: 55 };
    s.players[0].horses[1] = { id: 1, pos: "home", step: 4 };
    s.players[0].horses[2] = { id: 2, pos: "home", step: 5 };
    s.players[0].horses[3] = { id: 3, pos: "home", step: 6 };
    s.phase = "move";
    s.dice = 3;

    const legal = ccnRules.getLegalActions(s, "p1");
    assert.ok(legal.some((a) => a.type === "move" && a.horseId === 0 && a.to === "home" && a.targetStep === 3));

    const won = ccnRules.applyAction(
      s,
      { type: "move", playerId: "p1", horseId: 0, to: "home", targetStep: 3 },
      fixedDie(1)
    );
    assert.equal(ccnRules.isGameOver(won), true);
    const res = ccnRules.getResult(won);
    assert.equal(res.winnerId, "p1");
    assert.equal(res.isDraw, false);
  });

  it("rejects illegal actions, strips _ keys in getPlayerView, and bot prefers kicks", () => {
    let s = ccnRules.createState({}, twoPlayers());
    s._hidden = 123;
    const v = ccnRules.getPlayerView(s, "p1");
    assert.equal(v.viewerId, "p1");
    assert.equal("_hidden" in v, false);

    assert.throws(() => ccnRules.applyAction(s, { type: "roll", playerId: "p2" }, fixedDie(2)));
    assert.throws(() => ccnRules.applyAction(s, { type: "exit", playerId: "p1", horseId: 0 }, fixedDie(2)));

    // Bot medium & hard should choose the kicking move
    let sb = ccnRules.createState({}, twoPlayers());
    sb.players[0].horses[0] = { id: 0, pos: "track", step: 10 };
    sb.players[0].horses[1] = { id: 1, pos: "track", step: 2 };
    sb.players[1].horses[0] = { id: 0, pos: "track", step: 47 }; // trackIndex 5
    sb.phase = "move";
    sb.dice = 3;
    const mPick = ccnBot.chooseAction(sb, "p1", "medium", makeSeededRng(1));
    const hPick = ccnBot.chooseAction(sb, "p1", "hard", makeSeededRng(1));
    assert.equal(mPick.horseId, 1);
    assert.equal(hPick.horseId, 1);
  });

  it("completes a seeded all-bot 4-player game cleanly with JSON round-trips", () => {
    const rng = makeSeededRng(12345);
    const players = [
      { id: "p1", name: "An", isBot: true, botLevel: "hard" },
      { id: "p2", name: "Bình", isBot: true, botLevel: "medium" },
      { id: "p3", name: "Chi", isBot: true, botLevel: "easy" },
      { id: "p4", name: "Dũng", isBot: true, botLevel: "hard" }
    ];
    let s = ccnRules.createState({}, players);
    let steps = 0;
    while (!ccnRules.isGameOver(s) && steps < 2500) {
      const cur = s.players[s.currentPlayerIndex];
      const action = ccnBot.chooseAction(s, cur.id, cur.botLevel, rng);
      assert.ok(action);
      s = JSON.parse(JSON.stringify(ccnRules.applyAction(s, action, rng)));
      steps += 1;
    }
    assert.equal(ccnRules.isGameOver(s), true);
    assert.ok(ccnRules.getResult(s));
    assert.equal(ccnRules.getResult(s).rankings.length, 4);
  });
});
