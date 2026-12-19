const test = require("node:test");
const assert = require("node:assert/strict");

const meta = require("../games/co-tuong/meta.js");
const rules = require("../games/co-tuong/rules.js");
const { PUZZLES } = require("../games/co-tuong/puzzles.js");
const bot = require("../games/co-tuong/bot.js");
const ui = require("../games/co-tuong/ui.js");

const PLAYERS = [
  { id: "r", name: "Đỏ", isBot: false },
  { id: "b", name: "Đen", isBot: false }
];

function emptyBoard() {
  return Array.from({ length: 10 }, () => Array(9).fill(null));
}

function makeBoard(pieces) {
  const b = emptyBoard();
  for (const [r, c, p] of pieces) {
    b[r][c] = p;
  }
  return b;
}

function hasMove(actions, fr, fc, tr, tc) {
  return actions.some(
    (a) => a.fromRow === fr && a.fromCol === fc && a.toRow === tr && a.toCol === tc
  );
}

function isForcedMateIn(state, pliesLeft) {
  if (rules.isGameOver(state)) return rules.getResult(state).winnerId === "r";
  if (pliesLeft <= 0) return false;
  const moves = rules.getLegalActions(state, state.currentPlayerId);
  if (state.currentPlayerId === "r") {
    return moves.some((m) => isForcedMateIn(rules.applyAction(state, m), pliesLeft - 1));
  }
  return moves.length > 0 && moves.every((m) => isForcedMateIn(rules.applyAction(state, m), pliesLeft - 1));
}

test("1. meta and ui exports match contract", () => {
  assert.equal(meta.slug, "co-tuong");
  assert.equal(meta.playable, true);
  assert.equal(meta.minPlayers, 2);
  assert.equal(meta.maxPlayers, 2);
  assert.equal(typeof ui.render, "function");
  assert.ok(Array.isArray(meta.clockPresets));
});

test("2. initial position has 32 pieces and Red moves first", () => {
  const s = rules.createState({}, PLAYERS);
  assert.equal(s.rows, 10);
  assert.equal(s.cols, 9);
  assert.equal(s.turn, "r");
  assert.equal(s.currentPlayerId, "r");
  let count = 0;
  for (const row of s.board) for (const cell of row) if (cell) count++;
  assert.equal(count, 32);
  assert.equal(rules.inCheck(s.board, "r"), false);
  assert.equal(rules.inCheck(s.board, "b"), false);
  // Standard opening has 44 legal moves for Red
  assert.equal(rules.getLegalActions(s, "r").length, 44);
  assert.equal(rules.getLegalActions(s, "b").length, 0);
});

test("3. General stays inside palace", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 3, "K"], [0, 5, "k"]]),
    "r",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "r");
  assert.equal(hasMove(moves, 9, 3, 9, 2), false); // outside col 3
  assert.equal(hasMove(moves, 9, 3, 9, 4), true);
  assert.equal(hasMove(moves, 9, 3, 8, 3), true);
});

test("4. Flying general rule forbids generals facing on open file", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 4, "k"], [5, 4, "R"]]),
    "r",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "r");
  // Rook cannot leave file 4 because it would expose facing generals
  assert.equal(hasMove(moves, 5, 4, 5, 3), false);
  assert.equal(hasMove(moves, 5, 4, 5, 5), false);
  // Rook can stay on file 4
  assert.equal(hasMove(moves, 5, 4, 4, 4), true);
});

test("5. General cannot step onto facing file", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 3, "K"], [0, 4, "k"]]),
    "r",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "r");
  assert.equal(hasMove(moves, 9, 3, 9, 4), false);
});

test("6. Advisor moves only diagonally inside palace", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 5, "k"], [8, 4, "A"]]),
    "r",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "r");
  assert.equal(hasMove(moves, 8, 4, 9, 3), true);
  assert.equal(hasMove(moves, 8, 4, 9, 5), true);
  assert.equal(hasMove(moves, 8, 4, 7, 3), true);
  assert.equal(hasMove(moves, 8, 4, 7, 5), true);
  assert.equal(hasMove(moves, 8, 4, 8, 3), false); // orthogonal illegal
  assert.equal(hasMove(moves, 8, 4, 7, 4), false);
});

