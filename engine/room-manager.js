const crypto = require("node:crypto");
const defaultRegistry = require("./registry");
const CardChips = require("../games/_shared/cards/chips.js");

const STARTING_CHIPS = 1000;
const DAILY_REFILL_AMOUNT = CardChips.DAILY_REFILL_AMOUNT || 1000;
const DAILY_REFILL_THRESHOLD = CardChips.DAILY_REFILL_THRESHOLD || 200;
const DAILY_REFILL_MAX = CardChips.DAILY_REFILL_MAX || 3;
const DEFAULT_TURN_SECONDS = 30;
const MAX_CHAT_MESSAGES = 50;
const CLOCK_PRESETS = {
  unlimited: null,
  "5+0": { baseMs: 5 * 60 * 1000, incMs: 0 },
  "10+0": { baseMs: 10 * 60 * 1000, incMs: 0 },
  "10+5": { baseMs: 10 * 60 * 1000, incMs: 5 * 1000 }
};
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BOT_NAMES = ["Bot Tí", "Bot Tèo", "Bot Mít", "Bot Béo", "Bot Còi", "Bot Bông"];

function httpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function randomToken() {
  return crypto.randomBytes(16).toString("hex");
}

function makeId(prefix = "p") {
  return `${prefix}_${crypto.randomBytes(5).toString("hex")}`;
}

function makeRoomCode(existing = new Set()) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let code = "";
    for (let i = 0; i < 5; i += 1) {
      code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
    }
    if (!existing.has(code)) return code;
  }
  throw new Error("Unable to generate unique room code.");
}

function sanitizeName(name, fallback = "Khách hẻm") {
  const trimmed = String(name || "").trim().slice(0, 24);
  return trimmed || fallback;
}

function stripPrivateKeys(value) {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(stripPrivateKeys);
  const out = {};
  for (const key of Object.keys(value)) {
    if (key.startsWith("_")) continue;
    out[key] = stripPrivateKeys(value[key]);
  }
  return out;
}

function getCurrentPlayerId(state, roomPlayers) {
  if (!state || typeof state !== "object") return null;
  if (typeof state.currentPlayerId === "string") return state.currentPlayerId;
  if (typeof state.turnPlayerId === "string") return state.turnPlayerId;
  if (typeof state.currentPlayer === "string") return state.currentPlayer;
  if (typeof state.currentPlayerIndex === "number") {
    const list = Array.isArray(state.players) ? state.players : roomPlayers;
    const p = list && list[state.currentPlayerIndex];
    return p ? (typeof p === "string" ? p : p.id) : null;
  }
  if (typeof state.currentTurn === "number") {
    const list = Array.isArray(state.players) ? state.players : roomPlayers;
    const p = list && list[state.currentTurn];
    return p ? (typeof p === "string" ? p : p.id) : null;
  }
  return null;
}

function actionsMatch(candidate, legal) {
  if (!candidate || !legal) return false;
  if (typeof candidate !== "object" || typeof legal !== "object") {
    return candidate === legal;
  }
  const legalKeys = Object.keys(legal);
  for (const key of legalKeys) {
    if (JSON.stringify(candidate[key]) !== JSON.stringify(legal[key])) {
      return false;
    }
  }
  return true;
}

class RoomManager {
  constructor(options = {}) {
    this.registry = options.registry || defaultRegistry;
    this.rng = typeof options.rng === "function" ? options.rng : Math.random;
    this.now = typeof options.now === "function" ? options.now : Date.now;
    this.autoBots = options.autoBots !== false;
    this.hasBotDelayOverride = typeof options.botDelayMs === "number";
    this.botDelayMs = this.hasBotDelayOverride ? options.botDelayMs : 450;
    this.disconnectGraceMs =
      typeof options.disconnectGraceMs === "number" ? options.disconnectGraceMs : 60000;
    this.enableTimers = options.enableTimers !== false;
    this.rooms = new Map();
    this.listeners = new Map();
    this.turnTimers = new Map();
    this.botTimers = new Map();
    this.disconnectTimers = new Map();
    this.refillLog = new Map();
  }

  _getRoom(code) {
    const normalized = String(code || "").trim().toUpperCase();
    const room = this.rooms.get(normalized);
    if (!room) throw httpError("Không tìm thấy phòng.", 404);
    return room;
  }

  _findPlayerByToken(room, token) {
    if (!token) return null;
    return room.players.find((p) => p.token === token) || null;
  }

  _findSpectatorByToken(room, token) {
    if (!token) return null;
    return room.spectators.find((s) => s.token === token) || null;
  }

  _resolveActor(room, token) {
    const player = this._findPlayerByToken(room, token);
    if (player) return { kind: "player", actor: player };
    const spectator = this._findSpectatorByToken(room, token);
    if (spectator) return { kind: "spectator", actor: spectator };
    return null;
  }

  _clearTurnTimer(code) {
    const t = this.turnTimers.get(code);
    if (t) {
      clearTimeout(t);
      this.turnTimers.delete(code);
    }
  }

  _clearBotTimer(code) {
    const t = this.botTimers.get(code);
    if (t) {
      clearTimeout(t);
      this.botTimers.delete(code);
    }
  }

  _clearDisconnectTimer(key) {
    const t = this.disconnectTimers.get(key);
    if (t) {
      clearTimeout(t);
      this.disconnectTimers.delete(key);
    }
  }

  _clearRoomTimers(code) {
    this._clearTurnTimer(code);
    this._clearBotTimer(code);
    for (const key of Array.from(this.disconnectTimers.keys())) {
      if (key.startsWith(`${code}:`)) this._clearDisconnectTimer(key);
    }
  }

  _scheduleTurnTimer(room) {
    this._clearTurnTimer(room.code);
    if (!this.enableTimers || room.status !== "playing") return;
    let delay;
    if (this._hasChessClock(room)) {
      const currentId = getCurrentPlayerId(room.state, room.players);
      const remaining = currentId && room.clocks ? room.clocks[currentId] : null;
      if (typeof remaining !== "number") return;
      delay = Math.max(0, remaining);
    } else {
      if (!room.turnDeadline) return;
      delay = Math.max(0, room.turnDeadline - this.now());
    }
    const timer = setTimeout(() => {
      this.turnTimers.delete(room.code);
      try {
        this.handleTimeout(room.code);
      } catch (_err) {
        // Room may have finished or been removed.
      }
    }, delay);
    if (typeof timer.unref === "function") timer.unref();
    this.turnTimers.set(room.code, timer);
  }

