const test = require("node:test");
const assert = require("node:assert/strict");

const tttMeta = require("../games/tic-tac-toe/meta.js");
const tttRules = require("../games/tic-tac-toe/rules.js");
const tttBot = require("../games/tic-tac-toe/bot.js");
const tttUi = require("../games/tic-tac-toe/ui.js");

const caroMeta = require("../games/co-caro/meta.js");
const caroRules = require("../games/co-caro/rules.js");
const caroBot = require("../games/co-caro/bot.js");
const caroUi = require("../games/co-caro/ui.js");

const PLAYERS = [
  { id: "p1", name: "An", isBot: false },
  { id: "p2", name: "Bình", isBot: false }
];

function makeSeededRng(seed) {
  let s = seed >>> 0;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function playSequence(rules, config, moves) {
  let state = rules.createState(config, PLAYERS);
  for (const [playerId, row, col] of moves) {
    state = rules.applyAction(state, { type: "place", playerId, row, col });
  }
  return state;
}

test("tic-tac-toe meta and ui exports are valid", () => {
  assert.equal(tttMeta.slug, "tic-tac-toe");
  assert.equal(tttMeta.playable, true);
  assert.equal(tttMeta.minPlayers, 2);
  assert.equal(tttMeta.maxPlayers, 2);
  assert.equal(typeof tttUi.render, "function");
});

test("tic-tac-toe wins on row, column, and both diagonals", () => {
  // Row win
  const rowWin = playSequence(tttRules, {}, [
    ["p1", 1, 0],
    ["p2", 0, 0],
    ["p1", 1, 1],
    ["p2", 0, 1],
    ["p1", 1, 2]
  ]);
  assert.equal(tttRules.isGameOver(rowWin), true);
  const rowRes = tttRules.getResult(rowWin);
  assert.equal(rowRes.winnerId, "p1");
  assert.deepEqual(rowRes.winners, ["p1"]);
  assert.equal(rowRes.isDraw, false);
  assert.equal(rowWin.winLine.length, 3);

  // Column win
  const colWin = playSequence(tttRules, {}, [
    ["p1", 0, 0],
    ["p2", 0, 2],
    ["p1", 1, 1],
    ["p2", 1, 2],
    ["p1", 2, 0],
    ["p2", 2, 2]
  ]);
  assert.equal(tttRules.getResult(colWin).winnerId, "p2");

  // Main diagonal win
  const diag1 = playSequence(tttRules, {}, [
    ["p1", 0, 0],
    ["p2", 0, 1],
    ["p1", 1, 1],
    ["p2", 0, 2],
    ["p1", 2, 2]
  ]);
  assert.equal(tttRules.getResult(diag1).winnerId, "p1");

  // Anti-diagonal win
  const diag2 = playSequence(tttRules, {}, [
    ["p1", 0, 2],
    ["p2", 0, 0],
    ["p1", 1, 1],
    ["p2", 1, 0],
    ["p1", 2, 0]
  ]);
  assert.equal(tttRules.getResult(diag2).winnerId, "p1");
});

test("tic-tac-toe draw at 9 moves", () => {
  const drawState = playSequence(tttRules, {}, [
    ["p1", 0, 0],
    ["p2", 0, 1],
    ["p1", 0, 2],
    ["p2", 1, 1],
    ["p1", 1, 0],
    ["p2", 1, 2],
    ["p1", 2, 1],
    ["p2", 2, 0],
    ["p1", 2, 2]
  ]);
  assert.equal(tttRules.isGameOver(drawState), true);
  assert.equal(drawState.isDraw, true);
  const res = tttRules.getResult(drawState);
  assert.equal(res.winnerId, null);
  assert.deepEqual(res.winners, []);
  assert.equal(res.isDraw, true);
  assert.deepEqual(tttRules.getLegalActions(drawState, "p1"), []);
});

test("tic-tac-toe rejects illegal moves and preserves immutability", () => {
  const s0 = tttRules.createState({}, PLAYERS);
  const s1 = tttRules.applyAction(s0, { type: "place", playerId: "p1", row: 1, col: 1 });
  assert.equal(s0.board[1][1], null);
  assert.equal(s1.board[1][1], "X");

  // Wrong turn
  assert.throws(() => tttRules.applyAction(s1, { type: "place", playerId: "p1", row: 0, col: 0 }));
  // Occupied cell
  assert.throws(() => tttRules.applyAction(s1, { type: "place", playerId: "p2", row: 1, col: 1 }));
  // Out of bounds
  assert.throws(() => tttRules.applyAction(s1, { type: "place", playerId: "p2", row: 3, col: 0 }));
  assert.throws(() => tttRules.applyAction(s1, { type: "place", playerId: "p2", row: -1, col: 0 }));
  // Bad action type
  assert.throws(() => tttRules.applyAction(s1, { type: "roll", playerId: "p2", row: 0, col: 0 }));
});

test("tic-tac-toe JSON round-trip and getPlayerView strips private keys", () => {
  const s0 = tttRules.createState({}, PLAYERS);
  const s1 = tttRules.applyAction(s0, { type: "place", playerId: "p1", row: 0, col: 0 });
  const restored = JSON.parse(JSON.stringify(s1));
  assert.deepEqual(restored, s1);

  const dirty = Object.assign({}, restored, { _secret: "hidden", _meta: { _inner: 1, ok: 2 } });
  const spectatorView = tttRules.getPlayerView(dirty, null);
  assert.equal(spectatorView.viewerId, null);
  assert.equal("_secret" in spectatorView, false);
  assert.equal("_meta" in spectatorView, false);

  const playerView = tttRules.getPlayerView(dirty, "p1");
  assert.equal(playerView.viewerId, "p1");
  assert.equal("_secret" in playerView, false);
});

test("tic-tac-toe hard bot never loses vs random bot (both sides)", () => {
  const rng = makeSeededRng(20261219);
  const totalGames = 60;

  for (let g = 0; g < totalGames; g++) {
    const hardIsP1 = g % 2 === 0;
    const hardId = hardIsP1 ? "p1" : "p2";
    const randId = hardIsP1 ? "p2" : "p1";
    let state = tttRules.createState({}, [
      { id: "p1", name: "P1", isBot: true, botLevel: hardIsP1 ? "hard" : "easy" },
      { id: "p2", name: "P2", isBot: true, botLevel: hardIsP1 ? "easy" : "hard" }
    ]);

    let guard = 0;
    while (!tttRules.isGameOver(state) && guard < 12) {
      const pid = state.currentPlayerId;
      const level = pid === hardId ? "hard" : "easy";
      const action = tttBot.chooseAction(state, pid, level, rng);
      state = tttRules.applyAction(state, action, rng);
      guard++;
    }

    const res = tttRules.getResult(state);
    assert.ok(res !== null);
    assert.notEqual(res.winnerId, randId, `Hard bot lost game #${g}`);
  }
});

test("co-caro meta and ui exports are valid", () => {
  assert.equal(caroMeta.slug, "co-caro");
  assert.equal(caroMeta.playable, true);
  assert.equal(caroMeta.defaultConfig.blockTwoEnds, true);
  assert.equal(typeof caroUi.render, "function");
});

test("co-caro enforces 30x30 bounds and rejects illegal moves", () => {
  const s0 = caroRules.createState({}, PLAYERS);
  assert.equal(s0.board.length, 30);
  assert.equal(s0.board[0].length, 30);
  assert.equal(caroRules.getLegalActions(s0, "p1").length, 900);
  assert.equal(caroRules.getLegalActions(s0, "p2").length, 0);

  const s1 = caroRules.applyAction(s0, { type: "place", playerId: "p1", row: 29, col: 29 });
  assert.equal(s1.board[29][29], "X");
  assert.equal(caroRules.getLegalActions(s1, "p2").length, 899);

  assert.throws(() => caroRules.applyAction(s1, { type: "place", playerId: "p2", row: 30, col: 0 }));
  assert.throws(() => caroRules.applyAction(s1, { type: "place", playerId: "p2", row: 0, col: -1 }));
  assert.throws(() => caroRules.applyAction(s1, { type: "place", playerId: "p2", row: 29, col: 29 }));
  assert.throws(() => caroRules.applyAction(s1, { type: "place", playerId: "p1", row: 0, col: 0 }));
});

test("co-caro 5-in-a-row win (unblocked)", () => {
  const s = playSequence(caroRules, { blockTwoEnds: true }, [
    ["p1", 10, 10],
    ["p2", 12, 10],
    ["p1", 10, 11],
    ["p2", 12, 11],
    ["p1", 10, 12],
    ["p2", 12, 12],
    ["p1", 10, 13],
    ["p2", 12, 13],
    ["p1", 10, 14]
  ]);
  assert.equal(caroRules.isGameOver(s), true);
  const res = caroRules.getResult(s);
  assert.equal(res.winnerId, "p1");
  assert.equal(s.winLine.length, 5);
});

test("co-caro VN blockTwoEnds true blocks win when both ends occupied", () => {
  // O blocks at (10, 9) and (10, 15); X completes 5 at (10, 10..14)
  const moves = [
    ["p1", 10, 10],
    ["p2", 10, 9],
    ["p1", 10, 11],
    ["p2", 10, 15],
    ["p1", 10, 12],
    ["p2", 12, 0],
    ["p1", 10, 13],
    ["p2", 12, 1],
    ["p1", 10, 14]
  ];

  const blockedState = playSequence(caroRules, { blockTwoEnds: true }, moves);
  assert.equal(caroRules.isGameOver(blockedState), false);
  assert.equal(caroRules.getResult(blockedState), null);

  const freeState = playSequence(caroRules, { blockTwoEnds: false }, moves);
  assert.equal(caroRules.isGameOver(freeState), true);
  assert.equal(caroRules.getResult(freeState).winnerId, "p1");
});

test("co-caro full board draw detection", () => {
  let state = caroRules.createState({ blockTwoEnds: true }, PLAYERS);
  // Pattern with max run 2 in horizontal/vertical/diagonal directions
  const board = state.board.map((row, r) =>
    row.map((_, c) => ((r + Math.floor(c / 2)) % 2 === 0 ? "X" : "O"))
  );
  // Leave the very last cell (29, 29) empty, which should be "X"
  const lastSymbol = board[29][29];
  board[29][29] = null;
  state.board = board;
  state.moveCount = 899;
  state.currentPlayerId = lastSymbol === "X" ? "p1" : "p2";

  const finalState = caroRules.applyAction(state, {
    type: "place",
    playerId: state.currentPlayerId,
    row: 29,
    col: 29
  });
  assert.equal(caroRules.isGameOver(finalState), true);
  assert.equal(finalState.isDraw, true);
  assert.equal(caroRules.getResult(finalState).winnerId, null);
  assert.deepEqual(caroRules.getLegalActions(finalState, "p1"), []);
});

test("co-caro bots choose legal moves quickly across all levels", () => {
  const rng = makeSeededRng(424242);
  for (const level of ["easy", "medium", "hard"]) {
    let state = caroRules.createState({ blockTwoEnds: true }, PLAYERS);
    const t0 = Date.now();
    for (let turn = 0; turn < 20; turn++) {
      if (caroRules.isGameOver(state)) break;
      const pid = state.currentPlayerId;
      const action = caroBot.chooseAction(state, pid, level, rng);
      state = caroRules.applyAction(state, action, rng);
    }
    const elapsed = Date.now() - t0;
    assert.ok(elapsed < 1000, `co-caro ${level} bot took too long: ${elapsed}ms`);
    assert.equal(JSON.parse(JSON.stringify(state)).size, 30);
  }
});