test("7. Elephant moves 2 diagonals and cannot cross river", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 5, "k"], [5, 2, "E"]]),
    "r",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "r");
  // Cannot cross river to row 3
  assert.equal(hasMove(moves, 5, 2, 3, 0), false);
  assert.equal(hasMove(moves, 5, 2, 3, 4), false);
  // Can retreat on own side
  assert.equal(hasMove(moves, 5, 2, 7, 0), true);
  assert.equal(hasMove(moves, 5, 2, 7, 4), true);
});

test("8. Elephant blocked by eye piece (cản mắt tượng)", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 5, "k"], [9, 2, "E"], [8, 3, "P"]]),
    "r",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "r");
  assert.equal(hasMove(moves, 9, 2, 7, 4), false); // blocked by P at (8,3)
  assert.equal(hasMove(moves, 9, 2, 7, 0), true); // (8,1) is clear
});

test("9. Black Elephant cannot cross river into row 5+", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 5, "k"], [4, 2, "e"]]),
    "b",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "b");
  assert.equal(hasMove(moves, 4, 2, 6, 0), false);
  assert.equal(hasMove(moves, 4, 2, 6, 4), false);
  assert.equal(hasMove(moves, 4, 2, 2, 0), true);
});

test("10. Horse moves L-shape when unblocked", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 5, "k"], [5, 4, "H"]]),
    "r",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "r");
  const horseMoves = moves.filter((m) => m.fromRow === 5 && m.fromCol === 4);
  assert.equal(horseMoves.length, 8);
});

test("11. Horse blocked by leg piece (cản chân mã)", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 5, "k"], [5, 4, "H"], [4, 4, "P"], [5, 3, "p"]]),
    "r",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "r");
  // Up leg blocked at (4,4)
  assert.equal(hasMove(moves, 5, 4, 3, 3), false);
  assert.equal(hasMove(moves, 5, 4, 3, 5), false);
  // Left leg blocked at (5,3)
  assert.equal(hasMove(moves, 5, 4, 4, 2), false);
  assert.equal(hasMove(moves, 5, 4, 6, 2), false);
  // Right and down legs open
  assert.equal(hasMove(moves, 5, 4, 4, 6), true);
  assert.equal(hasMove(moves, 5, 4, 7, 3), true);
});

test("12. Chariot slides orthogonally and stops at first piece", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 5, "k"], [5, 2, "R"], [5, 5, "p"], [5, 7, "r"]]),
    "r",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "r");
  assert.equal(hasMove(moves, 5, 2, 5, 4), true);
  assert.equal(hasMove(moves, 5, 2, 5, 5), true); // capture p
  assert.equal(hasMove(moves, 5, 2, 5, 6), false); // cannot jump past p
});

test("13. Cannon cannot capture without screen (ngòi)", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 5, "k"], [5, 2, "C"], [5, 6, "r"]]),
    "r",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "r");
  assert.equal(hasMove(moves, 5, 2, 5, 5), true); // non-capture ok
  assert.equal(hasMove(moves, 5, 2, 5, 6), false); // direct capture illegal
});

test("14. Cannon captures over exactly one screen", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 5, "k"], [5, 2, "C"], [5, 4, "P"], [5, 6, "r"], [5, 8, "h"]]),
    "r",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "r");
  assert.equal(hasMove(moves, 5, 2, 5, 3), true); // before screen ok
  assert.equal(hasMove(moves, 5, 2, 5, 5), false); // cannot land behind screen without capture
  assert.equal(hasMove(moves, 5, 2, 5, 6), true); // capture over 1 screen
  assert.equal(hasMove(moves, 5, 2, 5, 8), false); // cannot jump 2 pieces
});

test("15. Red Soldier only moves forward before river, sideways after river", () => {
  const s1 = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 5, "k"], [6, 2, "P"]]),
    "r",
    PLAYERS
  );
  const m1 = rules.getLegalActions(s1, "r");
  assert.equal(hasMove(m1, 6, 2, 5, 2), true);
  assert.equal(hasMove(m1, 6, 2, 6, 1), false);
  assert.equal(hasMove(m1, 6, 2, 6, 3), false);

  const s2 = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 5, "k"], [4, 2, "P"]]),
    "r",
    PLAYERS
  );
  const m2 = rules.getLegalActions(s2, "r");
  assert.equal(hasMove(m2, 4, 2, 3, 2), true);
  assert.equal(hasMove(m2, 4, 2, 4, 1), true);
  assert.equal(hasMove(m2, 4, 2, 4, 3), true);
  assert.equal(hasMove(m2, 4, 2, 5, 2), false); // never backward
});

