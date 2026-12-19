const test = require("node:test");
const assert = require("node:assert/strict");
const registry = require("../engine/registry");
const {
  createRoomManager,
  STARTING_CHIPS,
  MAX_CHAT_MESSAGES
} = require("../engine/room-manager");

function createMockSecretGame() {
  return {
    meta: {
      slug: "__test-secret__",
      name: "Test Secret Game",
      minPlayers: 2,
      maxPlayers: 2,
      hasBot: true,
      playable: true,
      defaultConfig: { target: 2 }
    },
    rules: {
      createState(config, players) {
        return {
          players: players.map((p) => p.id),
          scores: Object.fromEntries(players.map((p) => [p.id, 0])),
          currentPlayerId: players[0].id,
          target: config.target || 2,
          _secretDeck: ["A♠", "K♥"],
          _hiddenByPlayer: Object.fromEntries(players.map((p, i) => [p.id, `secret-${i}`])),
          winnerId: null,
          isDraw: false
        };
      },
      getLegalActions(state, playerId) {
        if (state.winnerId || state.isDraw || state.currentPlayerId !== playerId) return [];
        return [
          { type: "score", playerId },
          { type: "draw", playerId }
        ];
      },
      applyAction(state, action) {
        if (state.currentPlayerId !== action.playerId) {
          throw new Error("Not your turn");
        }
        const next = structuredClone(state);
        if (action.type === "draw") {
          next.isDraw = true;
          next.currentPlayerId = null;
          return next;
        }
        if (action.type === "score") {
          next.scores[action.playerId] += 1;
          if (next.scores[action.playerId] >= next.target) {
            next.winnerId = action.playerId;
            next.currentPlayerId = null;
          } else {
            const idx = next.players.indexOf(action.playerId);
            next.currentPlayerId = next.players[(idx + 1) % next.players.length];
          }
          return next;
        }
        throw new Error("Unknown action");
      },
      isGameOver(state) {
        return Boolean(state.winnerId || state.isDraw);
      },
      getResult(state) {
        if (!state.winnerId && !state.isDraw) return null;
        return {
          winnerId: state.winnerId,
          winners: state.winnerId ? [state.winnerId] : [],
          isDraw: state.isDraw,
          reason: state.isDraw ? "mutual_draw" : "target_reached",
          rankings: state.winnerId
            ? [state.winnerId, ...state.players.filter((id) => id !== state.winnerId)]
            : state.players.slice()
        };
      },
      getPlayerView(state, playerId) {
        const view = structuredClone(state);
        delete view._secretDeck;
        view.mySecret = playerId ? state._hiddenByPlayer[playerId] : null;
        view.viewerId = playerId;
        return view;
      }
    },
    bot: {
      chooseAction(state, playerId) {
        return { type: "score", playerId };
      }
    }
  };
}

const TEST_SLUG = "__test-secret__";

test.before(() => {
  registry.registerGame(TEST_SLUG, createMockSecretGame());
});

test.after(() => {
  registry.unregisterGame(TEST_SLUG);
});

test("room lifecycle, chips settlement, and rematch", () => {
  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const created = rm.createRoom({
      gameSlug: TEST_SLUG,
      hostName: "An",
      bet: 100,
      turnSeconds: 30,
      config: { target: 2 }
    });
    assert.equal(created.room.code.length, 5);
    assert.equal(created.view.players[0].chips, STARTING_CHIPS);

    const joined = rm.joinRoom(created.room.code, { name: "Bình" });
    assert.equal(joined.reconnected, false);
    assert.equal(joined.view.players.length, 2);

    // Non-host cannot start
    assert.throws(() => rm.startGame(created.room.code, joined.playerToken));

    // Cannot start before guest is ready
    assert.throws(() => rm.startGame(created.room.code, created.playerToken));

    rm.toggleReady(created.room.code, joined.playerToken, true);
    const started = rm.startGame(created.room.code, created.playerToken);
    assert.equal(started.status, "playing");
    assert.equal(started.pot, 200);
    assert.equal(started.players[0].chips, 900);
    assert.equal(started.players[1].chips, 900);

    // Play to completion: host wins
    rm.submitAction(created.room.code, created.playerToken, { type: "score" });
    rm.submitAction(created.room.code, joined.playerToken, { type: "score" });
    const finished = rm.submitAction(created.room.code, created.playerToken, { type: "score" });

    assert.equal(finished.status, "finished");
    assert.equal(finished.result.winnerId, created.playerId);
    assert.equal(finished.players[0].chips, 1100);
    assert.equal(finished.players[1].chips, 900);

    // Rematch resets round and deducts bet again
    const rematched = rm.rematch(created.room.code, joined.playerToken);
    assert.equal(rematched.status, "playing");
    assert.equal(rematched.pot, 200);
    assert.equal(rematched.players[0].chips, 1000);
    assert.equal(rematched.players[1].chips, 800);
  } finally {
    rm.destroy();
  }
});

