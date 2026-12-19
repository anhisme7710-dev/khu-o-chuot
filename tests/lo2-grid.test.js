const test = require("node:test");
const assert = require("node:assert/strict");

const cvMeta = require("../games/co-vua/meta.js");
const cvRules = require("../games/co-vua/rules.js");
const { PUZZLES: CV_PUZZLES } = require("../games/co-vua/puzzles.js");
const cvBot = require("../games/co-vua/bot.js");
const cvUi = require("../games/co-vua/ui.js");

const cdMeta = require("../games/co-dam/meta.js");
const cdRules = require("../games/co-dam/rules.js");
const cdBot = require("../games/co-dam/bot.js");
const cdUi = require("../games/co-dam/ui.js");

const CV_PLAYERS = [
  { id: "w", name: "Trắng", isBot: false },
  { id: "b", name: "Đen", isBot: false }
];

const CD_PLAYERS = [
  { id: "r", name: "Đỏ", isBot: false },
  { id: "b", name: "Đen", isBot: false }
];

function mb(pieces) {
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (const [r, c, p] of pieces) b[r][c] = p;
  return b;
}

function hasMove(actions, fr, fc, tr, tc, promo) {
  return actions.some(
    (a) =>
      a.fromRow === fr &&
      a.fromCol === fc &&
      a.toRow === tr &&
      a.toCol === tc &&
      (promo ? a.promotion === promo : true)
  );
}

function isForcedMateIn(state, pliesLeft) {
  if (cvRules.isGameOver(state)) return cvRules.getResult(state).winnerId === "w";
  if (pliesLeft <= 0) return false;
  const moves = cvRules.getLegalActions(state, state.currentPlayerId);
  if (state.currentPlayerId === "w") {
    return moves.some((m) => isForcedMateIn(cvRules.applyAction(state, m), pliesLeft - 1));
  }
  return moves.length > 0 && moves.every((m) => isForcedMateIn(cvRules.applyAction(state, m), pliesLeft - 1));
}

// --- CỜ VUA ---

test("co-vua meta, ui, and perft depth 3 = 8902", () => {
  assert.equal(cvMeta.slug, "co-vua");
  assert.equal(cvMeta.playable, true);
  assert.equal(typeof cvUi.render, "function");

  const s = cvRules.createState({}, CV_PLAYERS);
  assert.equal(cvRules.perft(s, 1), 20);
  assert.equal(cvRules.perft(s, 2), 400);
  assert.equal(cvRules.perft(s, 3), 8902);
});

test("co-vua castling K-side and Q-side", () => {
  const s = cvRules.createStateFromBoard(
    mb([[7, 0, "R"], [7, 4, "K"], [7, 7, "R"], [0, 4, "k"]]),
    "w",
    CV_PLAYERS,
    { castling: { wK: true, wQ: true, bK: false, bQ: false } }
  );
  const moves = cvRules.getLegalActions(s, "w");
  assert.equal(hasMove(moves, 7, 4, 7, 6), true); // O-O
  assert.equal(hasMove(moves, 7, 4, 7, 2), true); // O-O-O

  const sK = cvRules.applyAction(s, { type: "move", playerId: "w", fromRow: 7, fromCol: 4, toRow: 7, toCol: 6 });
  assert.equal(sK.board[7][6], "K");
  assert.equal(sK.board[7][5], "R");
  assert.equal(sK.lastMove.notation, "O-O");

  const sQ = cvRules.applyAction(s, { type: "move", playerId: "w", fromRow: 7, fromCol: 4, toRow: 7, toCol: 2 });
  assert.equal(sQ.board[7][2], "K");
  assert.equal(sQ.board[7][3], "R");
  assert.equal(sQ.lastMove.notation, "O-O-O");
});