test("16. Black Soldier crosses river at row 5+", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 4, "K"], [0, 5, "k"], [5, 2, "p"]]),
    "b",
    PLAYERS
  );
  const moves = rules.getLegalActions(s, "b");
  assert.equal(hasMove(moves, 5, 2, 6, 2), true);
  assert.equal(hasMove(moves, 5, 2, 5, 1), true);
  assert.equal(hasMove(moves, 5, 2, 5, 3), true);
  assert.equal(hasMove(moves, 5, 2, 4, 2), false);
});

test("17. Check detection by Rook, Cannon, and Horse", () => {
  assert.equal(
    rules.inCheck(makeBoard([[9, 4, "K"], [0, 4, "k"], [2, 4, "R"]]), "b"),
    true
  );
  assert.equal(
    rules.inCheck(makeBoard([[9, 4, "K"], [0, 4, "k"], [2, 4, "P"], [5, 4, "C"]]), "b"),
    true
  );
  assert.equal(
    rules.inCheck(makeBoard([[9, 4, "K"], [0, 4, "k"], [2, 3, "H"]]), "b"),
    true
  );
  // Horse blocked by leg at (1,3) (put Red K at (9,5) so no flying general check)
  assert.equal(
    rules.inCheck(makeBoard([[9, 5, "K"], [0, 4, "k"], [2, 3, "H"], [1, 3, "p"]]), "b"),
    false
  );
});

test("18. Checkmate ends game with winner and checkmate reason", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[0, 4, "k"], [1, 4, "p"], [2, 0, "R"], [1, 8, "R"], [9, 3, "K"]]),
    "r",
    PLAYERS
  );
  const next = rules.applyAction(s, { type: "move", playerId: "r", fromRow: 2, fromCol: 0, toRow: 0, toCol: 0 });
  assert.equal(rules.isGameOver(next), true);
  assert.equal(next.inCheck, true);
  const res = rules.getResult(next);
  assert.equal(res.winnerId, "r");
  assert.equal(res.reason, "checkmate");
});

test("19. Stalemate (tắc nước) is a loss in Cờ Tướng", () => {
  // Black General at (0,3) is NOT in check, but all moves are attacked by Red Rooks & K
  const s = rules.createStateFromBoard(
    makeBoard([[0, 3, "k"], [2, 0, "R"], [5, 4, "R"], [9, 5, "K"]]),
    "r",
    PLAYERS
  );
  // Red moves R(2,0)->(1,0): Black k(0,3) NOT in check, cannot go to (1,3) (R on row 1) or (0,4) (R on col 4)
  const next = rules.applyAction(s, { type: "move", playerId: "r", fromRow: 2, fromCol: 0, toRow: 1, toCol: 0 });
  assert.equal(next.inCheck, false);
  assert.equal(rules.isGameOver(next), true);
  const res = rules.getResult(next);
  assert.equal(res.winnerId, "r");
  assert.equal(res.reason, "stalemate");
});

test("20. Threefold repetition without perpetual check is a draw", () => {
  let s = rules.createStateFromBoard(
    makeBoard([[9, 3, "K"], [0, 5, "k"], [5, 0, "R"], [4, 8, "r"]]),
    "r",
    PLAYERS
  );
  // Cycle 1 & 2 back to initial position (initial count = 1 -> 2 -> 3)
  const seq = [
    ["r", 5, 0, 6, 0], ["b", 4, 8, 3, 8], ["r", 6, 0, 5, 0], ["b", 3, 8, 4, 8],
    ["r", 5, 0, 6, 0], ["b", 4, 8, 3, 8], ["r", 6, 0, 5, 0], ["b", 3, 8, 4, 8]
  ];
  for (const [pid, fr, fc, tr, tc] of seq) {
    assert.equal(rules.isGameOver(s), false);
    s = rules.applyAction(s, { type: "move", playerId: pid, fromRow: fr, fromCol: fc, toRow: tr, toCol: tc });
  }
  assert.equal(rules.isGameOver(s), true);
  const res = rules.getResult(s);
  assert.equal(res.isDraw, true);
  assert.equal(res.reason, "threefold-repetition");
});