test("draw refunds bets cleanly", () => {
  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const host = rm.createRoom({ gameSlug: TEST_SLUG, hostName: "An", bet: 150 });
    const guest = rm.joinRoom(host.room.code, { name: "Bình" });
    rm.toggleReady(host.room.code, guest.playerToken, true);
    rm.startGame(host.room.code, host.playerToken);

    const finished = rm.submitAction(host.room.code, host.playerToken, { type: "draw" });
    assert.equal(finished.status, "finished");
    assert.equal(finished.result.isDraw, true);
    assert.equal(finished.players[0].chips, STARTING_CHIPS);
    assert.equal(finished.players[1].chips, STARTING_CHIPS);
  } finally {
    rm.destroy();
  }
});

test("hidden-info stripping, spectator view filtering, and token secrecy", () => {
  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const host = rm.createRoom({ gameSlug: TEST_SLUG, hostName: "An" });
    const guest = rm.joinRoom(host.room.code, { name: "Bình" });
    const spec = rm.joinRoom(host.room.code, { name: "Khán giả", role: "spectator" });
    rm.toggleReady(host.room.code, guest.playerToken, true);
    rm.startGame(host.room.code, host.playerToken);

    const hostView = rm.getRoomByToken(host.room.code, host.playerToken);
    const guestView = rm.getRoomByToken(host.room.code, guest.playerToken);
    const specView = rm.getRoomByToken(host.room.code, spec.playerToken);

    // No tokens ever leaked in players list
    for (const p of hostView.players) {
      assert.equal("token" in p, false);
    }

    // All underscore-prefixed keys stripped from gameView
    for (const view of [hostView, guestView, specView]) {
      assert.equal("_secretDeck" in view.gameView, false);
      assert.equal("_hiddenByPlayer" in view.gameView, false);
    }

    // Viewer IDs and legal actions properly scoped
    assert.equal(hostView.gameView.viewerId, host.playerId);
    assert.equal(hostView.gameView.mySecret, "secret-0");
    assert.equal(hostView.legalActions.length > 0, true);

    assert.equal(guestView.gameView.viewerId, guest.playerId);
    assert.equal(guestView.gameView.mySecret, "secret-1");
    assert.deepEqual(guestView.legalActions, []);

    assert.equal(specView.isSpectator, true);
    assert.equal(specView.gameView.viewerId, null);
    assert.equal(specView.gameView.mySecret, null);
    assert.deepEqual(specView.legalActions, []);
  } finally {
    rm.destroy();
  }
});

test("reconnect by playerToken preserves seat and state", () => {
  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const host = rm.createRoom({ gameSlug: TEST_SLUG, hostName: "An" });
    const guest = rm.joinRoom(host.room.code, { name: "Bình" });
    rm.toggleReady(host.room.code, guest.playerToken, true);
    rm.startGame(host.room.code, host.playerToken);

    rm.leaveRoom(host.room.code, guest.playerToken);
    const afterLeave = rm.getRoomByToken(host.room.code, host.playerToken);
    assert.equal(afterLeave.players[1].connected, false);

    const rejoined = rm.joinRoom(host.room.code, { playerToken: guest.playerToken });
    assert.equal(rejoined.reconnected, true);
    assert.equal(rejoined.playerId, guest.playerId);
    assert.equal(rejoined.view.players[1].connected, true);
  } finally {
    rm.destroy();
  }
});