test("co-vua en passant capture and promotion", () => {
  // En passant
  let s = cvRules.createStateFromBoard(
    mb([[7, 4, "K"], [0, 4, "k"], [3, 4, "P"], [1, 3, "p"]]),
    "b",
    CV_PLAYERS
  );
  s = cvRules.applyAction(s, { type: "move", playerId: "b", fromRow: 1, fromCol: 3, toRow: 3, toCol: 3 });
  assert.deepEqual(s.enPassant, { row: 2, col: 3 });
  const epMoves = cvRules.getLegalActions(s, "w");
  assert.equal(hasMove(epMoves, 3, 4, 2, 3), true);
  s = cvRules.applyAction(s, { type: "move", playerId: "w", fromRow: 3, fromCol: 4, toRow: 2, toCol: 3 });
  assert.equal(s.board[2][3], "P");
  assert.equal(s.board[3][3], null);

  // Promotion
  const sp = cvRules.createStateFromBoard(
    mb([[7, 4, "K"], [0, 0, "k"], [1, 7, "P"]]),
    "w",
    CV_PLAYERS
  );
  const pm = cvRules.getLegalActions(sp, "w");
  for (const promo of ["Q", "R", "B", "N"]) {
    assert.equal(hasMove(pm, 1, 7, 0, 7, promo), true);
  }
  const sp1 = cvRules.applyAction(sp, { type: "move", playerId: "w", fromRow: 1, fromCol: 7, toRow: 0, toCol: 7, promotion: "N" });
  assert.equal(sp1.board[0][7], "N");
});

test("co-vua checkmate, stalemate, 50-move, 3-fold, insufficient material, PGN", () => {
  // Scholar-style / Fool's mate checkmate
  let s = cvRules.createState({}, CV_PLAYERS);
  const seq = [
    ["w", 6, 5, 5, 5],
    ["b", 1, 4, 3, 4],
    ["w", 6, 6, 4, 6],
    ["b", 0, 3, 4, 7]
  ];
  for (const [pid, fr, fc, tr, tc] of seq) {
    s = cvRules.applyAction(s, { type: "move", playerId: pid, fromRow: fr, fromCol: fc, toRow: tr, toCol: tc });
  }
  assert.equal(cvRules.isGameOver(s), true);
  assert.equal(cvRules.getResult(s).reason, "checkmate");
  assert.equal(cvRules.getResult(s).winnerId, "b");
  const pgn = cvRules.exportPGN(s);
  assert.ok(pgn.includes("Qh4#"));

  // Stalemate
  const stale = cvRules.createStateFromBoard(
    mb([[0, 0, "k"], [2, 1, "Q"], [2, 2, "K"]]),
    "w",
    CV_PLAYERS
  );
  const sStale = cvRules.applyAction(stale, { type: "move", playerId: "w", fromRow: 2, fromCol: 1, toRow: 1, toCol: 2 });
  assert.equal(cvRules.isGameOver(sStale), true);
  assert.equal(cvRules.getResult(sStale).reason, "stalemate");
  assert.equal(cvRules.getResult(sStale).isDraw, true);

  // 50-move rule (100 half-moves)
  const s50 = cvRules.createStateFromBoard(
    mb([[7, 4, "K"], [0, 4, "k"], [7, 0, "R"]]),
    "w",
    CV_PLAYERS,
    { halfMoveClock: 99 }
  );
  const s50End = cvRules.applyAction(s50, { type: "move", playerId: "w", fromRow: 7, fromCol: 0, toRow: 6, toCol: 0 });
  assert.equal(cvRules.getResult(s50End).reason, "fifty-move-rule");

  // 3-fold repetition
  let s3 = cvRules.createState({}, CV_PLAYERS);
  const repSeq = [
    ["w", 7, 6, 5, 5], ["b", 0, 6, 2, 5], ["w", 5, 5, 7, 6], ["b", 2, 5, 0, 6],
    ["w", 7, 6, 5, 5], ["b", 0, 6, 2, 5], ["w", 5, 5, 7, 6], ["b", 2, 5, 0, 6]
  ];
  for (const [pid, fr, fc, tr, tc] of repSeq) {
    s3 = cvRules.applyAction(s3, { type: "move", playerId: pid, fromRow: fr, fromCol: fc, toRow: tr, toCol: tc });
  }
  assert.equal(cvRules.getResult(s3).reason, "threefold-repetition");

  // Insufficient material (K+N vs K)
  assert.equal(cvRules.isInsufficientMaterial(mb([[7, 4, "K"], [0, 4, "k"], [5, 5, "N"]])), true);
  assert.equal(cvRules.isInsufficientMaterial(mb([[7, 4, "K"], [0, 4, "k"], [5, 5, "P"]])), false);
});