test("21. Perpetual check (chiếu dai) loses on 3rd repetition", () => {
  let s = rules.createStateFromBoard(
    makeBoard([[9, 5, "K"], [0, 4, "k"], [1, 0, "R"]]),
    "r",
    PLAYERS
  );
  // Red repeatedly checks Black General by moving R(1,0)->(0,0)->(1,0)
  const seq = [
    ["r", 1, 0, 0, 0], ["b", 0, 4, 1, 4], ["r", 0, 0, 1, 0], ["b", 1, 4, 0, 4],
    ["r", 1, 0, 0, 0], ["b", 0, 4, 1, 4], ["r", 0, 0, 1, 0], ["b", 1, 4, 0, 4],
    ["r", 1, 0, 0, 0]
  ];
  for (const [pid, fr, fc, tr, tc] of seq) {
    if (rules.isGameOver(s)) break;
    s = rules.applyAction(s, { type: "move", playerId: pid, fromRow: fr, fromCol: fc, toRow: tr, toCol: tc });
  }
  assert.equal(rules.isGameOver(s), true);
  const res = rules.getResult(s);
  assert.equal(res.isDraw, false);
  assert.equal(res.winnerId, "b");
  assert.equal(res.reason, "perpetual-check");
});

test("22. 120-ply no-capture rule ends game in draw", () => {
  const s = rules.createStateFromBoard(
    makeBoard([[9, 3, "K"], [0, 5, "k"], [5, 0, "R"], [4, 8, "r"]]),
    "r",
    PLAYERS,
    { halfMoveClock: 119 }
  );
  const next = rules.applyAction(s, { type: "move", playerId: "r", fromRow: 5, fromCol: 0, toRow: 6, toCol: 0 });
  assert.equal(rules.isGameOver(next), true);
  const res = rules.getResult(next);
  assert.equal(res.isDraw, true);
  assert.equal(res.reason, "120-ply-no-capture");
});

test("23. Vietnamese move notation formatMove works", () => {
  const s = rules.createState({}, PLAYERS);
  assert.equal(
    rules.formatMove(s, { fromRow: 7, fromCol: 7, toRow: 7, toCol: 4 }),
    "Pháo 2 bình 5"
  );
  assert.equal(
    rules.formatMove(s, { fromRow: 9, fromCol: 1, toRow: 7, toCol: 2 }),
    "Mã 8 tấn 7"
  );
});

test("24. all 12 Cờ thế puzzles are legal and solvable in mateIn moves", () => {
  assert.equal(PUZZLES.length, 12);
  for (const p of PUZZLES) {
    const s = rules.createStateFromBoard(p.board, p.turn, PLAYERS);
    const sol = p.solution[0];
    const s1 = rules.applyAction(s, { type: "move", playerId: p.turn, ...sol });
    const solvable = isForcedMateIn(s1, (p.mateIn - 1) * 2);
    assert.equal(solvable, true, `Puzzle ${p.id} (${p.title}) should be mate in ${p.mateIn}`);
  }
});

test("25. getPlayerView strips private keys and JSON round-trips cleanly", () => {
  const s0 = rules.createState({}, PLAYERS);
  const s1 = rules.applyAction(s0, { type: "move", playerId: "r", fromRow: 7, fromCol: 7, toRow: 7, toCol: 4 });
  assert.deepEqual(JSON.parse(JSON.stringify(s1)), s1);
  const dirty = Object.assign({}, s1, { _hidden: 123 });
  const view = rules.getPlayerView(dirty, null);
  assert.equal(view.viewerId, null);
  assert.equal("_hidden" in view, false);
});

test("26. bot chooses legal moves across easy, medium, and hard", () => {
  const s = rules.createState({}, PLAYERS);
  for (const level of ["easy", "medium", "hard"]) {
    const res = bot.searchMove(s, "r", { level, timeLimitMs: level === "hard" ? 250 : 120 });
    assert.ok(res.action);
    const next = rules.applyAction(s, res.action);
    assert.equal(next.turnNumber, 1);
  }
});