test("illegal actions and out-of-turn moves are rejected", () => {
  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const host = rm.createRoom({ gameSlug: TEST_SLUG, hostName: "An" });
    const guest = rm.joinRoom(host.room.code, { name: "Bình" });
    rm.toggleReady(host.room.code, guest.playerToken, true);
    rm.startGame(host.room.code, host.playerToken);

    // Out of turn
    assert.throws(
      () => rm.submitAction(host.room.code, guest.playerToken, { type: "score" }),
      /Chưa tới lượt/
    );

    // Unknown action
    assert.throws(
      () => rm.submitAction(host.room.code, host.playerToken, { type: "cheat" }),
      /không hợp lệ/
    );

    // Invalid token
    assert.throws(
      () => rm.submitAction(host.room.code, "bad-token", { type: "score" }),
      /Không có quyền/
    );
  } finally {
    rm.destroy();
  }
});

test("turn clock timeout auto-plays a legal action", () => {
  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const host = rm.createRoom({ gameSlug: TEST_SLUG, hostName: "An", turnSeconds: 5 });
    const guest = rm.joinRoom(host.room.code, { name: "Bình" });
    rm.toggleReady(host.room.code, guest.playerToken, true);
    rm.startGame(host.room.code, host.playerToken);

    const acted = rm.handleTimeout(host.room.code);
    assert.equal(acted, true);
    const view = rm.getRoomByToken(host.room.code, host.playerToken);
    assert.equal(view.turnCount, 1);
    assert.equal(view.currentPlayerId, guest.playerId);
  } finally {
    rm.destroy();
  }
});

test("pass-and-play allows host to submit current player moves", () => {
  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const host = rm.createRoom({
      gameSlug: TEST_SLUG,
      hostName: "Máy chung 1",
      passAndPlay: true
    });
    const guest = rm.joinRoom(host.room.code, { name: "Máy chung 2" });
    rm.startGame(host.room.code, host.playerToken);

    rm.submitAction(host.room.code, host.playerToken, { type: "score" });
    const afterGuestTurn = rm.submitAction(host.room.code, host.playerToken, { type: "score" });
    assert.equal(afterGuestTurn.turnCount, 2);
    assert.equal(afterGuestTurn.gameView.scores[host.playerId], 1);
    assert.equal(afterGuestTurn.gameView.scores[guest.playerId], 1);
  } finally {
    rm.destroy();
  }
});

test("bot management and emoji chat ring buffer", () => {
  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const host = rm.createRoom({ gameSlug: TEST_SLUG, hostName: "An" });
    const added = rm.addBot(host.room.code, host.playerToken, { level: "hard" });
    assert.equal(added.view.players.length, 2);
    assert.equal(added.view.players[1].isBot, true);

    rm.startGame(host.room.code, host.playerToken);
    rm.submitAction(host.room.code, host.playerToken, { type: "score" });
    const stepped = rm.stepBot(host.room.code);
    assert.equal(stepped, true);

    for (let i = 0; i < MAX_CHAT_MESSAGES + 10; i += 1) {
      rm.sendChat(host.room.code, host.playerToken, `🔥 ${i}`);
    }
    const view = rm.getRoomByToken(host.room.code, host.playerToken);
    assert.equal(view.chat.length, MAX_CHAT_MESSAGES);
    assert.equal(view.chat[view.chat.length - 1].text, `🔥 ${MAX_CHAT_MESSAGES + 9}`);
  } finally {
    rm.destroy();
  }
});

test("chess clock countdown, increment, and timeout loss", () => {
  let fakeNow = 100000;
  const rm = createRoomManager({
    enableTimers: false,
    autoBots: false,
    now: () => fakeNow
  });
  try {
    const host = rm.createRoom({
      gameSlug: TEST_SLUG,
      hostName: "An",
      clockPreset: "10+5"
    });
    const guest = rm.joinRoom(host.room.code, { name: "Bình" });
    rm.toggleReady(host.room.code, guest.playerToken, true);
    const started = rm.startGame(host.room.code, host.playerToken);

    assert.equal(started.clockPreset, "10+5");
    assert.equal(started.clocks[host.playerId], 600000);
    assert.equal(started.clocks[guest.playerId], 600000);

    // Host thinks for 12s then moves -> -12s + 5s increment = 593s
    fakeNow += 12000;
    const afterMove = rm.submitAction(host.room.code, host.playerToken, { type: "score" });
    assert.equal(afterMove.clocks[host.playerId], 593000);
    assert.equal(afterMove.clocks[guest.playerId], 600000);

    // Guest thinks for 20s -> snapshot reflects live countdown
    fakeNow += 20000;
    const reloaded = rm.getRoomByToken(host.room.code, guest.playerToken);
    assert.equal(reloaded.clocks[guest.playerId], 580000);

    // Guest runs out of time -> host wins
    fakeNow += 581000;
    const timedOut = rm.handleTimeout(host.room.code);
    assert.equal(timedOut, true);
    const finalView = rm.getRoomByToken(host.room.code, host.playerToken);
    assert.equal(finalView.status, "finished");
    assert.equal(finalView.result.winnerId, host.playerId);
    assert.equal(finalView.result.reason, "Hết giờ");
    assert.equal(finalView.clocks[guest.playerId], 0);
  } finally {
    rm.destroy();
  }
});

