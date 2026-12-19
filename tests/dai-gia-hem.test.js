const test = require("node:test");
const assert = require("node:assert/strict");

const data = require("../games/dai-gia-hem/data.js");
const meta = require("../games/dai-gia-hem/meta.js");
const rules = require("../games/dai-gia-hem/rules.js");

const P4 = [
  { id: "p1", name: "An" },
  { id: "p2", name: "Bình" },
  { id: "p3", name: "Cúc" },
  { id: "p4", name: "Dũng" }
];

function fixedDiceRng(rolls) {
  let i = 0;
  return () => {
    const val = rolls[i % rolls.length];
    i++;
    return (val - 1 + 0.1) / 6;
  };
}

function assertConserved(state) {
  const sum = state.bankCash + state.players.reduce((acc, p) => acc + p.cash, 0);
  assert.equal(sum, state.initialTotalMoney, `Money not conserved: ${sum} !== ${state.initialTotalMoney}`);
}

test("dai-gia-hem data, meta, and getPlayerView secret stripping", () => {
  assert.equal(meta.slug, "dai-gia-hem");
  assert.equal(meta.playable, true);
  assert.equal(data.TILES.length, 36);
  assert.equal(data.BA_TAM_CARDS.length, 16);
  assert.equal(data.HOP_THU_CARDS.length, 16);
  assert.equal(data.TOKENS.length, 6);
  assert.equal(data.MAX_HOUSES, 32);
  assert.equal(data.MAX_STOREFRONTS, 12);

  const s = rules.createState({}, P4);
  assertConserved(s);
  assert.ok(Array.isArray(s._baTamDeck));
  assert.ok(Array.isArray(s._hopThuDeck));

  const view = rules.getPlayerView(s, "p1");
  assert.equal(view.viewerId, "p1");
  assert.equal("_baTamDeck" in view, false);
  assert.equal("_hopThuDeck" in view, false);

  const specView = rules.getPlayerView(s, null);
  assert.equal(specView.viewerId, null);
  assert.equal("_baTamDeck" in specView, false);
  assert.equal("_hopThuDeck" in specView, false);
});

test("dai-gia-hem pass Go (+200) and 3 doubles send to jail", () => {
  let s = rules.createState({ startingCash: 1500 }, P4.slice(0, 2));
  s.players[0].position = 34;
  s = rules.applyAction(s, { type: "roll", playerId: "p1" }, fixedDiceRng([2, 3]));
  assert.equal(s.players[0].position, 3); // wrapped past 0 -> 3 (Thuế Mái Tôn 150)
  // +200 pass Go - 150 Thuế Mái Tôn = +50
  assert.equal(s.players[0].cash, 1550);
  assertConserved(s);

  // 3 consecutive doubles -> Đồn Phạt (tile 9)
  let sj = rules.createState({ enableAuction: false }, P4.slice(0, 2));
  sj = rules.applyAction(sj, { type: "roll", playerId: "p1" }, fixedDiceRng([2, 2]));
  assert.equal(sj.extraTurn, true);
  if (sj.phase === "buy") sj = rules.applyAction(sj, { type: "decline_buy", playerId: "p1" });
  sj = rules.applyAction(sj, { type: "end_turn", playerId: "p1" });
  assert.equal(sj.currentPlayerId, "p1");

  sj = rules.applyAction(sj, { type: "roll", playerId: "p1" }, fixedDiceRng([3, 3]));
  if (sj.phase === "buy") sj = rules.applyAction(sj, { type: "decline_buy", playerId: "p1" });
  sj = rules.applyAction(sj, { type: "end_turn", playerId: "p1" });
  assert.equal(sj.currentPlayerId, "p1");

  sj = rules.applyAction(sj, { type: "roll", playerId: "p1" }, fixedDiceRng([1, 1]));
  assert.equal(sj.players[0].inJail, true);
  assert.equal(sj.players[0].position, 9);
  assertConserved(sj);
});

test("dai-gia-hem auction flow awards tile to highest bidder", () => {
  let s = rules.createState({ enableAuction: true }, P4.slice(0, 3));
  s = rules.applyAction(s, { type: "roll", playerId: "p1" }, fixedDiceRng([1, 4])); // lands on tile 5
  assert.equal(s.phase, "buy");
  s = rules.applyAction(s, { type: "decline_buy", playerId: "p1" });
  assert.equal(s.phase, "auction");
  s = rules.applyAction(s, { type: "bid", playerId: "p1", amount: 50 });
  s = rules.applyAction(s, { type: "bid", playerId: "p2", amount: 70 });
  s = rules.applyAction(s, { type: "pass_bid", playerId: "p3" });
  s = rules.applyAction(s, { type: "pass_bid", playerId: "p1" });
  assert.equal(s.phase, "post_roll");
  assert.equal(s.properties[5].ownerId, "p2");
  assert.equal(s.players[1].cash, 1430);
  assertConserved(s);
});