  _hasChessClock(room) {
    return Boolean(room.clockPreset && room.clockPreset !== "unlimited" && CLOCK_PRESETS[room.clockPreset]);
  }

  _syncClockElapsed(room, deductFromId = null) {
    if (!this._hasChessClock(room) || room.status !== "playing" || !room.clocks) return;
    const now = this.now();
    if (!room.lastClockTickAt) {
      room.lastClockTickAt = now;
      return;
    }
    const activeId = deductFromId || getCurrentPlayerId(room.state, room.players);
    const elapsed = Math.max(0, now - room.lastClockTickAt);
    room.lastClockTickAt = now;
    if (activeId && typeof room.clocks[activeId] === "number") {
      room.clocks[activeId] = Math.max(0, room.clocks[activeId] - elapsed);
    }
  }

  _snapshotClocksForView(room) {
    if (!this._hasChessClock(room) || !room.clocks) return null;
    const copy = Object.assign({}, room.clocks);
    if (room.status === "playing" && room.lastClockTickAt) {
      const activeId = getCurrentPlayerId(room.state, room.players);
      if (activeId && typeof copy[activeId] === "number") {
        const elapsed = Math.max(0, this.now() - room.lastClockTickAt);
        copy[activeId] = Math.max(0, copy[activeId] - elapsed);
      }
    }
    return copy;
  }

  _cloneState(state) {
    if (state === null || state === undefined) return null;
    return JSON.parse(JSON.stringify(state));
  }

  _formatMoveNotation(mod, prevState, action) {
    try {
      if (mod && mod.rules && typeof mod.rules.formatMove === "function") {
        const text = mod.rules.formatMove(prevState, action);
        if (text) return String(text);
      }
    } catch (_err) {
      // Fallback below.
    }
    if (!action || typeof action !== "object") return String(action || "");
    if (typeof action.fromRow === "number" && typeof action.toRow === "number") {
      return `${action.fromRow},${action.fromCol}→${action.toRow},${action.toCol}`;
    }
    if (typeof action.row === "number" && typeof action.col === "number") {
      return `(${action.row},${action.col})`;
    }
    return action.type || "move";
  }

  _scheduleBotTurn(room) {
    this._clearBotTimer(room.code);
    if (!this.autoBots || room.status !== "playing" || !room.state) return;
    const currentId = getCurrentPlayerId(room.state, room.players);
    if (!currentId) return;
    const player = room.players.find((p) => p.id === currentId);
    if (!player || (!player.isBot && !player.tempBot)) return;

    let delay = this.botDelayMs;
    if (!this.hasBotDelayOverride) {
      const mod = this.registry.getGame(room.gameSlug);
      if (mod && mod.bot && typeof mod.bot.getBotDelayMs === "function") {
        try {
          const level = player.tempBot ? "medium" : player.botLevel || "medium";
          const suggested = Number(mod.bot.getBotDelayMs(level));
          if (Number.isFinite(suggested) && suggested >= 0) delay = suggested;
        } catch (_err) {
          // Use default delay.
        }
      }
    }

    const timer = setTimeout(() => {
      this.botTimers.delete(room.code);
      try {
        this.stepBot(room.code);
      } catch (_err) {
        // Ignore stale bot timer errors.
      }
    }, Math.max(0, delay));
    if (typeof timer.unref === "function") timer.unref();
    this.botTimers.set(room.code, timer);
  }

  _emit(room) {
    const subs = this.listeners.get(room.code);
    if (!subs || subs.size === 0) return;
    for (const fn of subs) {
      try {
        fn(room);
      } catch (_err) {
        // Don't break other subscribers.
      }
    }
  }

  subscribe(code, fn) {
    const normalized = String(code || "").trim().toUpperCase();
    if (!this.listeners.has(normalized)) {
      this.listeners.set(normalized, new Set());
    }
    const subs = this.listeners.get(normalized);
    subs.add(fn);
    return () => {
      subs.delete(fn);
      if (subs.size === 0) this.listeners.delete(normalized);
    };
  }

  createRoom(opts = {}) {
    const gameSlug = String(opts.gameSlug || "").trim();
    const mod = this.registry.getGame(gameSlug);
    if (!mod) throw httpError(`Không hỗ trợ game "${gameSlug}".`, 400);

    const bet = opts.bet === undefined ? 0 : Math.floor(Number(opts.bet));
    if (!Number.isFinite(bet) || bet < 0) {
      throw httpError("Mức cược phải >= 0.", 400);
    }
    if (bet > STARTING_CHIPS) {
      throw httpError(`Mức cược không được vượt quá ${STARTING_CHIPS} xu ảo.`, 400);
    }

    const turnSeconds =
      opts.turnSeconds === undefined ? DEFAULT_TURN_SECONDS : Number(opts.turnSeconds);
    if (!Number.isFinite(turnSeconds) || turnSeconds < 5) {
      throw httpError("Thời gian mỗi lượt phải >= 5 giây.", 400);
    }

    const code = makeRoomCode(new Set(this.rooms.keys()));
    const hostId = makeId("p");
    const hostToken = randomToken();
    const hostName = sanitizeName(opts.hostName || opts.name, "Chủ phòng");
    const config = Object.assign({}, mod.meta.defaultConfig || {}, opts.config || {});
    const passAndPlay = Boolean(opts.passAndPlay);
    const password = typeof opts.password === "string" ? opts.password.trim() : "";
    const rawPreset = typeof opts.clockPreset === "string" ? opts.clockPreset.trim() : "unlimited";
    const clockPreset = Object.prototype.hasOwnProperty.call(CLOCK_PRESETS, rawPreset)
      ? rawPreset
      : "unlimited";

    const room = {
      code,
      gameSlug,
      gameName: mod.meta.name,
      status: "waiting",
      config,
      bet,
      pot: 0,
      settled: false,
      roundNumber: 1,
      stateVersion: 0,
      clockPreset,
      clocks: null,
      lastClockTickAt: null,
      turnSeconds,
      turnDeadline: null,
      turnCount: 0,
      passAndPlay,
      password,
      hostId,
      players: [
        {
          id: hostId,
          token: hostToken,
          name: hostName,
          isBot: false,
          tempBot: false,
          botLevel: null,
          isHost: true,
          ready: true,
          connected: true,
          disconnectedAt: null,
          chips: STARTING_CHIPS
        }
      ],
      spectators: [],
      state: null,
      initialState: null,
      history: [],
      pendingDraw: null,
      pendingUndo: null,
      result: null,
      chat: [],
      createdAt: this.now(),
      startedAt: null,
      finishedAt: null
    };

    this.rooms.set(code, room);
    this._emit(room);
    return {
      room,
      playerId: hostId,
      playerToken: hostToken,
      role: "player",
      view: this.getRoomView(room, hostId)
    };
  }