test("resign and mutual draw offer/decline/accept", () => {
  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const host = rm.createRoom({ gameSlug: TEST_SLUG, hostName: "An", bet: 50 });
    const guest = rm.joinRoom(host.room.code, { name: "Bình" });
    rm.toggleReady(host.room.code, guest.playerToken, true);
    rm.startGame(host.room.code, host.playerToken);

    // Resign
    const resigned = rm.resign(host.room.code, guest.playerToken);
    assert.equal(resigned.status, "finished");
    assert.equal(resigned.result.winnerId, host.playerId);
    assert.equal(resigned.result.reason, "Đối thủ xin thua");
    assert.equal(resigned.players[0].chips, 1050);

    // Rematch -> mutual draw
    rm.rematch(host.room.code, host.playerToken);
    const offered = rm.sendOffer(host.room.code, host.playerToken, {
      type: "draw",
      decision: "offer"
    });
    assert.equal(offered.pendingDraw.by, host.playerId);

    const declined = rm.sendOffer(host.room.code, guest.playerToken, {
      type: "draw",
      decision: "decline"
    });
    assert.equal(declined.pendingDraw, null);
    assert.equal(declined.status, "playing");

    rm.sendOffer(host.room.code, host.playerToken, { type: "draw", decision: "offer" });
    const drawn = rm.sendOffer(host.room.code, guest.playerToken, {
      type: "draw",
      decision: "accept"
    });
    assert.equal(drawn.status, "finished");
    assert.equal(drawn.result.isDraw, true);
    assert.equal(drawn.result.reason, "Hai bên đồng ý hòa");
  } finally {
    rm.destroy();
  }
});

test("mutual undo requires opponent agreement and reload preserves history/state", () => {
  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const host = rm.createRoom({ gameSlug: TEST_SLUG, hostName: "An", config: { target: 3 } });
    const guest = rm.joinRoom(host.room.code, { name: "Bình" });
    rm.toggleReady(host.room.code, guest.playerToken, true);
    rm.startGame(host.room.code, host.playerToken);

    rm.submitAction(host.room.code, host.playerToken, { type: "score" });
    const offered = rm.sendOffer(host.room.code, host.playerToken, {
      type: "undo",
      decision: "offer"
    });
    // Still at turnCount 1 until opponent agrees
    assert.equal(offered.turnCount, 1);
    assert.equal(offered.pendingUndo.by, host.playerId);

    // Requester cannot self-accept
    assert.throws(() =>
      rm.sendOffer(host.room.code, host.playerToken, { type: "undo", decision: "accept" })
    );

    // Reload view has initialView & moveHistory
    const reloaded = rm.getRoomByToken(host.room.code, guest.playerToken);
    assert.ok(reloaded.initialView);
    assert.equal(reloaded.moveHistory.length, 1);
    assert.equal(reloaded.moveHistory[0].playerId, host.playerId);
    assert.equal("_secretDeck" in reloaded.initialView, false);

    // Opponent accepts undo -> reverts to turn 0
    const undone = rm.sendOffer(host.room.code, guest.playerToken, {
      type: "undo",
      decision: "accept"
    });
    assert.equal(undone.turnCount, 0);
    assert.equal(undone.moveHistory.length, 0);
    assert.equal(undone.pendingUndo, null);
    assert.equal(undone.currentPlayerId, host.playerId);
    assert.equal(undone.gameView.scores[host.playerId], 0);
  } finally {
    rm.destroy();
  }
});