test("co-vua all 10 puzzles are legal and solvable", () => {
  assert.equal(CV_PUZZLES.length, 10);
  for (const p of CV_PUZZLES) {
    const s = cvRules.createStateFromBoard(p.board, p.turn, CV_PLAYERS);
    const sol = p.solution[0];
    const s1 = cvRules.applyAction(s, { type: "move", playerId: p.turn, ...sol });
    const ok = isForcedMateIn(s1, (p.mateIn - 1) * 2);
    assert.equal(ok, true, `Chess puzzle ${p.id} (${p.title}) should be mate in ${p.mateIn}`);
  }
  // Quick bot check
  const s = cvRules.createState({}, CV_PLAYERS);
  const a = cvBot.chooseAction(s, "w", "easy");
  assert.ok(a && a.type === "move");
});

// --- CỜ ĐAM ---

test("co-dam meta, ui, mandatory capture, and multi-jump chain", () => {
  assert.equal(cdMeta.slug, "co-dam");
  assert.equal(cdMeta.playable, true);
  assert.equal(typeof cdUi.render, "function");

  // Red at (5,2) can jump b at (4,3) -> (3,4), then b at (2,5) -> (1,6)
  const s = cdRules.createStateFromBoard(
    mb([[5, 2, "r"], [4, 3, "b"], [2, 5, "b"], [7, 0, "r"], [0, 7, "b"]]),
    "r",
    CD_PLAYERS
  );
  const legal = cdRules.getLegalActions(s, "r");
  // Mandatory capture: piece at (7,0) cannot make a quiet move
  assert.equal(legal.every((a) => a.captures.length > 0), true);
  assert.equal(legal.length, 1);
  assert.equal(legal[0].captures.length, 2);
  assert.equal(legal[0].toRow, 1);
  assert.equal(legal[0].toCol, 6);

  const next = cdRules.applyAction(s, legal[0]);
  assert.equal(next.board[4][3], null);
  assert.equal(next.board[2][5], null);
  assert.equal(next.board[1][6], "r");
});

test("co-dam promotion stops capture chain and King moves/captures backward", () => {
  // Man at (2,3) jumps (1,4) to (0,5) -> promotes to R and STOPS even though (1,6) has another b!
  const sp = cdRules.createStateFromBoard(
    mb([[2, 3, "r"], [1, 4, "b"], [1, 6, "b"]]),
    "r",
    CD_PLAYERS
  );
  const lp = cdRules.getLegalActions(sp, "r");
  assert.equal(lp.length, 1);
  assert.equal(lp[0].promoted, true);
  assert.equal(lp[0].toRow, 0);
  assert.equal(lp[0].toCol, 5);
  assert.equal(lp[0].captures.length, 1);

  const promoted = cdRules.applyAction(sp, lp[0]);
  assert.equal(promoted.board[0][5], "R");

  // King can capture backward (downward for Red King)
  const sk = cdRules.createStateFromBoard(
    mb([[2, 3, "R"], [3, 4, "b"]]),
    "r",
    CD_PLAYERS
  );
  const lk = cdRules.getLegalActions(sk, "r");
  assert.equal(lk.length, 1);
  assert.equal(lk[0].toRow, 4);
  assert.equal(lk[0].toCol, 5);
  assert.equal(lk[0].captures.length, 1);

  // Quick bot check
  const s0 = cdRules.createState({}, CD_PLAYERS);
  const a = cdBot.chooseAction(s0, "r", "easy");
  assert.ok(a && a.type === "move");
});

test("co-dam 40-move no-progress draw", () => {
  const s = cdRules.createStateFromBoard(
    mb([[4, 3, "R"], [0, 1, "B"]]),
    "r",
    CD_PLAYERS,
    { halfMoveClock: 79 }
  );
  const legal = cdRules.getLegalActions(s, "r");
  const next = cdRules.applyAction(s, legal[0]);
  assert.equal(cdRules.isGameOver(next), true);
  assert.equal(cdRules.getResult(next).reason, "40-move-draw");
  assert.equal(cdRules.getResult(next).isDraw, true);
});