  joinRoom(code, opts = {}) {
    const room = this._getRoom(code);
    const mod = this.registry.getGame(room.gameSlug);
    const token = opts.playerToken || opts.token;

    if (token) {
      const existingPlayer = this._findPlayerByToken(room, token);
      if (existingPlayer) {
        existingPlayer.connected = true;
        existingPlayer.disconnectedAt = null;
        existingPlayer.tempBot = false;
        this._clearDisconnectTimer(`${room.code}:${existingPlayer.id}`);
        if (opts.name && String(opts.name).trim()) {
          existingPlayer.name = sanitizeName(opts.name, existingPlayer.name);
        }
        this._emit(room);
        return {
          room,
          playerId: existingPlayer.id,
          playerToken: existingPlayer.token,
          role: "player",
          reconnected: true,
          view: this.getRoomView(room, existingPlayer.id)
        };
      }
      const existingSpec = this._findSpectatorByToken(room, token);
      if (existingSpec) {
        existingSpec.connected = true;
        this._emit(room);
        return {
          room,
          playerId: null,
          playerToken: existingSpec.token,
          role: "spectator",
          reconnected: true,
          view: this.getRoomView(room, null)
        };
      }
    }

    if (room.password && opts.password !== room.password) {
      throw httpError("Mật khẩu phòng chưa đúng.", 403);
    }

    if (opts.role === "spectator") {
      const spec = {
        id: makeId("s"),
        token: randomToken(),
        name: sanitizeName(opts.name, "Khán giả"),
        connected: true
      };
      room.spectators.push(spec);
      this._emit(room);
      return {
        room,
        playerId: null,
        playerToken: spec.token,
        role: "spectator",
        reconnected: false,
        view: this.getRoomView(room, null)
      };
    }

    if (room.status !== "waiting") {
      throw httpError("Phòng đang chơi, bạn có thể vào xem.", 409);
    }
    if (room.players.length >= mod.meta.maxPlayers) {
      throw httpError("Phòng đã đủ người.", 409);
    }
    if (room.bet > STARTING_CHIPS) {
      throw httpError("Không đủ xu ảo để vào phòng.", 400);
    }

    const player = {
      id: makeId("p"),
      token: randomToken(),
      name: sanitizeName(opts.name, `Khách ${room.players.length + 1}`),
      isBot: false,
      tempBot: false,
      botLevel: null,
      isHost: false,
      ready: room.passAndPlay,
      connected: true,
      disconnectedAt: null,
      chips: STARTING_CHIPS
    };
    room.players.push(player);
    this._emit(room);

    return {
      room,
      playerId: player.id,
      playerToken: player.token,
      role: "player",
      reconnected: false,
      view: this.getRoomView(room, player.id)
    };
  }

  toggleReady(code, token, readyValue) {
    const room = this._getRoom(code);
    if (room.status !== "waiting") {
      throw httpError("Chỉ đổi trạng thái sẵn sàng khi phòng đang chờ.", 409);
    }
    const player = this._findPlayerByToken(room, token);
    if (!player) throw httpError("Không có quyền trong phòng này.", 403);
    player.ready = typeof readyValue === "boolean" ? readyValue : !player.ready;
    this._emit(room);
    return this.getRoomView(room, player.id);
  }

  addBot(code, token, opts = {}) {
    const room = this._getRoom(code);
    const mod = this.registry.getGame(room.gameSlug);
    if (room.status !== "waiting") {
      throw httpError("Không thể thêm bot khi ván đã bắt đầu.", 409);
    }
    const player = this._findPlayerByToken(room, token);
    if (!player || player.id !== room.hostId) {
      throw httpError("Chỉ chủ phòng mới được thêm bot.", 403);
    }
    if (room.players.length >= mod.meta.maxPlayers) {
      throw httpError("Phòng đã đủ người.", 409);
    }

    const level = ["easy", "medium", "hard"].includes(opts.level) ? opts.level : "medium";
    const botIndex = room.players.filter((p) => p.isBot).length;
    const bot = {
      id: makeId("bot"),
      token: null,
      name: sanitizeName(opts.name, BOT_NAMES[botIndex % BOT_NAMES.length]),
      isBot: true,
      botLevel: level,
      isHost: false,
      ready: true,
      connected: true,
      chips: STARTING_CHIPS
    };
    room.players.push(bot);
    this._emit(room);
    return { botId: bot.id, view: this.getRoomView(room, player.id) };
  }

  removeBot(code, token, botId) {
    const room = this._getRoom(code);
    if (room.status !== "waiting") {
      throw httpError("Không thể xoá bot khi ván đã bắt đầu.", 409);
    }
    const player = this._findPlayerByToken(room, token);
    if (!player || player.id !== room.hostId) {
      throw httpError("Chỉ chủ phòng mới được xoá bot.", 403);
    }
    const idx = room.players.findIndex((p) => p.id === botId && p.isBot);
    if (idx === -1) throw httpError("Không tìm thấy bot.", 404);
    room.players.splice(idx, 1);
    this._emit(room);
    return this.getRoomView(room, player.id);
  }