test("bot receives sanitized playerView (no hidden state)", () => {
  const CardDeck = require("../games/_shared/cards/deck.js");
  const slug = "__test-bot-view__";
  let receivedState = null;

  registry.registerGame(slug, {
    meta: {
      slug,
      name: "Bot View Check",
      minPlayers: 2,
      maxPlayers: 2,
      hasBot: true,
      playable: true,
      usesCustomChips: true
    },
    rules: {
      createState(_cfg, players) {
        return {
          players: players.map((p) => p.id),
          currentPlayerId: players[1].id,
          _secretDeck: ["2H", "AS"],
          hands: { [players[0].id]: ["3S"], [players[1].id]: ["4C"] },
          done: false
        };
      },
      getLegalActions(state, playerId) {
        if (state.done || state.currentPlayerId !== playerId) return [];
        return [
          { type: "play", playerId },
          { type: "pass", playerId }
        ];
      },
      applyAction(state, action) {
        const next = structuredClone(state);
        if (action.type === "pass") {
          const idx = next.players.indexOf(action.playerId);
          next.currentPlayerId = next.players[(idx + 1) % next.players.length];
          return next;
        }
        next.done = true;
        next.currentPlayerId = null;
        next.winnerId = action.playerId;
        return next;
      },
      isGameOver: (s) => s.done,
      getResult(s) {
        if (!s.done) return null;
        const loser = s.players.find((id) => id !== s.winnerId);
        return {
          winnerId: s.winnerId,
          winners: [s.winnerId],
          isDraw: false,
          reason: "won",
          rankings: [s.winnerId, loser],
          chipDeltas: { [s.winnerId]: 1500, [loser]: -1500 }
        };
      },
      getPlayerView(s, viewerId) {
        return {
          players: s.players.slice(),
          currentPlayerId: s.currentPlayerId,
          myHand: viewerId ? s.hands[viewerId].slice() : [],
          viewerId
        };
      }
    },
    bot: {
      chooseAction(viewState, playerId) {
        receivedState = viewState;
        return { type: "play", playerId };
      }
    }
  });

  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const deck = CardDeck.createDeck();
    assert.equal(deck.length, 52);
    const shuffled = CardDeck.cryptoShuffle(deck);
    assert.equal(shuffled.length, 52);

    const host = rm.createRoom({ gameSlug: slug, hostName: "An" });
    rm.addBot(host.room.code, host.playerToken, { level: "hard" });
    rm.startGame(host.room.code, host.playerToken);

    const stepped = rm.stepBot(host.room.code);
    assert.equal(stepped, true);
    assert.ok(receivedState);
    assert.equal("_secretDeck" in receivedState, false);
    assert.equal("hands" in receivedState, false);
    assert.deepEqual(receivedState.myHand, ["4C"]);

    // Verify zero-sum custom chip settlement clamped to 1000 (host had 1000, bot had 1000)
    const view = rm.getRoomByToken(host.room.code, host.playerToken);
    assert.equal(view.status, "finished");
    const hostChips = view.players[0].chips;
    const botChips = view.players[1].chips;
    assert.equal(hostChips, 0);
    assert.equal(botChips, 2000);
    assert.equal(hostChips + botChips, 2000);

    // Verify free daily chip refill (only when < 200, max 3/day)
    const r1 = rm.claimFreeChips(host.room.code, host.playerToken);
    assert.equal(r1.chips, 1000);
    assert.equal(r1.remainingClaims, 2);
    assert.throws(() => rm.claimFreeChips(host.room.code, host.playerToken));
  } finally {
    rm.destroy();
    registry.unregisterGame(slug);
  }
});

test("timeout prefers pass action when available", () => {
  const slug = "__test-timeout-pass__";
  registry.registerGame(slug, {
    meta: { slug, name: "Timeout Pass", minPlayers: 2, maxPlayers: 2, hasBot: false, playable: true },
    rules: {
      createState: (_cfg, players) => ({
        players: players.map((p) => p.id),
        currentPlayerId: players[0].id,
        lastActionType: null,
        done: false
      }),
      getLegalActions: (s, pid) =>
        s.currentPlayerId === pid
          ? [
              { type: "play", playerId: pid },
              { type: "pass", playerId: pid }
            ]
          : [],
      applyAction(s, act) {
        const next = structuredClone(s);
        next.lastActionType = act.type;
        const idx = next.players.indexOf(act.playerId);
        next.currentPlayerId = next.players[(idx + 1) % next.players.length];
        return next;
      },
      isGameOver: () => false,
      getResult: () => null,
      getPlayerView: (s, viewerId) => Object.assign({}, s, { viewerId })
    }
  });

  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const host = rm.createRoom({ gameSlug: slug, hostName: "An" });
    const guest = rm.joinRoom(host.room.code, { name: "Bình" });
    rm.toggleReady(host.room.code, guest.playerToken, true);
    rm.startGame(host.room.code, host.playerToken);

    rm.handleTimeout(host.room.code);
    const view = rm.getRoomByToken(host.room.code, host.playerToken);
    assert.equal(view.gameView.lastActionType, "pass");
    assert.equal(view.currentPlayerId, guest.playerId);
  } finally {
    rm.destroy();
    registry.unregisterGame(slug);
  }
});