test("dai-gia-hem even build, full group 2x rent, mortgage/unmortgage", () => {
  let s = rules.createState({}, P4.slice(0, 2));
  // Give p1 brown group (tiles 1 & 5)
  s.properties[1] = { ownerId: "p1", houses: 0, mortgaged: false };
  s.properties[5] = { ownerId: "p1", houses: 0, mortgaged: false };
  assert.equal(rules.calculateRent(s, 1, 7), 8); // 2x base 4

  // Build 1 house on tile 1 OK, building a 2nd on tile 1 before tile 5 must throw
  s = rules.applyAction(s, { type: "build_house", playerId: "p1", tileIndex: 1 });
  assert.throws(() => rules.applyAction(s, { type: "build_house", playerId: "p1", tileIndex: 1 }));
  s = rules.applyAction(s, { type: "build_house", playerId: "p1", tileIndex: 5 });
  assert.equal(s.properties[1].houses, 1);
  assert.equal(s.properties[5].houses, 1);
  assertConserved(s);

  // Mortgage / unmortgage on unbuilt tile
  s.properties[6] = { ownerId: "p1", houses: 0, mortgaged: false };
  const before = s.players[0].cash;
  s = rules.applyAction(s, { type: "mortgage", playerId: "p1", tileIndex: 6 });
  assert.equal(s.properties[6].mortgaged, true);
  assert.equal(s.players[0].cash, before + 50);
  s = rules.applyAction(s, { type: "unmortgage", playerId: "p1", tileIndex: 6 });
  assert.equal(s.properties[6].mortgaged, false);
  assert.equal(s.players[0].cash, before + 50 - Math.ceil(50 * 1.1));
  assertConserved(s);
});

test("dai-gia-hem trade propose, accept, and decline", () => {
  let s = rules.createState({}, P4.slice(0, 2));
  s.properties[1] = { ownerId: "p1", houses: 0, mortgaged: false };
  s.properties[5] = { ownerId: "p2", houses: 0, mortgaged: false };
  s = rules.applyAction(s, {
    type: "propose_trade",
    playerId: "p1",
    toPlayerId: "p2",
    giveTiles: [1],
    giveCash: 100,
    wantTiles: [5],
    wantCash: 0
  });
  assert.equal(s.phase, "trade");
  s = rules.applyAction(s, { type: "accept_trade", playerId: "p2" });
  assert.equal(s.properties[1].ownerId, "p2");
  assert.equal(s.properties[5].ownerId, "p1");
  assert.equal(s.players[0].cash, 1400);
  assert.equal(s.players[1].cash, 1600);
  assertConserved(s);
});

test("dai-gia-hem bankruptcy transfers assets to creditor and 2v2 team mode", () => {
  // 2-player bankruptcy -> last standing wins
  let s = rules.createState({}, P4.slice(0, 2));
  s.properties[35] = { ownerId: "p2", houses: 5, mortgaged: false }; // rent 1800
  s.properties[1] = { ownerId: "p1", houses: 0, mortgaged: false };
  s.bankCash += s.players[0].cash - 100;
  s.players[0].cash = 100;
  s.players[0].position = 33;
  s = rules.applyAction(s, { type: "roll", playerId: "p1" }, fixedDiceRng([1, 1])); // lands on 35
  assert.equal(s.phase, "debt");
  s = rules.applyAction(s, { type: "declare_bankruptcy", playerId: "p1" });
  assert.equal(rules.isGameOver(s), true);
  assert.equal(rules.getResult(s).winnerId, "p2");
  assert.equal(s.properties[1].ownerId, "p2");
  assertConserved(s);

  // 2v2 team mode: no rent between teammates (p1 & p3 are team 0)
  let t = rules.createState({ teamMode: true }, P4);
  t.properties[1] = { ownerId: "p3", houses: 0, mortgaged: false };
  t.currentPlayerId = "p1";
  t.players[0].position = 0;
  const cashBefore = t.players[0].cash;
  t.players[0].position = 35;
  t = rules.applyAction(t, { type: "roll", playerId: "p1" }, fixedDiceRng([1, 1])); // wraps to 1
  assert.equal(t.players[0].cash, cashBefore + 200); // +200 pass Go, 0 rent paid!
  assertConserved(t);
});

test("dai-gia-hem maxTurns picks richest player", () => {
  let s = rules.createState({ maxTurns: 2 }, P4.slice(0, 2));
  s.players[1].cash += 500;
  s.bankCash -= 500;
  s.phase = "post_roll";
  s = rules.applyAction(s, { type: "end_turn", playerId: "p1" });
  assert.equal(rules.isGameOver(s), true);
  assert.equal(rules.getResult(s).winnerId, "p2");
  assert.equal(rules.getResult(s).reason, "max-turns");
  assertConserved(s);
});