  _beginRound(room) {
    const mod = this.registry.getGame(room.gameSlug);
    if (room.players.length < mod.meta.minPlayers) {
      throw httpError(`Cần tối thiểu ${mod.meta.minPlayers} người để bắt đầu.`, 400);
    }

    const usesCustomChips = Boolean(mod.meta && mod.meta.usesCustomChips);
    if (!usesCustomChips && room.bet > 0) {
      const broke = room.players.find((p) => p.chips < room.bet);
      if (broke) {
        throw httpError(`${broke.name} không đủ ${room.bet} xu ảo.`, 400);
      }
      for (const p of room.players) {
        p.chips -= room.bet;
      }
      room.pot = room.bet * room.players.length;
    } else {
      room.pot = 0;
    }
    room.settled = false;

    const rulePlayers = room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      botLevel: p.botLevel,
      chips: p.chips
    }));

    const roundConfig = Object.assign({}, room.config, { roundNumber: room.roundNumber || 1 });
    room.state = mod.rules.createState(roundConfig, rulePlayers);
    room.stateVersion = (room.stateVersion || 0) + 1;
    room.initialState = this._cloneState(room.state);
    room.history = [];
    room.pendingDraw = null;
    room.pendingUndo = null;
    room.status = "playing";
    room.result = null;
    room.turnCount = 0;
    room.startedAt = this.now();
    room.finishedAt = null;
    if (this._hasChessClock(room)) {
      const preset = CLOCK_PRESETS[room.clockPreset];
      room.clocks = {};
      for (const p of room.players) {
        room.clocks[p.id] = preset.baseMs;
      }
      room.lastClockTickAt = room.startedAt;
      const firstId = getCurrentPlayerId(room.state, room.players);
      room.turnDeadline =
        firstId && typeof room.clocks[firstId] === "number"
          ? room.startedAt + room.clocks[firstId]
          : null;
    } else {
      room.clocks = null;
      room.lastClockTickAt = null;
      room.turnDeadline = room.startedAt + room.turnSeconds * 1000;
    }

    if (mod.rules.isGameOver(room.state)) {
      this._finishGame(room, mod.rules.getResult(room.state));
    } else {
      this._scheduleTurnTimer(room);
      this._scheduleBotTurn(room);
    }
  }

  startGame(code, token) {
    const room = this._getRoom(code);
    if (room.status !== "waiting") {
      throw httpError("Ván chơi đã bắt đầu.", 409);
    }
    const player = this._findPlayerByToken(room, token);
    if (!player || player.id !== room.hostId) {
      throw httpError("Chỉ chủ phòng mới được bắt đầu ván.", 403);
    }
    if (!room.passAndPlay) {
      const unready = room.players.find((p) => !p.isHost && !p.isBot && !p.ready);
      if (unready) {
        throw httpError(`${unready.name} chưa sẵn sàng.`, 400);
      }
    }
    this._beginRound(room);
    this._emit(room);
    return this.getRoomView(room, player.id);
  }

  rematch(code, token) {
    const room = this._getRoom(code);
    if (room.status !== "finished") {
      throw httpError("Ván hiện tại chưa kết thúc.", 409);
    }
    const player = this._findPlayerByToken(room, token);
    if (!player) throw httpError("Chỉ người chơi trong phòng mới được chơi lại.", 403);
    room.roundNumber = (room.roundNumber || 1) + 1;
    this._beginRound(room);
    this._emit(room);
    return this.getRoomView(room, player.id);
  }

  _settleChips(room, result) {
    if (room.settled) return;
    room.settled = true;

    // Custom zero-sum chip deltas (e.g. Tiến Lên chặt heo / thối heo / tới trắng)
    if (result && result.chipDeltas && typeof result.chipDeltas === "object") {
      const balances = {};
      for (const p of room.players) balances[p.id] = p.chips;
      const settled = CardChips.settleZeroSum(balances, result.chipDeltas);
      for (const p of room.players) {
        if (typeof settled.balances[p.id] === "number") {
          p.chips = settled.balances[p.id];
        }
      }
      return;
    }

    if (room.pot <= 0) return;

    if (result && result.isDraw) {
      for (const p of room.players) p.chips += room.bet;
      return;
    }

    const winners =
      result && Array.isArray(result.winners) && result.winners.length > 0
        ? result.winners
        : result && result.winnerId
          ? [result.winnerId]
          : [];

    if (winners.length === 0) {
      for (const p of room.players) p.chips += room.bet;
      return;
    }

    const winnerPlayers = room.players.filter((p) => winners.includes(p.id));
    if (winnerPlayers.length === 0) {
      for (const p of room.players) p.chips += room.bet;
      return;
    }

    const share = Math.floor(room.pot / winnerPlayers.length);
    const remainder = room.pot - share * winnerPlayers.length;
    winnerPlayers.forEach((p, idx) => {
      p.chips += share + (idx < remainder ? 1 : 0);
    });
  }

  _finishGame(room, result) {
    this._clearRoomTimers(room.code);
    room.status = "finished";
    room.pendingDraw = null;
    room.pendingUndo = null;
    room.lastClockTickAt = null;
    room.result = result || {
      winnerId: null,
      winners: [],
      isDraw: true,
      reason: "finished",
      rankings: []
    };
    room.finishedAt = this.now();
    room.turnDeadline = null;
    this._settleChips(room, room.result);
  }

  _applyAuthoritativeAction(room, actorId, rawAction) {
    const mod = this.registry.getGame(room.gameSlug);
    const currentId = getCurrentPlayerId(room.state, room.players);
    if (currentId && currentId !== actorId) {
      throw httpError("Chưa tới lượt của bạn.", 400);
    }

    // Check chess clock before applying the move.
    if (this._hasChessClock(room)) {
      this._syncClockElapsed(room, actorId);
      if (typeof room.clocks[actorId] === "number" && room.clocks[actorId] <= 0) {
        this.forfeit(room.code, actorId, "Hết giờ");
        return;
      }
    }

    const action =
      rawAction && typeof rawAction === "object"
        ? Object.assign({ playerId: actorId }, rawAction)
        : rawAction;

    if (action && typeof action === "object" && action.playerId !== actorId) {
      throw httpError("Hành động không khớp người chơi.", 400);
    }

    const legal = mod.rules.getLegalActions(room.state, actorId) || [];
    if (!legal.some((l) => actionsMatch(action, l))) {
      throw httpError("Nước đi không hợp lệ.", 400);
    }

    const prevState = room.state;
    const notation = this._formatMoveNotation(mod, prevState, action);

    let nextState;
    try {
      nextState = mod.rules.applyAction(room.state, action, this.rng);
    } catch (err) {
      throw httpError(err.message || "Nước đi không hợp lệ.", 400);
    }

    room.state = nextState;
    room.stateVersion = (room.stateVersion || 0) + 1;
    room.turnCount += 1;
    room.pendingDraw = null;
    room.pendingUndo = null;
    room.history.push({
      ply: room.history.length + 1,
      playerId: actorId,
      notation,
      action: this._cloneState(action),
      stateSnapshot: this._cloneState(nextState)
    });

    if (mod.rules.isGameOver(room.state)) {
      this._finishGame(room, mod.rules.getResult(room.state));
    } else if (this._hasChessClock(room)) {
      const preset = CLOCK_PRESETS[room.clockPreset];
      if (preset && preset.incMs > 0 && typeof room.clocks[actorId] === "number") {
        room.clocks[actorId] += preset.incMs;
      }
      room.lastClockTickAt = this.now();
      const nextId = getCurrentPlayerId(room.state, room.players);
      room.turnDeadline =
        nextId && typeof room.clocks[nextId] === "number"
          ? room.lastClockTickAt + room.clocks[nextId]
          : null;
      this._scheduleTurnTimer(room);
      this._scheduleBotTurn(room);
    } else {
      room.turnDeadline = this.now() + room.turnSeconds * 1000;
      this._scheduleTurnTimer(room);
      this._scheduleBotTurn(room);
    }
  }

  submitAction(code, token, action) {
    const room = this._getRoom(code);
    if (room.status !== "playing") {
      throw httpError("Ván chơi chưa bắt đầu hoặc đã kết thúc.", 409);
    }
    const player = this._findPlayerByToken(room, token);
    if (!player) throw httpError("Không có quyền thực hiện nước đi.", 403);

    const currentId = getCurrentPlayerId(room.state, room.players);
    const effectiveId =
      room.passAndPlay && player.id === room.hostId && currentId ? currentId : player.id;

    this._applyAuthoritativeAction(room, effectiveId, action);
    this._emit(room);
    return this.getRoomView(room, player.id);
  }

  stepBot(code) {
    const room = this._getRoom(code);
    if (room.status !== "playing" || !room.state) return false;
    const mod = this.registry.getGame(room.gameSlug);
    const currentId = getCurrentPlayerId(room.state, room.players);
    if (!currentId) return false;
    const player = room.players.find((p) => p.id === currentId);
    if (!player || (!player.isBot && !player.tempBot)) return false;

    let action = null;
    if (mod.bot && typeof mod.bot.chooseAction === "function") {
      // Anti-cheat: bots ONLY receive sanitized playerView, never raw state with hidden cards.
      const botView = stripPrivateKeys(mod.rules.getPlayerView(room.state, player.id));
      if (botView && typeof botView === "object") botView.viewerId = player.id;
      const level = player.tempBot ? "medium" : player.botLevel || "medium";
      action = mod.bot.chooseAction(botView, player.id, level, this.rng);
    }
    if (!action) {
      const legal = mod.rules.getLegalActions(room.state, player.id) || [];
      action = legal[0] || null;
    }
    if (!action) {
      this.forfeit(room.code, player.id, "no_legal_action");
      return true;
    }

    this._applyAuthoritativeAction(room, player.id, action);
    this._emit(room);
    return true;
  }

  forfeit(code, loserId, reason = "forfeit") {
    const room = this._getRoom(code);
    if (room.status !== "playing") return null;
    const survivors = room.players.filter((p) => p.id !== loserId);
    const winnerIds = survivors.map((p) => p.id);
    const result = {
      winnerId: winnerIds.length === 1 ? winnerIds[0] : null,
      winners: winnerIds,
      isDraw: winnerIds.length === 0,
      reason,
      rankings: [...winnerIds, loserId]
    };
    this._finishGame(room, result);
    this._emit(room);
    return result;
  }

  resign(code, token) {
    const room = this._getRoom(code);
    if (room.status !== "playing") {
      throw httpError("Ván chơi chưa bắt đầu hoặc đã kết thúc.", 409);
    }
    const player = this._findPlayerByToken(room, token);
    if (!player) throw httpError("Không có quyền trong phòng này.", 403);
    const currentId = getCurrentPlayerId(room.state, room.players);
    const loserId =
      room.passAndPlay && player.id === room.hostId && currentId ? currentId : player.id;
    this.forfeit(room.code, loserId, "Đối thủ xin thua");
    return this.getRoomView(room, player.id);
  }

  _applyUndo(room, requesterId) {
    if (!room.history || room.history.length === 0) {
      throw httpError("Chưa có nước đi nào để đi lại.", 400);
    }
    let targetIdx = -1;
    for (let i = room.history.length - 1; i >= 0; i -= 1) {
      if (room.history[i].playerId === requesterId) {
        targetIdx = i;
        break;
      }
    }
    if (targetIdx === -1) {
      throw httpError("Chưa có nước đi của bạn để đi lại.", 400);
    }
    // Roll back to state just before requester's last move.
    room.history = room.history.slice(0, targetIdx);
    const restored =
      targetIdx === 0
        ? this._cloneState(room.initialState)
        : this._cloneState(room.history[targetIdx - 1].stateSnapshot);
    room.state = restored;
    room.stateVersion = (room.stateVersion || 0) + 1;
    room.turnCount = room.history.length;
    room.pendingUndo = null;
    room.pendingDraw = null;

    if (this._hasChessClock(room)) {
      room.lastClockTickAt = this.now();
      const nextId = getCurrentPlayerId(room.state, room.players);
      room.turnDeadline =
        nextId && typeof room.clocks[nextId] === "number"
          ? room.lastClockTickAt + room.clocks[nextId]
          : null;
    } else {
      room.turnDeadline = this.now() + room.turnSeconds * 1000;
    }
    this._scheduleTurnTimer(room);
    this._scheduleBotTurn(room);
  }

  sendOffer(code, token, payload = {}) {
    const room = this._getRoom(code);
    if (room.status !== "playing") {
      throw httpError("Ván chơi chưa bắt đầu hoặc đã kết thúc.", 409);
    }
    const player = this._findPlayerByToken(room, token);
    if (!player) throw httpError("Không có quyền trong phòng này.", 403);

    const type = payload.type;
    const decision = payload.decision || "offer";
    if (!["draw", "undo"].includes(type)) {
      throw httpError("Loại yêu cầu không hợp lệ.", 400);
    }
    if (!["offer", "accept", "decline"].includes(decision)) {
      throw httpError("Quyết định không hợp lệ.", 400);
    }

    const otherHumans = room.players.filter((p) => !p.isBot && p.id !== player.id);
    const isSoloOrPass = room.passAndPlay || otherHumans.length === 0;

    if (type === "draw") {
      if (decision === "offer") {
        if (room.pendingDraw) throw httpError("Đang có lời mời hòa chờ trả lời.", 409);
        if (room.passAndPlay) {
          this._finishGame(room, {
            winnerId: null,
            winners: [],
            isDraw: true,
            reason: "Hai bên đồng ý hòa",
            rankings: room.players.map((p) => p.id)
          });
        } else {
          room.pendingDraw = { by: player.id, byName: player.name, ts: this.now() };
        }
      } else if (decision === "accept") {
        if (!room.pendingDraw || room.pendingDraw.by === player.id) {
          throw httpError("Không có lời mời hòa nào để chấp nhận.", 400);
        }
        this._finishGame(room, {
          winnerId: null,
          winners: [],
          isDraw: true,
          reason: "Hai bên đồng ý hòa",
          rankings: room.players.map((p) => p.id)
        });
      } else {
        if (!room.pendingDraw) throw httpError("Không có lời mời hòa nào.", 400);
        room.pendingDraw = null;
      }
      this._emit(room);
      return this.getRoomView(room, player.id);
    }

    // type === "undo"
    if (decision === "offer") {
      if (!room.history || room.history.length === 0) {
        throw httpError("Chưa có nước đi nào để đi lại.", 400);
      }
      if (isSoloOrPass) {
        const lastActorId = room.passAndPlay
          ? room.history[room.history.length - 1].playerId
          : player.id;
        this._applyUndo(room, lastActorId);
      } else {
        if (room.pendingUndo) throw httpError("Đang có yêu cầu đi lại chờ trả lời.", 409);
        const hasOwnMove = room.history.some((h) => h.playerId === player.id);
        if (!hasOwnMove) throw httpError("Chưa có nước đi của bạn để đi lại.", 400);
        room.pendingUndo = { by: player.id, byName: player.name, ts: this.now() };
      }
    } else if (decision === "accept") {
      if (!room.pendingUndo || room.pendingUndo.by === player.id) {
        throw httpError("Không có yêu cầu đi lại nào để chấp nhận.", 400);
      }
      this._applyUndo(room, room.pendingUndo.by);
    } else {
      if (!room.pendingUndo) throw httpError("Không có yêu cầu đi lại nào.", 400);
      room.pendingUndo = null;
    }

    this._emit(room);
    return this.getRoomView(room, player.id);
  }

  handleTimeout(code) {
    const room = this._getRoom(code);
    if (room.status !== "playing" || !room.state) return false;
    const mod = this.registry.getGame(room.gameSlug);
    const currentId = getCurrentPlayerId(room.state, room.players);

    // Chess clock timeout ends the game immediately with opponent winning.
    if (this._hasChessClock(room)) {
      this._syncClockElapsed(room, currentId);
      if (currentId) {
        room.clocks[currentId] = 0;
        this.forfeit(room.code, currentId, "Hết giờ");
        return true;
      }
    }

    if (!currentId) {
      this._finishGame(room, {
        winnerId: null,
        winners: [],
        isDraw: true,
        reason: "timeout",
        rankings: room.players.map((p) => p.id)
      });
      this._emit(room);
      return true;
    }

    const legal = mod.rules.getLegalActions(room.state, currentId) || [];
    if (legal.length === 0) {
      this.forfeit(room.code, currentId, "timeout");
      return true;
    }

    const preferredTypes = [
      "pass",
      "end_turn",
      "pass_bid",
      "decline_buy",
      "decline_trade",
      "pay_jail",
      "stand",
      "showdown",
      "skip"
    ];
    let preferredAction = null;
    for (const t of preferredTypes) {
      const found = legal.find((a) => a && a.type === t);
      if (found) {
        preferredAction = found;
        break;
      }
    }
    let chosen = preferredAction || legal[0];
    if (!preferredAction && mod.bot && typeof mod.bot.chooseAction === "function") {
      try {
        const view = stripPrivateKeys(mod.rules.getPlayerView(room.state, currentId));
        if (view && typeof view === "object") view.viewerId = currentId;
        const botChoice = mod.bot.chooseAction(view, currentId, "easy", this.rng);
        if (botChoice && legal.some((l) => actionsMatch(botChoice, l))) {
          chosen = botChoice;
        }
      } catch (_err) {
        chosen = legal[0];
      }
    }

    try {
      this._applyAuthoritativeAction(room, currentId, chosen);
    } catch (_err) {
      this.forfeit(room.code, currentId, "timeout");
      return true;
    }
    this._emit(room);
    return true;
  }

  markConnected(code, playerId) {
    const room = this._getRoom(code);
    const player = room.players.find((p) => p.id === playerId);
    if (!player || player.isBot) return false;
    this._clearDisconnectTimer(`${room.code}:${player.id}`);
    const changed = !player.connected || player.tempBot;
    player.connected = true;
    player.disconnectedAt = null;
    player.tempBot = false;
    if (changed) this._emit(room);
    return true;
  }

  markDisconnected(code, playerId) {
    const room = this._getRoom(code);
    const player = room.players.find((p) => p.id === playerId);
    if (!player || player.isBot) return false;
    const key = `${room.code}:${player.id}`;
    this._clearDisconnectTimer(key);
    player.connected = false;
    player.disconnectedAt = this.now();

    if (this.enableTimers && room.status === "playing") {
      const timer = setTimeout(() => {
        this.disconnectTimers.delete(key);
        try {
          this.checkDisconnectTakeovers(room.code);
        } catch (_err) {
          // Room may have ended or closed.
        }
      }, Math.max(0, this.disconnectGraceMs));
      if (typeof timer.unref === "function") timer.unref();
      this.disconnectTimers.set(key, timer);
    }

    this._emit(room);
    return true;
  }

  checkDisconnectTakeovers(code) {
    const room = this._getRoom(code);
    if (room.status !== "playing") return 0;
    const now = this.now();
    let count = 0;
    for (const p of room.players) {
      if (p.isBot || p.connected || p.tempBot) continue;
      if (typeof p.disconnectedAt === "number" && now - p.disconnectedAt >= this.disconnectGraceMs) {
        p.tempBot = true;
        count += 1;
      }
    }
    if (count > 0) {
      this._scheduleBotTurn(room);
      this._emit(room);
    }
    return count;
  }

  electNewHost(code, token, opts = {}) {
    const room = this._getRoom(code);
    const requester = this._findPlayerByToken(room, token);
    if (!requester) throw httpError("Không có quyền thực hiện chuyển chủ phòng.", 403);

    const candidates = room.players.filter((p) => !p.isBot && p.connected);
    const nextHost =
      candidates.find((p) => p.id === requester.id) || candidates[0] || null;

    if (!nextHost) {
      this._clearRoomTimers(room.code);
      room.status = "cancelled";
      room.result = {
        winnerId: null,
        winners: [],
        isDraw: false,
        reason: "Ván bị hủy",
        rankings: []
      };
      room.finishedAt = this.now();
      room.turnDeadline = null;
      room.stateVersion = (room.stateVersion || 0) + 1;
      this._emit(room);
      return this.getRoomView(room, requester.id);
    }

    for (const p of room.players) {
      p.isHost = p.id === nextHost.id;
    }
    room.hostId = nextHost.id;

    // Restore from latest valid snapshot when explicitly provided & newer.
    if (opts.stateSnapshot !== undefined) {
      const snap = opts.stateSnapshot;
      const incomingVersion = Number(opts.stateVersion || 0);
      const validSnap = snap && typeof snap === "object" && !Array.isArray(snap);
      if (!validSnap && !room.state && room.status === "playing") {
        this._clearRoomTimers(room.code);
        room.status = "cancelled";
        room.result = {
          winnerId: null,
          winners: [],
          isDraw: false,
          reason: "Ván bị hủy",
          rankings: []
        };
        room.finishedAt = this.now();
      } else if (
        validSnap &&
        (!room.state || opts.forceRestore) &&
        incomingVersion >= (room.stateVersion || 0)
      ) {
        room.state = this._cloneState(snap);
        room.stateVersion = incomingVersion + 1;
        if (room.status === "playing") {
          this._scheduleTurnTimer(room);
          this._scheduleBotTurn(room);
        }
      }
    } else if (opts.cancelRoom || (!room.state && room.status === "playing")) {
      this._clearRoomTimers(room.code);
      room.status = "cancelled";
      room.result = {
        winnerId: null,
        winners: [],
        isDraw: false,
        reason: "Ván bị hủy",
        rankings: []
      };
      room.finishedAt = this.now();
    }

    this._emit(room);
    return this.getRoomView(room, requester.id);
  }

  claimFreeChips(code, token) {
    const room = this._getRoom(code);
    const player = this._findPlayerByToken(room, token);
    if (!player) throw httpError("Không có quyền trong phòng này.", 403);
    if (player.chips >= DAILY_REFILL_THRESHOLD) {
      throw httpError(`Chỉ nhận chip miễn phí khi dưới ${DAILY_REFILL_THRESHOLD} xu ảo.`, 400);
    }

    const today = CardChips.todayString(new Date(this.now()));
    const key = `${room.code}:${player.id}`;
    const prev = this.refillLog.get(key);
    const count = prev && prev.date === today ? prev.count : 0;
    if (count >= DAILY_REFILL_MAX) {
      throw httpError(`Bạn đã dùng hết ${DAILY_REFILL_MAX} lượt nhận chip hôm nay.`, 400);
    }

    player.chips += DAILY_REFILL_AMOUNT;
    this.refillLog.set(key, { date: today, count: count + 1 });
    this._emit(room);
    return {
      ok: true,
      added: DAILY_REFILL_AMOUNT,
      chips: player.chips,
      remainingClaims: DAILY_REFILL_MAX - (count + 1),
      room: this.getRoomView(room, player.id)
    };
  }

  sendChat(code, token, text) {
    const room = this._getRoom(code);
    const resolved = this._resolveActor(room, token);
    if (!resolved) throw httpError("Không có quyền gửi tin nhắn.", 403);

    const cleaned = String(text || "").trim().slice(0, 200);
    if (!cleaned) throw httpError("Tin nhắn trống.", 400);

    const msg = {
      id: makeId("m"),
      senderId: resolved.actor.id,
      senderName: resolved.actor.name,
      isSpectator: resolved.kind === "spectator",
      text: cleaned,
      ts: this.now()
    };
    room.chat.push(msg);
    if (room.chat.length > MAX_CHAT_MESSAGES) {
      room.chat.splice(0, room.chat.length - MAX_CHAT_MESSAGES);
    }
    this._emit(room);
    return msg;
  }

  leaveRoom(code, token, opts = {}) {
    const room = this._getRoom(code);
    const specIdx = room.spectators.findIndex((s) => s.token === token);
    if (specIdx !== -1) {
      room.spectators.splice(specIdx, 1);
      this._emit(room);
      return { left: true, role: "spectator" };
    }

    const playerIdx = room.players.findIndex((p) => p.token === token);
    if (playerIdx === -1) throw httpError("Không tìm thấy người chơi.", 404);
    const player = room.players[playerIdx];

    if (room.status === "waiting") {
      room.players.splice(playerIdx, 1);
      const humans = room.players.filter((p) => !p.isBot);
      if (humans.length === 0) {
        this._clearRoomTimers(room.code);
        this.rooms.delete(room.code);
        return { left: true, roomClosed: true };
      }
      if (player.id === room.hostId) {
        room.hostId = humans[0].id;
        humans[0].isHost = true;
        humans[0].ready = true;
      }
      this._emit(room);
      return { left: true, role: "player" };
    }

    if (opts.forfeit && room.status === "playing") {
      this.forfeit(room.code, player.id, "leave");
      return { left: true, forfeited: true };
    }

    player.connected = false;
    this._emit(room);
    return { left: true, disconnected: true };
  }

  getRoomByToken(code, token) {
    const room = this._getRoom(code);
    const player = this._findPlayerByToken(room, token);
    const viewerId = player ? player.id : null;
    return this.getRoomView(room, viewerId);
  }

  getRoomView(roomOrCode, viewerId = null) {
    const room = typeof roomOrCode === "string" ? this._getRoom(roomOrCode) : roomOrCode;
    const mod = this.registry.getGame(room.gameSlug);
    const currentPlayerId =
      room.status === "playing" ? getCurrentPlayerId(room.state, room.players) : null;

    const passAndPlayTurnPlayerId =
      room.passAndPlay && room.status === "playing" ? currentPlayerId : null;
    const effectiveViewerId =
      passAndPlayTurnPlayerId && viewerId === room.hostId
        ? passAndPlayTurnPlayerId
        : viewerId;

    let gameView = null;
    if (room.state && mod && mod.rules) {
      const rawView = mod.rules.getPlayerView(room.state, effectiveViewerId);
      gameView = stripPrivateKeys(rawView);
      if (gameView && typeof gameView === "object") {
        gameView.viewerId = effectiveViewerId;
      }
    }

    let legalActions = [];
    if (room.status === "playing" && room.state && viewerId && mod && mod.rules) {
      const targetId = effectiveViewerId;
      if (!currentPlayerId || currentPlayerId === targetId) {
        legalActions = mod.rules.getLegalActions(room.state, targetId) || [];
      }
    }

    const isPlayer = viewerId !== null && room.players.some((p) => p.id === viewerId);

    const sanitizeView = (raw) => {
      if (!raw || !mod || !mod.rules) return null;
      const v = stripPrivateKeys(mod.rules.getPlayerView(raw, viewerId));
      if (v && typeof v === "object") v.viewerId = viewerId;
      return v;
    };

    const initialView = room.initialState ? sanitizeView(room.initialState) : null;
    const moveHistory = Array.isArray(room.history)
      ? room.history.map((h) => ({
          ply: h.ply,
          playerId: h.playerId,
          notation: h.notation,
          action: h.action,
          viewState: sanitizeView(h.stateSnapshot)
        }))
      : [];

    return {
      code: room.code,
      gameSlug: room.gameSlug,
      gameName: room.gameName,
      status: room.status,
      config: Object.assign({}, room.config),
      bet: room.bet,
      pot: room.pot,
      settled: room.settled,
      roundNumber: room.roundNumber || 1,
      stateVersion: room.stateVersion || 0,
      clockPreset: room.clockPreset || "unlimited",
      clocks: this._snapshotClocksForView(room),
      pendingDraw: room.pendingDraw ? Object.assign({}, room.pendingDraw) : null,
      pendingUndo: room.pendingUndo ? Object.assign({}, room.pendingUndo) : null,
      turnSeconds: room.turnSeconds,
      turnDeadline: room.turnDeadline,
      turnCount: room.turnCount,
      passAndPlay: room.passAndPlay,
      passAndPlayTurnPlayerId,
      hasPassword: Boolean(room.password),
      hostId: room.hostId,
      viewerId,
      isSpectator: !isPlayer,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        tempBot: Boolean(p.tempBot),
        botLevel: p.tempBot ? "medium" : p.botLevel,
        isHost: p.isHost,
        ready: p.ready,
        connected: p.connected,
        disconnectedAt: p.disconnectedAt || null,
        chips: p.chips
      })),
      spectatorCount: room.spectators.length,
      currentPlayerId,
      gameView,
      initialView,
      moveHistory,
      legalActions,
      result: room.result ? Object.assign({}, room.result) : null,
      chat: room.chat.slice(),
      createdAt: room.createdAt,
      startedAt: room.startedAt,
      finishedAt: room.finishedAt
    };
  }

  listOpenRooms(gameSlug) {
    const out = [];
    const filter = gameSlug ? String(gameSlug).trim() : "";
    for (const room of this.rooms.values()) {
      if (filter && room.gameSlug !== filter) continue;
      const mod = this.registry.getGame(room.gameSlug);
      const host = room.players.find((p) => p.id === room.hostId) || room.players[0];
      out.push({
        code: room.code,
        gameSlug: room.gameSlug,
        gameName: room.gameName,
        hostName: host ? host.name : "Chủ phòng",
        status: room.status,
        playersCount: room.players.length,
        maxPlayers: mod ? mod.meta.maxPlayers : 2,
        spectatorCount: room.spectators.length,
        bet: room.bet,
        turnSeconds: room.turnSeconds,
        hasPassword: Boolean(room.password),
        passAndPlay: room.passAndPlay,
        createdAt: room.createdAt
      });
    }
    out.sort((a, b) => b.createdAt - a.createdAt);
    return out;
  }

  destroy() {
    for (const code of this.turnTimers.keys()) this._clearTurnTimer(code);
    for (const code of this.botTimers.keys()) this._clearBotTimer(code);
    for (const key of this.disconnectTimers.keys()) this._clearDisconnectTimer(key);
    this.listeners.clear();
  }
}

function createRoomManager(options) {
  return new RoomManager(options);
}

module.exports = {
  RoomManager,
  createRoomManager,
  STARTING_CHIPS,
  DEFAULT_TURN_SECONDS,
  MAX_CHAT_MESSAGES,
  CLOCK_PRESETS,
  makeRoomCode,
  stripPrivateKeys,
  getCurrentPlayerId
};