test("host failover elects next connected human and restores snapshot", () => {
  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const host = rm.createRoom({ gameSlug: TEST_SLUG, hostName: "An" });
    const guest = rm.joinRoom(host.room.code, { name: "Bình" });
    rm.toggleReady(host.room.code, guest.playerToken, true);
    const started = rm.startGame(host.room.code, host.playerToken);
    const v0 = started.stateVersion;

    // Simulate server losing in-memory state before failover recovery
    const internalRoom = rm._getRoom(host.room.code);
    const fullSnap = structuredClone(internalRoom.state);
    internalRoom.state = null;

    rm.markDisconnected(host.room.code, host.playerId);
    const elected = rm.electNewHost(host.room.code, guest.playerToken, {
      stateSnapshot: fullSnap,
      stateVersion: v0 + 2
    });
    assert.equal(elected.hostId, guest.playerId);
    assert.equal(elected.players.find((p) => p.id === guest.playerId).isHost, true);
    assert.ok(elected.stateVersion > v0 + 2);
    assert.equal(elected.status, "playing");
  } finally {
    rm.destroy();
  }
});

test("host failover cancels unrecoverable room with Ván bị hủy", () => {
  const rm = createRoomManager({ enableTimers: false, autoBots: false });
  try {
    const host = rm.createRoom({ gameSlug: TEST_SLUG, hostName: "An" });
    const guest = rm.joinRoom(host.room.code, { name: "Bình" });
    rm.toggleReady(host.room.code, guest.playerToken, true);
    rm.startGame(host.room.code, host.playerToken);

    const cancelled = rm.electNewHost(host.room.code, guest.playerToken, {
      cancelRoom: true
    });
    assert.equal(cancelled.status, "cancelled");
    assert.equal(cancelled.result.reason, "Ván bị hủy");
  } finally {
    rm.destroy();
  }
});

test("60s disconnect triggers temp-bot takeover and human reconnect clears it", () => {
  let fakeNow = 50000;
  const rm = createRoomManager({
    enableTimers: false,
    autoBots: false,
    disconnectGraceMs: 60000,
    now: () => fakeNow
  });
  try {
    const host = rm.createRoom({ gameSlug: TEST_SLUG, hostName: "An", config: { target: 3 } });
    const guest = rm.joinRoom(host.room.code, { name: "Bình" });
    rm.toggleReady(host.room.code, guest.playerToken, true);
    rm.startGame(host.room.code, host.playerToken);

    rm.markDisconnected(host.room.code, host.playerId);

    // Before 60s grace window: NOT a temp bot yet
    fakeNow += 30000;
    assert.equal(rm.checkDisconnectTakeovers(host.room.code), 0);
    assert.equal(rm.stepBot(host.room.code), false);

    // At 60s: temp-bot takes over and plays move
    fakeNow += 30000;
    assert.equal(rm.checkDisconnectTakeovers(host.room.code), 1);
    let view = rm.getRoomByToken(host.room.code, guest.playerToken);
    assert.equal(view.players[0].tempBot, true);
    assert.equal(view.players[0].botLevel, "medium");

    assert.equal(rm.stepBot(host.room.code), true);
    view = rm.getRoomByToken(host.room.code, guest.playerToken);
    assert.equal(view.turnCount, 1);

    // Human reconnects -> tempBot cleared
    const rejoined = rm.joinRoom(host.room.code, { playerToken: host.playerToken });
    assert.equal(rejoined.reconnected, true);
    assert.equal(rejoined.view.players[0].tempBot, false);
    assert.equal(rejoined.view.players[0].connected, true);
  } finally {
    rm.destroy();
  }
});
